/** "6 months": weeks below two months, then months, then years, rounded down (009 research R14). */
export function coachedFor(days: number): string {
  const count = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;
  if (days >= 365) return count(Math.floor(days / 365), "year");
  const months = Math.min(11, Math.floor(days / 30.4));
  return months >= 2 ? count(months, "month") : count(Math.floor(days / 7), "week");
}
