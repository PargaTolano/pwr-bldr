export const round1 = (value: number): number => Math.round((value + Number.EPSILON) * 10) / 10;
