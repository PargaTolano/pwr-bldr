import {
  type Block,
  type BlockExercise,
  type CalcPreviewResult,
  type Cell,
  cellError,
  type Column,
  type ColumnType,
  type Day,
  type DayLabeling,
  type DayType,
  type ExerciseSet,
  type FeedbackChange,
  linkAnchor,
  type OneRepMax,
  type Visibility,
  type ProgramContent,
  type Weekday,
  WEEKDAYS,
} from "@pwr-bldr/shared";
import { newId } from "./utils";

export type Draft = ProgramContent | null;

export interface BlockAt {
  week: number;
  day: number;
  block: number;
}

export interface ExerciseAt extends BlockAt {
  exercise: number;
}

/** A drag within one parent list. */
export interface Move {
  from: number;
  to: number;
}

export interface ColumnInput {
  name: string;
  type: ColumnType;
  /** Trainees may record performed values in this column (FR-008a). */
  feedbackable?: boolean;
}

export type DraftAction =
  | { type: "start"; program: ProgramContent }
  | { type: "clear" }
  | { type: "rename"; name: string }
  | { type: "setVisibility"; visibility: Visibility }
  | { type: "setTags"; tags: string[] }
  | { type: "setDescription"; description: string }
  | { type: "setLabeling"; labeling: DayLabeling }
  | { type: "addWeek" }
  | { type: "duplicateWeek"; week: number }
  | { type: "duplicateDay"; week: number; day: number }
  | ({ type: "duplicateBlock" } & BlockAt)
  | { type: "removeWeek"; week: number }
  | { type: "addDay"; week: number; dayType: DayType; weekday?: Weekday | null }
  | { type: "removeDay"; week: number; day: number }
  | { type: "setDayType"; week: number; day: number; dayType: DayType }
  | { type: "setWeekday"; week: number; day: number; weekday: Weekday }
  | { type: "addBlock"; week: number; day: number; title: string; description?: string }
  | ({ type: "removeBlock" } & BlockAt)
  | ({ type: "setNotes"; notes: string } & BlockAt)
  | ({ type: "addColumn"; column: ColumnInput } & BlockAt)
  | ({ type: "updateColumn"; columnId: string; column: ColumnInput } & BlockAt)
  | ({ type: "moveColumn"; columnId: string; offset: number } & BlockAt)
  | ({ type: "removeColumn"; columnId: string } & BlockAt)
  | ({ type: "addExercise" } & BlockAt)
  | ({ type: "setExercise"; exerciseId: string; exerciseName: string } & ExerciseAt)
  | ({ type: "removeExercise" } & ExerciseAt)
  | ({ type: "addSet" } & ExerciseAt)
  | ({ type: "duplicateSet"; set: number } & ExerciseAt)
  | ({ type: "removeSet"; set: number } & ExerciseAt)
  | ({ type: "setCell"; set: number; columnId: string; cell: Cell | null } & ExerciseAt)
  | ({ type: "setFeedback"; set: number; change: FeedbackChange } & ExerciseAt)
  | ({ type: "moveWeek" } & Move)
  | ({ type: "moveDay"; week: number } & Move)
  | ({ type: "moveBlock"; week: number; day: number } & Move)
  | ({ type: "moveExercise" } & BlockAt & Move)
  | ({ type: "moveSet" } & ExerciseAt & Move)
  | { type: "setOneRepMax"; oneRepMax: OneRepMax }
  | { type: "removeOneRepMax"; exerciseId: string }
  | { type: "applyCalc"; results: CalcPreviewResult[] };

export const calcKey = (block: Block, exercise: BlockExercise, set: ExerciseSet) =>
  `${block.id}|${exercise.id}|${set.id}`;

const autoCell = (): Cell => ({ value: null, source: "computed" });

/** A new set calculates its RPE unless one is typed (FR-026). */
/** Where a new, duplicated or copied set starts (FR-023). */
export const noFeedback = { status: "PENDING", failureReason: "", notes: "", performed: {} } as const satisfies Partial<ExerciseSet>;

