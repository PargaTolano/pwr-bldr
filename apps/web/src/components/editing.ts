import type { BlockAt, DraftAction } from "../lib/draftReducer";
import type { Errors } from "../lib/validation";
import type { ExerciseRef } from "./OneRepMaxPanel";

/** What a block's parts need while the program is being edited. */
export interface Editing {
  at: BlockAt;
  errors: Errors;
  /** Error path of this block, ending in a dot. */
  path: string;
  /** How many blocks the block's day holds, for the duplicate limit. */
  dayBlocks: number;
  dispatch: (action: DraftAction) => void;
  onSetOneRepMax: (exercise: ExerciseRef) => void;
}
