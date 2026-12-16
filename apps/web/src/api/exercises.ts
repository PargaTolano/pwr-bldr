import type { CreateExerciseInput, ExerciseDetail, ExerciseSummary } from "@pwr-bldr/shared";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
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

export function useCreateExercise() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ input, images }: { input: CreateExerciseInput; images: File[] }) => {
      const form = new FormData();
      form.append("data", JSON.stringify(input));
      for (const image of images) form.append("images", image);
      return api<ExerciseDetail>("POST", "/exercises", form);
    },
    onSuccess: () => client.invalidateQueries({ queryKey: ["exercises"] }),
  });
}
