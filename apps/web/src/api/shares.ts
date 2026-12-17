import type { ShareInput, ShareSummary } from "@pwr-bldr/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./client";

export const useShares = (programId: string) =>
  useQuery({
    queryKey: ["shares", programId],
    queryFn: () => api<ShareSummary[]>("GET", `/programs/${programId}/shares`),
  });

export function useShare(programId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: ShareInput) =>
      api<{ share: ShareSummary; coachedCopyId: string | null }>(
        "POST",
        `/programs/${programId}/shares`,
        input,
      ),
    onSuccess: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: ["shares", programId] }),
        client.invalidateQueries({ queryKey: ["programs"] }),
      ]),
  });
}

export function useRevokeShare(programId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (shareId: string) =>
      api<{ newOwnerEmail: string } | undefined>("DELETE", `/programs/${programId}/shares/${shareId}`),
    onSuccess: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: ["shares", programId] }),
        client.invalidateQueries({ queryKey: ["programs"] }),
      ]),
  });
}

export function useCopyProgram() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (programId: string) => api<{ id: string }>("POST", `/programs/${programId}/copy`),
    onSuccess: () => client.invalidateQueries({ queryKey: ["programs"] }),
  });
}
