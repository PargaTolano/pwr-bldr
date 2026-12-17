export const round1 = (value: number): number => Math.round((value + Number.EPSILON) * 10) / 10;
/** Weights and 1RMs are kg with up to four decimals (004 research R3). */
export const round4 = (value: number): number => Math.round((value + Number.EPSILON) * 10_000) / 10_000;
