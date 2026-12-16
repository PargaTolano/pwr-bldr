import {
  type Block,
  type CalcPreviewResult,
  type Cell,
  cellError,
  type Column,
  type ColumnType,
  type Day,
  type DayLabeling,
  type DayType,
  type OneRepMax,
  type ProgramContent,
  type Row,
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

export interface ColumnInput {
  name: string;
  type: ColumnType;
  boundPercentageColumnClientId?: string | null;
}

export type DraftAction =
  | { type: "start"; program: ProgramContent }
  | { type: "clear" }
  | { type: "rename"; name: string }
  | { type: "setLabeling"; labeling: DayLabeling }
  | { type: "addWeek" }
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
  | ({ type: "moveColumn"; columnId: string; offset: -1 | 1 } & BlockAt)
  | ({ type: "removeColumn"; columnId: string } & BlockAt)
  | ({ type: "addRow" } & BlockAt)
  | ({ type: "setExercise"; row: number; exerciseId: string; exerciseName: string } & BlockAt)
  | ({ type: "setCell"; row: number; columnId: string; cell: Cell | null } & BlockAt)
  | ({ type: "removeRow"; row: number } & BlockAt)
  | { type: "setOneRepMax"; oneRepMax: OneRepMax }
  | { type: "removeOneRepMax"; exerciseId: string }
  | { type: "applyCalc"; results: CalcPreviewResult[] };

export const calcKey = (block: Block, row: Row) => `${block.id}|${row.id}`;

/** Weekday labeling allows at most seven days a week. */
export const canUseWeekdays = (program: ProgramContent) =>
  program.weeks.every((week) => week.days.length <= WEEKDAYS.length);

const replaceAt = <T>(items: T[], index: number, next: (item: T) => T): T[] =>
  items.map((item, i) => (i === index ? next(item) : item));

const removeAt = <T>(items: T[], index: number): T[] => items.filter((_, i) => i !== index);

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

/** Turns a column's computed cells into typed values, dropping empty ones. */
function makeManual(rows: Row[], columnId: string): Row[] {
  return rows.map((row) => {
    const cell = row.values[columnId];
    if (!cell) return row;
    const values = { ...row.values };
    if (cell.value === null) delete values[columnId];
    else values[columnId] = { value: cell.value, source: "manual" };
    return { ...row, values };
  });
}

/** Whether a cell can be kept when its column changes type. */
export const keepsValue = (type: ColumnType, cell: Cell) =>
  cell.value !== null && cellError(type, { value: cell.value }) === null;

function updateColumn(block: Block, columnId: string, input: ColumnInput): Block {
  const old = block.columns.find((c) => c.clientId === columnId);
  if (!old) return block;
  // The exercise column can be renamed but never retyped (FR-019a).
  const type = old.type === "EXERCISE" ? "EXERCISE" : input.type;
  const bound = type === "WEIGHT" ? (input.boundPercentageColumnClientId ?? null) : null;

  let rows = block.rows;
  if (type !== old.type) {
    rows = rows.map((row) => {
      const cell = row.values[columnId];
      if (!cell) return row;
      const values = { ...row.values };
      if (keepsValue(type, cell)) values[columnId] = { value: cell.value };
      else delete values[columnId];
      return { ...row, values };
    });
  } else if (old.boundPercentageColumnClientId && !bound) {
    rows = makeManual(rows, columnId);
  }

  let columns: Column[] = block.columns.map((c) =>
    c.clientId === columnId
      ? { ...c, name: input.name, type, boundPercentageColumnClientId: bound }
      : c,
  );
  // The percentage column changed type: unbind the weight that depended on it.
  if (old.type === "PERCENTAGE" && type !== "PERCENTAGE") {
    for (const column of columns) {
      if (column.boundPercentageColumnClientId === columnId) {
        rows = makeManual(rows, column.clientId);
      }
    }
    columns = columns.map((c) =>
      c.boundPercentageColumnClientId === columnId
        ? { ...c, boundPercentageColumnClientId: null }
        : c,
    );
  }
  return { ...block, columns, rows };
}

function removeColumn(block: Block, columnId: string): Block {
  const target = block.columns.find((c) => c.clientId === columnId);
  if (!target || target.type === "EXERCISE") return block;
  let rows = block.rows.map((row) => {
    const values = { ...row.values };
    delete values[columnId];
    return { ...row, values };
  });
  const columns = block.columns
    .filter((c) => c.clientId !== columnId)
    .map((column) => {
      if (column.boundPercentageColumnClientId !== columnId) return column;
      rows = makeManual(rows, column.clientId);
      return { ...column, boundPercentageColumnClientId: null };
    });
  return { ...block, columns, rows };
}

function setCell(block: Block, rowIndex: number, columnId: string, cell: Cell | null): Block {
  const weight = block.columns.find((c) => c.type === "WEIGHT");
  return {
    ...block,
    rows: replaceAt(block.rows, rowIndex, (row) => {
      const values = { ...row.values };
      if (cell) values[columnId] = cell;
      else delete values[columnId];
      const next = { ...row, values };
      // Clearing a bound percentage hands the weight back to the user.
      return !cell && weight?.boundPercentageColumnClientId === columnId
        ? makeManual([next], weight.clientId)[0]!
        : next;
    }),
  };
}

function applyCalc(state: ProgramContent, results: CalcPreviewResult[]): ProgramContent {
  const byKey = new Map(results.map((result) => [result.key, result]));
  let changed = false;

  const calculate = (block: Block): Block => {
    const weight = block.columns.find((c) => c.type === "WEIGHT");
    const rpe = block.columns.find((c) => c.type === "RPE");
    const rows = block.rows.map((row) => {
      const result = byKey.get(calcKey(block, row));
      if (!result) return row;
      const values = { ...row.values };
      const missing = result.missingOneRepMax ? { missingOneRepMax: true } : {};
      const write = (columnId: string, value: number | null) => {
        const next: Cell = { value, source: "computed", ...missing };
        const old = values[columnId];
        if (
          old?.value !== next.value ||
          old.source !== "computed" ||
          !!old.missingOneRepMax !== !!next.missingOneRepMax
        ) {
          values[columnId] = next;
          changed = true;
        }
      };
      if (weight && result.weight !== undefined) write(weight.clientId, result.weight);
      if (rpe && values[rpe.clientId]?.source === "computed" && result.rpe !== undefined) {
        write(rpe.clientId, result.rpe);
      }
      return { ...row, values };
    });
    return { ...block, rows };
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
            columns: [{ clientId: newId(), name: "Exercise", type: "EXERCISE" }],
            rows: [],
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
      return updateBlock(state, action, (block) => ({
        ...block,
        columns: [...block.columns, { ...action.column, clientId: newId() }],
      }));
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
        [columns[from], columns[to]] = [columns[to]!, columns[from]!];
        return { ...block, columns };
      });
    case "removeColumn":
      return updateBlock(state, action, (block) => removeColumn(block, action.columnId));
    case "addRow":
      return updateBlock(state, action, (block) => ({
        ...block,
        rows: [...block.rows, { id: newId(), exerciseId: "", values: {} }],
      }));
    case "setExercise":
      return updateBlock(state, action, (block) => ({
        ...block,
        rows: replaceAt(block.rows, action.row, (row) => ({
          ...row,
          exerciseId: action.exerciseId,
          exerciseName: action.exerciseName,
        })),
      }));
    case "setCell":
      return updateBlock(state, action, (block) =>
        setCell(block, action.row, action.columnId, action.cell),
      );
    case "removeRow":
      return updateBlock(state, action, (block) => ({
        ...block,
        rows: removeAt(block.rows, action.row),
      }));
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
