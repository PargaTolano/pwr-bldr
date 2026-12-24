import type {
  CreateProgramInput,
  FeedbackChange,
  Program,
  ProgramContent,
  ProgramListItem, Visibility } from "@pwr-bldr/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { applyFeedback } from "../lib/draftReducer";
import { api } from "./client";

export const usePrograms = () =>
  useQuery({
    queryKey: ["programs"],
    queryFn: () => api<ProgramListItem[]>("GET", "/programs"),
  });

export const useProgram = (id: string) =>
  useQuery({
    queryKey: ["program", id],
    queryFn: () => api<ProgramContent>("GET", `/programs/${id}`),
  });

export function useCreateProgram() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateProgramInput) => api<ProgramContent>("POST", "/programs", input),
    onSuccess: () => client.invalidateQueries({ queryKey: ["programs"] }),
  });
}

export function useDeleteProgram() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api<void>("DELETE", `/programs/${id}`),
    onSuccess: () => client.invalidateQueries({ queryKey: ["programs"] }),
  });
}

export function useSaveProgram(id: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      baseVersion: number;
      version: number;
      feedbackChanges: string[];
      /** Only when the owner changed it. */
      visibility?: Visibility;
      program: Program;
    }) =>
      api<ProgramContent>("PUT", `/programs/${id}/content`, input),
    onSuccess: (saved) => {
      client.setQueryData(["program", id], saved);
      return client.invalidateQueries({ queryKey: ["programs"] });
    },
  });
}

const mapSet = (program: ProgramContent, setId: string, map: Parameters<typeof applyFeedback>[1]) => ({
  ...program,
  weeks: program.weeks.map((week) => ({
    ...week,
    days: week.days.map((day) => ({
      ...day,
      blocks: day.blocks.map((block) => ({
        ...block,
        exercises: block.exercises.map((exercise) => ({
          ...exercise,
          sets: exercise.sets.map((set) => (set.id === setId ? applyFeedback(set, map) : set)),
        })),
      })),
    })),
  })),
});

/** Records feedback outside editing mode, shown at once and saved immediately (FR-026). */
export function useFeedback(programId: string) {
  const client = useQueryClient();
  const key = ["program", programId];
  return useMutation({
    mutationFn: ({ setId, change }: { setId: string; change: FeedbackChange }) => {
      const current = client.getQueryData<ProgramContent>(key);
      return api<ProgramContent>("PATCH", `/programs/${programId}/sets/${setId}/feedback`, {
        version: current?.version ?? 1,
        ...change,
      });
    },
    onMutate: async ({ setId, change }) => {
      await client.cancelQueries({ queryKey: key });
      const previous = client.getQueryData<ProgramContent>(key);
      if (previous) client.setQueryData(key, mapSet(previous, setId, change));
      return { previous };
    },
    onError: (_error, _input, context) => {
      if (context?.previous) client.setQueryData(key, context.previous);
    },
    onSuccess: (saved) => client.setQueryData(key, saved),
  });
}
