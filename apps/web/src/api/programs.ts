import type {
  CreateProgramInput,
  Program,
  ProgramContent,
  ProgramListItem,
} from "@pwr-bldr/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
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
    mutationFn: (input: { baseVersion: number; program: Program }) =>
      api<ProgramContent>("PUT", `/programs/${id}/content`, input),
    onSuccess: (saved) => {
      client.setQueryData(["program", id], saved);
      return client.invalidateQueries({ queryKey: ["programs"] });
    },
  });
}
