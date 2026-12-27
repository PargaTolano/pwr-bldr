import type { ProgramContent, TraineesResponse } from "@pwr-bldr/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { localToday } from "../lib/progressWindow";
import { api } from "./client";
import { browserTimeZone } from "./progress";

/** The coach's trainees. Sends the browser's own "today" and time zone (research R5). */
export const useTrainees = () =>
  useQuery({
    queryKey: ["trainees"],
    queryFn: () => {
      const params = new URLSearchParams({ today: localToday(), timeZone: browserTimeZone() });
      return api<TraineesResponse>("GET", `/coaching/trainees?${params}`);
    },
  });

/** "End coaching", by either side of a coached copy (009 FR-031). */
export function useEndCoaching(programId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => api<{ newOwnerEmail: string }>("POST", `/programs/${programId}/coaching/end`),
    // Also after a 409: the other person ended it, so what is shown is stale.
    onSettled: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: ["program", programId] }),
        client.invalidateQueries({ queryKey: ["programs"] }),
      ]),
  });
}

/** Hides "Coaching ended" at once and for every device (009 FR-035). */
export function useDismissNotice(programId: string) {
  const client = useQueryClient();
  const key = ["program", programId];
  return useMutation({
    mutationFn: () => api<void>("POST", `/programs/${programId}/coaching/dismiss-notice`),
    onMutate: async () => {
      await client.cancelQueries({ queryKey: key });
      const previous = client.getQueryData<ProgramContent>(key);
      if (previous) {
        client.setQueryData(key, { ...previous, access: { ...previous.access, coachingEnded: null } });
      }
      return { previous };
    },
    onError: (_error, _input, context) => {
      if (context?.previous) client.setQueryData(key, context.previous);
    },
  });
}

/** An answer to a coaching request. The lists are read again, also after "already answered". */
function useAnswer<Input>(send: (input: Input) => Promise<unknown>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: send,
    onSettled: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: ["trainees"] }),
        client.invalidateQueries({ queryKey: ["programs"] }),
      ]),
  });
}

export const useAcceptRequest = () =>
  useAnswer(({ id, programId }: { id: string; programId: string }) =>
    api<{ coachedCopyId: string }>("POST", `/coaching/requests/${id}/accept`, { programId }),
  );

export const useDeclineRequest = () => useAnswer((id: string) => api<void>("POST", `/coaching/requests/${id}/decline`));
