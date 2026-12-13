import type { AppState } from "./types";
import type { LifeState } from "./life";
import { addDays, dateKey, parseDate } from "./dates.ts";
import { goalRange, type GoalHorizon } from "./goals.ts";
export type ReviewKind = Exclude<GoalHorizon, "year">;
export type ReviewPeriod = { kind: ReviewKind; anchor: string };
export function reviewKey(period: ReviewPeriod) {
  return `${period.kind}:${goalRange(period.anchor, period.kind).start}`;
}
/** Review completed weeks on Monday and months on their final calendar day. */
export function dueReviews(now = new Date()): ReviewPeriod[] {
  const anchor = dateKey(now),
    periods: ReviewPeriod[] = [];
  if (now.getDay() === 1) periods.push({ kind: "week", anchor:dateKey(addDays(now,-1)) });
  if (
    now.getDate() ===
    new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate()
  )
    periods.push({ kind: "month", anchor });
  return periods;
}
export function nextReviewPeriod(period: ReviewPeriod) {
  return dateKey(
    addDays(parseDate(goalRange(period.anchor, period.kind).end), 1),
  );
}

export type WeeklyReviewSnapshot = Pick<AppState,"todos"|"events"|"dayNotes"> & {
  recurringEvents: string[];
  life: LifeState;
};

export function recentReviewCutoff(today: string) {
  return dateKey(addDays(parseDate(goalRange(today,"week").start),-28));
}
export function isCompletedReviewWeek(week: string,today: string) {
  return dateKey(addDays(parseDate(week),7)) <= today;
}
