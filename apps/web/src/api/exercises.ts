import type { ExerciseDetail, ExerciseSummary } from "@pwr-bldr/shared";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { api } from "./client";

export const useExerciseSearch = (query: string) =>
  useQuery({
    queryKey: ["exercises", query],
    queryFn: () =>
      api<ExerciseSummary[]>("GET", `/exercises?query=${encodeURIComponent(query)}`),
    placeholderData: keepPreviousData,
  });

export const useExercise = (id: string | null) =>
  useQuery({
    queryKey: ["exercise", id],
    queryFn: () => api<ExerciseDetail>("GET", `/exercises/${encodeURIComponent(id as string)}`),
    enabled: id !== null,
    staleTime: Infinity,
  });