const newSet = (block: Block): ExerciseSet => {
  const rpe = block.columns.find((c) => c.type === "RPE");
  return { id: newId(), values: rpe ? { [rpe.clientId]: autoCell() } : {}, ...noFeedback, performed: {} };
};

/** Gives every set without an RPE a calculated one. */
const autoRpe = (exercises: BlockExercise[], columnId: string) =>
  mapSets(exercises, (set) =>
    set.values[columnId] ? set : { ...set, values: { ...set.values, [columnId]: autoCell() } },
  );

/** The column linked to this one, when the block has both weight and percentage. */
function partnerOf(columns: Column[], columnId: string): Column | undefined {
  const weight = columns.find((c) => c.type === "WEIGHT");
  const percentage = columns.find((c) => c.type === "PERCENTAGE");
  if (columnId === weight?.clientId) return percentage;
  return columnId === percentage?.clientId ? weight : undefined;
}

/**
 * A copy of a block for duplication (FR-019): new ids everywhere, values re-keyed to the new
 * column ids, feedbackable flags kept, and feedback reset.
 */
export function cloneBlock(block: Block): Block {
  const ids = new Map(block.columns.map((column) => [column.clientId, newId()]));
  const rekey = <T>(map: Record<string, T>) =>
    Object.fromEntries(Object.entries(map).map(([id, value]) => [ids.get(id) ?? id, value]));
  return {
    ...structuredClone(block),
    id: newId(),
    columns: block.columns.map((column) => ({ ...column, clientId: ids.get(column.clientId)!, id: undefined } as Column)),
    exercises: block.exercises.map((exercise) => ({
      ...exercise,
      id: newId(),
      sets: exercise.sets.map((set) => ({
        id: newId(),
        values: rekey(structuredClone(set.values)),
        ...noFeedback,
        performed: {},
      })),
    })),
  };
}

const cloneDay = (day: Day): Day => ({ ...day, id: newId(), blocks: day.blocks.map(cloneBlock) });

/** Most items a parent may hold, as the content schema allows. */
export const LIMITS = { weeks: 104, days: 31, blocks: 20 } as const;

/**
 * The weekday a duplicate of a day takes in weekday labeling: the first one after the original
 * that still comes before the next day, or null when there is none (FR-021).
 */
export function nextFreeWeekday(days: Day[], index: number): Weekday | null {
  const from = WEEKDAYS.indexOf(days[index]?.weekday as Weekday);
  const next = days[index + 1]?.weekday;
  const until = next ? WEEKDAYS.indexOf(next) : WEEKDAYS.length;
  return from >= 0 && from + 1 < until ? WEEKDAYS[from + 1]! : null;
}

/** Weekday labeling allows at most seven days a week. */
export const canUseWeekdays = (program: ProgramContent) =>
  program.weeks.every((week) => week.days.length <= WEEKDAYS.length);

const replaceAt = <T>(items: T[], index: number, next: (item: T) => T): T[] =>
  items.map((item, i) => (i === index ? next(item) : item));

const removeAt = <T>(items: T[], index: number): T[] => items.filter((_, i) => i !== index);

/** Returns the same array when there is nothing to move. */
function moved<T>(items: T[], { from, to }: Move): T[] {
  const valid = (i: number) => Number.isInteger(i) && i >= 0 && i < items.length;
  if (from === to || !valid(from) || !valid(to)) return items;
  return items.toSpliced(from, 1).toSpliced(to, 0, items[from]!);
}

function updateDay(
  state: ProgramContent,
  week: number,
  day: number,
  next: (day: Day) => Day,
): ProgramContent {
  return {
    ...state,
    weeks: replaceAt(state.weeks, week, (w) => ({ ...w, days: replaceAt(w.days, day, next) })),
  };
}

