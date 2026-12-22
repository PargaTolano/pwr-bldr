// Shapes shared by the visual check scripts.

/** A node as figcraft `get_node` dumps it (only the fields we read). */
export interface DesignNode {
  id: number;
  name: string;
  type: string;
  visible?: boolean;
  width?: number;
  height?: number;
  absoluteBounds?: { x: number; y: number; width: number; height: number };
  fills?: { type: string; color?: string; visible?: boolean }[];
  strokes?: { type: string; color?: string; visible?: boolean }[];
  strokeWeight?: number;
  dashes?: number[];
  strokeSides?: { top?: number; right?: number; bottom?: number; left?: number } | string[];
  cornerRadius?: number | [number, number, number, number];
  layout?: { mode: string; gap: number; padding: [number, number, number, number] };
  sizing?: { horizontal: string; vertical: string };
  effects?: { type: string; visible?: boolean }[];
  fontFamily?: string;
  fontSize?: number;
  fontStyle?: string;
  lineHeight?: string;
  letterSpacing?: string;
  characters?: string;
  mainComponentName?: string;
  opacity?: number;
  children?: DesignNode[];
}

export interface TextSpec {
  family: string;
  size: number;
  weight: number;
  lh: number;
  color: string;
  letterSpacing: number;
}

export interface BorderSpec {
  color: string;
  /** Widths in CSS order: top, right, bottom, left. */
  widths: [number, number, number, number];
}

export interface Spec {
  /** Design node, for the report. */
  node: string;
  box?: { x: number; y: number; w: number; h: number };
  w?: number;
  /** The design sizes the width by its content ("hug"). */
  hugW?: boolean;
  h?: number;
  pad?: [number, number, number, number];
  gap?: number;
  /** One radius, or top-left, top-right, bottom-right, bottom-left. 9999 means full. */
  radius?: number | [number, number, number, number];
  bg?: string;
  border?: BorderSpec | null;
  shadow?: boolean;
  text?: TextSpec;
  icon?: { size: number; color: string };
}

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** One drawn text: its wording, type style and, when known, its box inside the slot. */
export interface TextTarget extends TextSpec {
  text: string;
  box?: Box;
}

/** One drawn mark of a chart, its box inside the slot (feature 007, T091). */
export interface Mark {
  kind: "bar" | "dot" | "grid" | "line";
  box: Box;
  color: string;
  /** Lines only: the dash pattern, empty when solid. */
  dash?: string;
}

export interface FrameTargets {
  viewport: [number, number];
  slots: Record<string, Spec>;
  /** Slot → every text drawn inside it (feature 007). */
  texts?: Record<string, TextTarget[]>;
  /** Chart slot → its marks (feature 007). */
  marks?: Record<string, Mark[]>;
}

export interface Targets {
  frames: Record<string, FrameTargets>;
  components: Record<string, Spec>;
}

/** `#RRGGBB` or `#RRGGBBAA` in lower case, alpha dropped when opaque. */
export function normColor(c: string): string {
  const s = c.toLowerCase();
  if (s.length === 9 && s.endsWith("ff")) return s.slice(0, 7);
  return s;
}
