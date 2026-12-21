import type { ExerciseOption, ProgressResponse } from "@pwr-bldr/shared";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { api } from "./client";

export interface TraineeInfo {
  userId: string;
  handle: string;
  email: string;
  deleted: boolean;
}

export interface ProgressRequest {
  exerciseId: string;
  granularity: "day" | "week" | "month";
  from?: string;
  to: string;
  all: boolean;
  timeZone: string;
}

export const browserTimeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

const base = (traineeId?: string) => (traineeId ? `/coaching/trainees/${traineeId}/progress` : "/progress");

/** Exercises with performed sets: the caller's own, or a coached trainee's (007 FR-009). */
export const useProgressExercises = (traineeId?: string) =>
  useQuery({
    queryKey: ["progress", traineeId ?? "own", "exercises"],
    queryFn: () =>
      api<{ exercises: ExerciseOption[]; trainee?: TraineeInfo }>("GET", `${base(traineeId)}/exercises`),
  });

/** One exercise's results. Keeps the previous result on screen while a new window loads. */
export const useProgress = (query: ProgressRequest | null, traineeId?: string) =>
  useQuery({
    queryKey: ["progress", traineeId ?? "own", query],
    enabled: query !== null,
    placeholderData: keepPreviousData,
    queryFn: () => {
      const q = query as ProgressRequest;
      const params = new URLSearchParams({
        exerciseId: q.exerciseId,
        granularity: q.granularity,
        to: q.to,
        timeZone: q.timeZone,
      });
      if (q.all) params.set("all", "true");
      else if (q.from) params.set("from", q.from);
      return api<ProgressResponse & { trainee?: TraineeInfo }>("GET", `${base(traineeId)}?${params}`);
    },
  });