const updateBlock = (state: ProgramContent, at: BlockAt, next: (block: Block) => Block) =>
  updateDay(state, at.week, at.day, (day) => ({
    ...day,
    blocks: replaceAt(day.blocks, at.block, next),
  }));

const updateExercise = (
  state: ProgramContent,
  at: ExerciseAt,
  next: (exercise: BlockExercise) => BlockExercise,
) =>
  updateBlock(state, at, (block) => ({
    ...block,
    exercises: replaceAt(block.exercises, at.exercise, next),
  }));

const mapSets = (
  exercises: BlockExercise[],
  next: (set: ExerciseSet) => ExerciseSet,
): BlockExercise[] =>
  exercises.map((exercise) => ({ ...exercise, sets: exercise.sets.map(next) }));

/** Turns one set's computed cell into a typed value, dropping an empty one. */
function manualCell(set: ExerciseSet, columnId: string): ExerciseSet {
  const cell = set.values[columnId];
  if (!cell) return set;
  const values = { ...set.values };
  if (cell.value === null) delete values[columnId];
  else values[columnId] = { value: cell.value, source: "manual" };
  return { ...set, values };
}

const makeManual = (exercises: BlockExercise[], columnId: string) =>
  mapSets(exercises, (set) => manualCell(set, columnId));

/** Whether a cell can be kept when its column changes type. */
export const keepsValue = (type: ColumnType, cell: Cell) =>
  cell.value !== null && cellError(type, { value: cell.value }) === null;

function updateColumn(block: Block, columnId: string, input: ColumnInput): Block {
  const old = block.columns.find((c) => c.clientId === columnId);
  if (!old) return block;
  const type = input.type;

  let exercises = block.exercises;
  if (type !== old.type) {
    // The link ends here: the other column keeps its calculated values as typed ones.
    const partner = partnerOf(block.columns, columnId);
    if (partner) exercises = makeManual(exercises, partner.clientId);
    exercises = mapSets(exercises, (set) => {
      const cell = set.values[columnId];
      if (!cell) return set;
      const values = { ...set.values };
      if (keepsValue(type, cell)) values[columnId] = { value: cell.value };
      else delete values[columnId];
      return { ...set, values };
    });
    // Performed values were recorded for the old type.
    exercises = mapSets(exercises, (set) => withoutPerformed(set, columnId));
    if (type === "RPE") exercises = autoRpe(exercises, columnId);
  }

  const columns = block.columns.map((c) =>
    c.clientId === columnId
      ? { ...c, name: input.name, type, feedbackable: input.feedbackable ?? c.feedbackable ?? false }
      : c,
  );
  return { ...block, columns, exercises };
}

function withoutPerformed(set: ExerciseSet, columnId: string): ExerciseSet {
  if (!set.performed || !(columnId in set.performed)) return set;
  const { [columnId]: _, ...performed } = set.performed;
  return { ...set, performed };
}

/** Applies a status, failure reason, set notes or performed values change to a set (FR-025 to FR-027). */
export function applyFeedback(set: ExerciseSet, change: FeedbackChange): ExerciseSet {
  let next = { ...set };
  if (change.status !== undefined) next.status = change.status;
  if (change.failureReason !== undefined) next.failureReason = change.failureReason;
  if (change.notes !== undefined) next.notes = change.notes;
  for (const [columnId, value] of Object.entries(change.performed ?? {})) {
    next =
      value === null
        ? withoutPerformed(next, columnId)
        : { ...next, performed: { ...next.performed, [columnId]: value } };
  }
  return next;
}

function removeColumn(block: Block, columnId: string): Block {
  const partner = partnerOf(block.columns, columnId);
  let exercises = mapSets(block.exercises, (set) => {
    const values = { ...set.values };
    delete values[columnId];
    return withoutPerformed({ ...set, values }, columnId);
  });
  if (partner) exercises = makeManual(exercises, partner.clientId);
  return { ...block, columns: block.columns.filter((c) => c.clientId !== columnId), exercises };
}

