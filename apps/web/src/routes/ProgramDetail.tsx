import { type ProgramContent } from "@pwr-bldr/shared";
import { useEffect, useMemo, useReducer, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { toast } from "sonner";
import { ApiError } from "../api/client";
import { useFeedback, useProgram, useSaveProgram } from "../api/programs";
import { useCopyProgram } from "../api/shares";
import { useCalcPreview } from "../api/useCalcPreview";
import { useRoundedRpe } from "../api/useRoundedRpe";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { CollapseContext } from "../components/collapse";
import { FeedbackContext, type ViewFeedback } from "../components/feedback";
import { Icon } from "../components/Icon";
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

export const NO_ACCESS = "You no longer have access to this program.";

export function ProgramDetail() {
  const { id = "" } = useParams();
  // Keyed by id so a draft can never carry over to another program.
  return <ProgramPage key={id} id={id} />;
}

function ProgramPage({ id }: { id: string }) {
  const query = useProgram(id);
  if (query.isPending) return <p className="text-body text-text-muted">Loading…</p>;
  if (query.data) return <Editor saved={query.data} reload={() => query.refetch()} />;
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

function Editor({ saved, reload }: { saved: ProgramContent; reload: () => Promise<unknown> }) {
  const [draft, dispatch] = useReducer(draftReducer, null);
  const save = useSaveProgram(saved.id);
  const [rejected, setRejected] = useState<Errors>({});
  const [discarding, setDiscarding] = useState(false);
  const [reauth, setReauth] = useState(false);
  const [conflict, setConflict] = useState(false);
  const [target, setTarget] = useState<ExerciseRef | null>(null);
  const [sharing, setSharing] = useState(false);
  const copy = useCopyProgram();
  const collapse = useCollapsed();
  const recordFeedback = useFeedback(saved.id);
  const navigate = useNavigate();
  useCalcPreview(draft, dispatch);
  const { role, coach, trainee, traineeDeleted } = saved.access;
  const canEdit = role === "OWNER" || role === "FULL";
  const canCopy = role !== "TRAINEE";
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
        program: draft,
      },
      {
        onSuccess: () => {
          stopEditing();
          toast.success("Program saved.");
        },
        onError: (error) => {
          if (error instanceof ApiError && error.status === 401) return setReauth(true);
          if (error instanceof ApiError && error.status === 409) return setConflict(true);
          if (error instanceof ApiError && error.status === 404) return void toast.error(NO_ACCESS);
          if (error instanceof ApiError) setRejected(serverErrors(error.fieldErrors));
          toast.error(friendlyMessage(error, "save the program"));
        },
      },
    );
  };

  const editing: PageEditing | undefined = draft
    ? { errors, dispatch, onSetOneRepMax: setTarget }
    : undefined;

  return (
    <RoundedRpeContext.Provider value={roundedRpe}>
    <FeedbackContext.Provider value={draft ? null : viewFeedback}>
    <div className="flex flex-col gap-4 md:gap-6">
      {traineeDeleted && (
        <div
          role="status"
          className="sticky top-0 z-20 flex items-center gap-2 rounded-md border border-warning bg-warning-subtle px-4 py-3 text-body text-warning backdrop-blur"
        >
          <Icon.TriangleAlert className="shrink-0" />
          <span className="min-w-0 wrap-anywhere">
            {trainee}&apos;s account has been deleted. You can still view this copy of their program.
          </span>
        </div>
      )}
      <ProgramHeader
        mode={draft ? "editing" : role === "TRAINEE" ? "trainee" : canEdit ? "viewer-editor" : "view-copy"}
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
        onSave={submit}
        saveDisabled={errorCount > 0 || save.isPending}
        onShare={role === "OWNER" ? () => setSharing(true) : undefined}
        onCopy={canCopy ? copyToMine : undefined}
        copyDisabled={copy.isPending}
        onEdit={() => dispatch({ type: "start", program: saved })}
      />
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
