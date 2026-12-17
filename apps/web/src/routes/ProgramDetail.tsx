import { type DayLabeling, type ProgramContent } from "@pwr-bldr/shared";
import { useEffect, useMemo, useReducer, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { toast } from "sonner";
import { ApiError } from "../api/client";
import { useFeedback, useProgram, useSaveProgram } from "../api/programs";
import { useCopyProgram } from "../api/shares";
import { useCalcPreview } from "../api/useCalcPreview";
import { useRoundedRpe } from "../api/useRoundedRpe";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { FeedbackContext, type ViewFeedback } from "../components/feedback";
import type { PageEditing } from "../components/DayCard";
import { type ExerciseRef, OneRepMaxPanel } from "../components/OneRepMaxPanel";
import { ReauthDialog } from "../components/ReauthDialog";
import { ShareDialog } from "../components/ShareDialog";
import { SortableList } from "../components/SortableList";
import { UnitSelectors } from "../components/UnitSelectors";
import { UnsavedChangesGuard } from "../components/UnsavedChangesGuard";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { NativeSelect } from "../components/ui/native-select";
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
  if (query.isPending) return <p>Loading…</p>;
  if (query.data) return <Editor saved={query.data} reload={() => query.refetch()} />;
  const notFound = query.error instanceof ApiError && query.error.status === 404;
  return (
    <div className="space-y-2">
      <p role="alert">{notFound ? NO_ACCESS : friendlyMessage(query.error, "load the program")}</p>
      <Link className="underline" to="/programs">
        Back to programs
      </Link>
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
  const recordFeedback = useFeedback(saved.id);
  const navigate = useNavigate();
  useCalcPreview(draft, dispatch);
  const { role, coach, trainee } = saved.access;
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
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-1">
          {draft ? (
            <>
              <Input
                className="w-72 text-lg"
                aria-label="Program name"
                aria-invalid={!!errors.name}
                value={draft.name}
                onChange={(e) => dispatch({ type: "rename", name: e.target.value })}
              />
              {errors.name && <p className="text-sm text-destructive">{errors.name}</p>}
            </>
          ) : (
            <h1 className="text-2xl font-semibold">{program.name}</h1>
          )}
          <UnitSelectors unitSystem={program.unitSystem} />
          {(coach || trainee) && (
            <p className="text-sm text-muted-foreground">
              {coach && <>Coach: {coach}</>}
              {coach && trainee && " · "}
              {trainee && <>Trainee: {trainee}</>}
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {draft ? (
            <>
              <NativeSelect
                className="w-40"
                aria-label="Day labels"
                value={draft.dayLabeling}
                onChange={(e) => {
                  const labeling = e.target.value as DayLabeling;
                  if (labeling === "WEEKDAYS" && !canUseWeekdays(draft)) {
                    toast.error("Reduce every week to 7 days or fewer first.");
                    return;
                  }
                  dispatch({ type: "setLabeling", labeling });
                }}
              >
                <option value="NUMBERED">Numbered days</option>
                <option value="WEEKDAYS">Weekdays</option>
              </NativeSelect>
              <Button variant="outline" onClick={() => (dirty ? setDiscarding(true) : stopEditing())}>
                Discard
              </Button>
              <Button onClick={submit} disabled={errorCount > 0 || save.isPending}>
                Save
              </Button>
            </>
          ) : (
            <>
              {role === "OWNER" && (
                <Button variant="outline" onClick={() => setSharing(true)}>
                  Share
                </Button>
              )}
              {canCopy && (
                <Button variant="outline" onClick={copyToMine} disabled={copy.isPending}>
                  Copy to my programs
                </Button>
              )}
              {canEdit && <Button onClick={() => dispatch({ type: "start", program: saved })}>Edit</Button>}
            </>
          )}
        </div>
      </div>
      {errorCount > 0 && (
        <p role="status" className="text-sm text-destructive">
          Fix the highlighted fields before saving.
        </p>
      )}

      <OneRepMaxPanel
        program={program}
        editing={!!draft}
        target={target}
        onTarget={setTarget}
        onSet={(oneRepMax) => dispatch({ type: "setOneRepMax", oneRepMax })}
        onRemove={(exerciseId) => dispatch({ type: "removeOneRepMax", exerciseId })}
      />

      {program.weeks.length === 0 && (
        <p className="text-muted-foreground">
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
        <Button variant="outline" onClick={() => dispatch({ type: "addWeek" })}>
          Add week
        </Button>
      )}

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