function setCell(block: Block, set: ExerciseSet, columnId: string, cell: Cell | null): ExerciseSet {
  const values = { ...set.values };
  const partner = partnerOf(block.columns, columnId);
  if (partner) {
    const old = values[columnId];
    if (!cell) {
      // Nothing left to calculate the other value from.
      delete values[columnId];
      delete values[partner.clientId];
    } else {
      values[columnId] = { value: cell.value, source: "manual" };
      const unchanged = old && old.source !== "computed" && old.value === cell.value;
      if (!unchanged) values[partner.clientId] = autoCell();
    }
  } else if (cell) values[columnId] = cell;
  else if (block.columns.find((c) => c.clientId === columnId)?.type === "RPE") {
    values[columnId] = autoCell();
  } else delete values[columnId];
  return { ...set, values };
}

function applyCalc(state: ProgramContent, results: CalcPreviewResult[]): ProgramContent {
  const byKey = new Map(results.map((result) => [result.key, result]));
  let changed = false;

  const calculate = (block: Block): Block => {
    const weight = block.columns.find((c) => c.type === "WEIGHT");
    const percentage = block.columns.find((c) => c.type === "PERCENTAGE");
    const rpe = block.columns.find((c) => c.type === "RPE");
    const calculateSet = (exercise: BlockExercise, set: ExerciseSet): ExerciseSet => {
      const result = byKey.get(calcKey(block, exercise, set));
      if (!result) return set;
      const values = { ...set.values };
      const missing = result.missingOneRepMax ? { missingOneRepMax: true } : {};
      const write = (columnId: string, value: number | null) => {
        const next: Cell = { value, source: "computed", ...missing };
        const old = values[columnId];
        // Without a 1RM, a value typed earlier is kept rather than emptied.
        if (value === null && old && old.source !== "computed" && old.value !== null) return;
        if (
          old?.value !== next.value ||
          old.source !== "computed" ||
          !!old.missingOneRepMax !== !!next.missingOneRepMax
        ) {
          values[columnId] = next;
          changed = true;
        }
      };
      // Only the value that was not typed may be written.
      const anchor = linkAnchor(block, set);
      if (weight && anchor === "percentage" && result.weight !== undefined) {
        write(weight.clientId, result.weight);
      }
      if (percentage && anchor === "weight" && result.percentage !== undefined) {
        write(percentage.clientId, result.percentage);
      }
      if (rpe && values[rpe.clientId]?.source === "computed" && result.rpe !== undefined) {
        write(rpe.clientId, result.rpe);
      }
      return { ...set, values };
    };
    return {
      ...block,
      exercises: block.exercises.map((exercise) => ({
        ...exercise,
        sets: exercise.sets.map((set) => calculateSet(exercise, set)),
      })),
    };
  };

  const weeks = state.weeks.map((week) => ({
    ...week,
    days: week.days.map((day) => ({ ...day, blocks: day.blocks.map(calculate) })),
  }));
  // Returning the same object avoids a render loop when nothing changed.
  return changed ? { ...state, weeks } : state;
}

