import { TraineeDeletedNotice } from "../components/TraineeDeletedNotice";
import type { ProgramContent, ProgramRole } from "@pwr-bldr/shared";
import { useEffect, useMemo, useReducer, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { toast } from "sonner";
import { ApiError } from "../api/client";
import { useDismissNotice, useEndCoaching } from "../api/coaching";
import { useFeedback, useProgram, useSaveProgram } from "../api/programs";
import { useCopyProgram } from "../api/shares";
import { useCalcPreview } from "../api/useCalcPreview";
import { useRoundedRpe } from "../api/useRoundedRpe";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { CollapseContext } from "../components/collapse";
import { FeedbackContext, type ViewFeedback } from "../components/feedback";
import { Icon } from "../components/Icon";
import { CoachingEndedNotice } from "../components/program/CoachingEndedNotice";
import { CopyNotice } from "../components/program/CopyNotice";
import { RateMenu } from "../components/program/RateMenu";
import { ProgramHeader } from "../components/ProgramHeader";
import { useCollapsed } from "../lib/useCollapsed";
import type { PageEditing } from "../components/DayCard";
import { type ExerciseRef, OneRepMaxPanel } from "../components/OneRepMaxPanel";
import { ReauthDialog } from "../components/ReauthDialog";
import { ShareDialog } from "../components/ShareDialog";
import { SortableList } from "../components/SortableList";
import { UnsavedChangesGuard } from "../components/UnsavedChangesGuard";
import { Button } from "../components/ui/button";
import { WeekView } from "../components/WeekView";
import { useDisplayPreferences } from "../lib/displayPreferences";
import { canUseWeekdays, draftReducer } from "../lib/draftReducer";
import { friendlyMessage } from "../lib/errorMessages";
import { changedFeedback } from "../lib/feedback";
import { RoundedRpeContext } from "../lib/roundedRpe";
import { stableStringify } from "../lib/utils";
import { draftErrors, serverErrors, type Errors } from "../lib/validation";
import { Skeleton, SkeletonRegion } from "../components/ui/skeleton";

const mayEdit = (role: ProgramRole) => role === "OWNER" || role === "FULL";

export const NO_ACCESS = "You no longer have access to this program.";

export function ProgramDetail() {
  const { id = "" } = useParams();
  // Keyed by id so a draft can never carry over to another program.
  return <ProgramPage key={id} id={id} />;
}

function ProgramPage({ id }: { id: string }) {
  const query = useProgram(id);
  if (query.isPending) {
    return (
      <SkeletonRegion className="flex flex-col gap-4 md:gap-6">
        <Skeleton className="h-59 md:h-38" />
        <Skeleton className="h-43" />
        <Skeleton className="h-64" />
      </SkeletonRegion>
    );
  }
  if (query.data) return <Editor saved={query.data} reload={async () => (await query.refetch()).data} />;
  const notFound = query.error instanceof ApiError && query.error.status === 404;
  return (
    <div className="flex flex-col items-start gap-2">
      <p role="alert" className="text-body text-danger">
        {notFound ? NO_ACCESS : friendlyMessage(query.error, "load the program")}
      </p>
      <Button variant="ghost" asChild>
        <Link to="/programs">
          Back to programs
        </Link>
      </Button>
    </div>
  );
}

function Editor({ saved, reload }: { saved: ProgramContent; reload: () => Promise<ProgramContent | undefined> }) {
  const [draft, dispatch] = useReducer(draftReducer, null);
  const save = useSaveProgram(saved.id);
  const [rejected, setRejected] = useState<Errors>({});
  const [discarding, setDiscarding] = useState(false);
  const [reauth, setReauth] = useState(false);
  const [conflict, setConflict] = useState(false);
  const [target, setTarget] = useState<ExerciseRef | null>(null);
  const [sharing, setSharing] = useState(false);
  const [unpublishing, setUnpublishing] = useState(false);
  const [ending, setEnding] = useState(false);
  const endCoaching = useEndCoaching(saved.id);
  const dismissNotice = useDismissNotice(saved.id);
  const copy = useCopyProgram();
  const collapse = useCollapsed();
  const recordFeedback = useFeedback(saved.id);
  const navigate = useNavigate();
  useCalcPreview(draft, dispatch);
  const { role, coach, trainee, traineeDeleted, coachingEnded } = saved.access;
  const canEdit = mayEdit(role);
  const canCopy = saved.access.canCopy ?? role !== "TRAINEE";
  const viewFeedback = useMemo<ViewFeedback>(
    () => ({
      role,
      record: (setId, change) =>
        recordFeedback.mutate(
          { setId, change },
          {
            onError: (error) =>
              toast.error(
                error instanceof ApiError && error.status === 404
                  ? NO_ACCESS
                  : friendlyMessage(error, "save the set result"),
              ),
          },
        ),
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [role, recordFeedback.mutate],
  );

  const copyToMine = () =>
    copy.mutate(saved.id, {
      onSuccess: ({ id }) => {
        toast.success("Copied to your programs.");
        void navigate(`/programs/${id}`);
      },
      onError: (error) => toast.error(friendlyMessage(error, "copy the program")),
    });

  const confirmEnd = () => {
    setEnding(false);
    endCoaching.mutate(undefined, {
      onError: (error) => toast.error(friendlyMessage(error, "end coaching")),
    });
  };

  const program = draft ?? saved;
  const { prefs } = useDisplayPreferences();
  const roundedRpe = useRoundedRpe(program, prefs.rounding, program.unitSystem);
  const baseline = useMemo(() => stableStringify(saved), [saved]);
  const dirty = draft !== null && stableStringify(draft) !== baseline;
  const errors = useMemo(() => (draft ? { ...rejected, ...draftErrors(draft) } : {}), [draft, rejected]);
  const errorCount = Object.keys(errors).length;
  // A server message applies to what was sent; drop it once the draft changes.
  useEffect(() => setRejected({}), [draft]);

  const stopEditing = () => {
    dispatch({ type: "clear" });
    setDiscarding(false);
    setTarget(null);
  };

  const submit = () => {
    if (!draft) return;
    setReauth(false);
    save.mutate(
      {
        baseVersion: draft.editVersion,
        version: draft.version,
        feedbackChanges: changedFeedback(saved, draft),
        ...(role === "OWNER" && draft.visibility !== saved.visibility && { visibility: draft.visibility }),
        program: draft,
      },
      {
        onSuccess: () => {
          stopEditing();
          toast.success("Program saved.");
        },
        onError: (error) => {
          if (error instanceof ApiError && error.status === 401) return setReauth(true);
          if (error instanceof ApiError && error.code === "PROGRAM_CHANGED") return setConflict(true);
          if (error instanceof ApiError && error.status === 404) return void toast.error(NO_ACCESS);
          if (error instanceof ApiError && error.status === 403) {
            // The role changed meanwhile, such as when the trainee deleted their account (R-13).
            void reload().then((now) => now && !mayEdit(now.access.role) && stopEditing());
          }
          if (error instanceof ApiError) setRejected(serverErrors(error.fieldErrors));
          toast.error(friendlyMessage(error, "save the program"));
        },
      },
    );
  };

  // Making a public program private takes it away from others, so it is confirmed first.
  const onSave = () => {
    if (saved.visibility === "PUBLIC" && draft?.visibility === "PRIVATE") setUnpublishing(true);
    else submit();
  };
  const copies = saved.stats?.copies ?? 0;

  const editing: PageEditing | undefined = draft
    ? { errors, dispatch, onSetOneRepMax: setTarget }
    : undefined;

  return (
    <RoundedRpeContext.Provider value={roundedRpe}>
    <FeedbackContext.Provider value={draft ? null : viewFeedback}>
    <div className="flex flex-col gap-4 md:gap-6">
      {traineeDeleted && <TraineeDeletedNotice trainee={trainee ?? ""} what="this copy of their program" />}
      {/* A notice belongs to the header: 12 px below it (design "states", node 16391). */}
      <div className="flex flex-col gap-3">
      <ProgramHeader
        mode={
          draft
            ? "editing"
            : role === "TRAINEE"
              ? "trainee"
              : canEdit
                ? "viewer-editor"
                : role === "FORMER_COACH"
                  ? "read"
                  : "view-copy"
        }
        visibility={program.visibility ?? "PRIVATE"}
        onVisibilityChange={
          role === "OWNER" ? (visibility) => dispatch({ type: "setVisibility", visibility }) : undefined
        }
        coached={!!trainee}
        stats={saved.stats}
        rate={
          role !== "OWNER" && role !== "TRAINEE" && role !== "FORMER_COACH" && saved.visibility === "PUBLIC" ? (
            <RateMenu programId={saved.id} rating={saved.stats?.myRating ?? null} />
          ) : undefined
        }
        tags={program.tags ?? []}
        onTagsChange={(tags) => dispatch({ type: "setTags", tags })}
        description={program.description ?? ""}
        onDescriptionChange={(description) => dispatch({ type: "setDescription", description })}
        name={draft ? draft.name : program.name}
        nameError={errors.name}
        onRename={(name) => dispatch({ type: "rename", name })}
        unitSystem={program.unitSystem}
        coach={coach}
        dayLabeling={program.dayLabeling}
        onLabelingChange={(labeling) => {
          if (labeling === "WEEKDAYS" && draft && !canUseWeekdays(draft)) {
            toast.error("Reduce every week to 7 days or fewer first.");
            return;
          }
          dispatch({ type: "setLabeling", labeling });
        }}
        onDiscard={() => (dirty ? setDiscarding(true) : stopEditing())}
        onSave={onSave}
        saveDisabled={errorCount > 0 || save.isPending}
        onShare={role === "OWNER" ? () => setSharing(true) : undefined}
        onCopy={canCopy ? copyToMine : undefined}
        copyDisabled={copy.isPending}
        onEdit={() => dispatch({ type: "start", program: saved })}
        onEndCoaching={() => setEnding(true)}
      />
      {coachingEnded && (
        <CoachingEndedNotice coach={coachingEnded.coach} onDismiss={() => dismissNotice.mutate()} />
      )}
      {!canCopy && <CopyNotice role={role} />}
      </div>
      {errorCount > 0 && (
        <p role="status" className="text-body text-danger">
          Fix the highlighted fields before saving.
        </p>
      )}

      <CollapseContext.Provider value={collapse}>
      <OneRepMaxPanel
        program={program}
        editing={!!draft}
        target={target}
        onTarget={setTarget}
        onSet={(oneRepMax) => dispatch({ type: "setOneRepMax", oneRepMax })}
        onRemove={(exerciseId) => dispatch({ type: "removeOneRepMax", exerciseId })}
      />

      {/* Weeks and "Add week": a column with gap 12 (design "Program editor"). */}
      <div className="flex flex-col gap-3">
        {program.weeks.length === 0 && (
          <p className="text-body text-text-muted">
            No weeks yet.{!draft && " Choose Edit to build the program."}
          </p>
        )}
        <SortableList
          items={program.weeks}
          onMove={draft ? (from, to) => dispatch({ type: "moveWeek", from, to }) : undefined}
          label={(_, w) => `Week ${w + 1}`}
        >
          {(week, w, sort) => (
            <WeekView program={program} week={week} index={w} editing={editing} sort={sort} />
          )}
        </SortableList>
        {draft && (
          <Button variant="secondary" className="self-start" onClick={() => dispatch({ type: "addWeek" })}>
            <Icon.Plus />
            Add week
          </Button>
        )}
      </div>
      </CollapseContext.Provider>

      <UnsavedChangesGuard dirty={dirty} />
      <ConfirmDialog
        open={discarding}
        title="Discard changes?"
        description="The program returns to its last saved state."
        confirmLabel="Discard changes"
        onCancel={() => setDiscarding(false)}
        onConfirm={stopEditing}
      />
      <ConfirmDialog
        open={unpublishing}
        title={`Make ${program.name} private?`}
        description={[
          "People you have not shared it with lose access. Nobody else can rate or copy it.",
          ...(copies === 1 ? ["The 1 copy already made stays with its owner."] : []),
          ...(copies > 1 ? [`The ${copies.toLocaleString("en-US")} copies already made stay with their owners.`] : []),
          "Ratings return if you make it public again.",
        ].join(" ")}
        variant="primary"
        icon={<Icon.Lock />}
        confirmLabel="Make private"
        onCancel={() => setUnpublishing(false)}
        onConfirm={() => {
          setUnpublishing(false);
          submit();
        }}
      />
      <ConfirmDialog
        open={ending}
        title="End coaching?"
        description={`This program becomes yours and ${coach} loses access to it. You will be able to edit, copy and share it.`}
        narrow
        confirmLabel="End coaching"
        onCancel={() => setEnding(false)}
        onConfirm={confirmEnd}
      />
      <ConfirmDialog
        open={conflict}
        title="Program changed elsewhere"
        description="It was saved since you started editing. Reloading discards your draft."
        confirmLabel="Reload"
        onCancel={() => setConflict(false)}
        onConfirm={() => {
          setConflict(false);
          stopEditing();
          void reload();
        }}
      />
      {reauth && <ReauthDialog onClose={() => setReauth(false)} onSuccess={submit} />}
      {sharing && (
        <ShareDialog
          programId={saved.id}
          onClose={() => setSharing(false)}
          onOwnershipLost={() => void navigate("/programs")}
        />
      )}
    </div>
    </FeedbackContext.Provider>
    </RoundedRpeContext.Provider>
  );
}