export function draftReducer(state: Draft, action: DraftAction): Draft {
  if (action.type === "start") return structuredClone(action.program);
  if (action.type === "clear" || !state) return null;

  switch (action.type) {
    case "rename":
      return { ...state, name: action.name };
    case "setVisibility":
      return { ...state, visibility: action.visibility };
    case "setTags":
      return { ...state, tags: action.tags };
    case "setDescription":
      return { ...state, description: action.description };
    case "setLabeling": {
      if (action.labeling === "WEEKDAYS" && !canUseWeekdays(state)) return state;
      return {
        ...state,
        dayLabeling: action.labeling,
        weeks: state.weeks.map((week) => ({
          ...week,
          days: week.days.map((day, i) => ({
            ...day,
            weekday: action.labeling === "WEEKDAYS" ? WEEKDAYS[i] : null,
          })),
        })),
      };
    }
    case "addWeek":
      return { ...state, weeks: [...state.weeks, { id: newId(), days: [] }] };
    case "duplicateWeek": {
      const week = state.weeks[action.week];
      if (!week || state.weeks.length >= LIMITS.weeks) return state;
      const copy = { ...week, id: newId(), days: week.days.map(cloneDay) };
      return { ...state, weeks: state.weeks.toSpliced(action.week + 1, 0, copy) };
    }
    case "duplicateDay":
      return {
        ...state,
        weeks: replaceAt(state.weeks, action.week, (week) => {
          const day = week.days[action.day];
          if (!day || week.days.length >= LIMITS.days) return week;
          let weekday = day.weekday ?? null;
          if (state.dayLabeling === "WEEKDAYS") {
            weekday = nextFreeWeekday(week.days, action.day);
            if (!weekday) return week;
          }
          return { ...week, days: week.days.toSpliced(action.day + 1, 0, { ...cloneDay(day), weekday }) };
        }),
      };
    case "duplicateBlock":
      return {
        ...state,
        weeks: replaceAt(state.weeks, action.week, (week) => ({
          ...week,
          days: replaceAt(week.days, action.day, (day) => {
            const block = day.blocks[action.block];
            if (!block || day.blocks.length >= LIMITS.blocks) return day;
            return { ...day, blocks: day.blocks.toSpliced(action.block + 1, 0, cloneBlock(block)) };
          }),
        })),
      };
    case "removeWeek":
      return { ...state, weeks: removeAt(state.weeks, action.week) };
    case "addDay":
      return {
        ...state,
        weeks: replaceAt(state.weeks, action.week, (week) => ({
          ...week,
          days: [
            ...week.days,
            { id: newId(), type: action.dayType, weekday: action.weekday ?? null, blocks: [] },
          ],
        })),
      };
    case "removeDay":
      return {
        ...state,
        weeks: replaceAt(state.weeks, action.week, (week) => ({
          ...week,
          days: removeAt(week.days, action.day),
        })),
      };
    case "setDayType":
      return updateDay(state, action.week, action.day, (day) => ({
        ...day,
        type: action.dayType,
        blocks: action.dayType === "REST" ? [] : day.blocks,
      }));
    case "setWeekday":
      return updateDay(state, action.week, action.day, (day) => ({
        ...day,
        weekday: action.weekday,
      }));
    case "addBlock":
      return updateDay(state, action.week, action.day, (day) => ({
        ...day,
        blocks: [
          ...day.blocks,
          {
            id: newId(),
            title: action.title,
            description: action.description || null,
            notes: "",
            columns: [],
            exercises: [],
          },
        ],
      }));
    case "removeBlock":
      return updateDay(state, action.week, action.day, (day) => ({
        ...day,
        blocks: removeAt(day.blocks, action.block),
      }));
    case "setNotes":
      return updateBlock(state, action, (block) => ({ ...block, notes: action.notes }));
    case "addColumn":
      return updateBlock(state, action, (block) => {
        const column = { ...action.column, clientId: newId(), feedbackable: action.column.feedbackable ?? false };
        return {
          ...block,
          columns: [...block.columns, column],
          exercises:
            column.type === "RPE" ? autoRpe(block.exercises, column.clientId) : block.exercises,
        };
      });
    case "updateColumn":
      return updateBlock(state, action, (block) =>
        updateColumn(block, action.columnId, action.column),
      );
    case "moveColumn":
      return updateBlock(state, action, (block) => {
        const from = block.columns.findIndex((c) => c.clientId === action.columnId);
        const to = from + action.offset;
        if (from < 0 || to < 0 || to >= block.columns.length) return block;
        const columns = [...block.columns];
        columns.splice(to, 0, ...columns.splice(from, 1));
        return { ...block, columns };
      });
    case "removeColumn":
      return updateBlock(state, action, (block) => removeColumn(block, action.columnId));
    case "addExercise":
      return updateBlock(state, action, (block) => ({
        ...block,
        exercises: [...block.exercises, { id: newId(), exerciseId: "", sets: [newSet(block)] }],
      }));
    case "setExercise":
      return updateExercise(state, action, (exercise) => ({
        ...exercise,
        exerciseId: action.exerciseId,
        exerciseName: action.exerciseName,
      }));
    case "removeExercise":
      return updateBlock(state, action, (block) => ({
        ...block,
        exercises: removeAt(block.exercises, action.exercise),
      }));
    case "addSet":
      return updateBlock(state, action, (block) => ({
        ...block,
        exercises: replaceAt(block.exercises, action.exercise, (exercise) => ({
          ...exercise,
          sets: [...exercise.sets, newSet(block)],
        })),
      }));
    case "duplicateSet":
      return updateExercise(state, action, (exercise) => {
        const source = exercise.sets[action.set];
        if (!source) return exercise;
        const copy = { id: newId(), values: structuredClone(source.values), ...noFeedback, performed: {} };
        return { ...exercise, sets: exercise.sets.toSpliced(action.set + 1, 0, copy) };
      });
    case "setFeedback":
      return updateExercise(state, action, (exercise) => ({
        ...exercise,
        sets: replaceAt(exercise.sets, action.set, (set) => applyFeedback(set, action.change)),
      }));
    case "removeSet":
      return updateExercise(state, action, (exercise) => ({
        ...exercise,
        sets: removeAt(exercise.sets, action.set),
      }));
    case "setCell":
      return updateBlock(state, action, (block) => ({
        ...block,
        exercises: replaceAt(block.exercises, action.exercise, (exercise) => ({
          ...exercise,
          sets: replaceAt(exercise.sets, action.set, (set) =>
            setCell(block, set, action.columnId, action.cell),
          ),
        })),
      }));
    case "moveWeek": {
      const weeks = moved(state.weeks, action);
      return weeks === state.weeks ? state : { ...state, weeks };
    }
    case "moveDay": {
      const week = state.weeks[action.week];
      const days = week && moved(week.days, action);
      if (!week || !days || days === week.days) return state;
      // Weekdays stay where they are; the day contents move between them (FR-010).
      const kept = days.map((day, i) => ({ ...day, weekday: week.days[i]!.weekday }));
      return { ...state, weeks: replaceAt(state.weeks, action.week, (w) => ({ ...w, days: kept })) };
    }
    case "moveBlock": {
      const blocks = state.weeks[action.week]?.days[action.day]?.blocks;
      if (!blocks || moved(blocks, action) === blocks) return state;
      return updateDay(state, action.week, action.day, (day) => ({
        ...day,
        blocks: moved(day.blocks, action),
      }));
    }
    case "moveExercise": {
      const list = state.weeks[action.week]?.days[action.day]?.blocks[action.block]?.exercises;
      if (!list || moved(list, action) === list) return state;
      return updateBlock(state, action, (block) => ({
        ...block,
        exercises: moved(block.exercises, action),
      }));
    }
    case "moveSet": {
      const block = state.weeks[action.week]?.days[action.day]?.blocks[action.block];
      const sets = block?.exercises[action.exercise]?.sets;
      if (!sets || moved(sets, action) === sets) return state;
      return updateExercise(state, action, (exercise) => ({
        ...exercise,
        sets: moved(exercise.sets, action),
      }));
    }
    case "setOneRepMax": {
      const others = state.oneRepMaxes.filter(
        (orm) => orm.exerciseId !== action.oneRepMax.exerciseId,
      );
      return { ...state, oneRepMaxes: [...others, action.oneRepMax] };
    }
    case "removeOneRepMax":
      return {
        ...state,
        oneRepMaxes: state.oneRepMaxes.filter((orm) => orm.exerciseId !== action.exerciseId),
      };
    case "applyCalc":
      return applyCalc(state, action.results);
  }
}
