import { HUB_PAGE, type HubProgramList, type HubSort, type HubTags, type ProgramContent, type ProgramStats } from "@pwr-bldr/shared";
import { keepPreviousData, useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./client";

/** The Hub's results, kept by what the address says, so that going back restores them (R10). */
export const useHubPrograms = (q: string, tags: string[], sort: HubSort, by: string) =>
  useInfiniteQuery({
    queryKey: ["hub", q, tags, sort, by],
    queryFn: ({ pageParam }) => {
      const query = new URLSearchParams({ q, sort, offset: String(pageParam) });
      for (const tag of tags) query.append("tag", tag);
      if (by) query.set("by", by);
      return api<HubProgramList>("GET", `/hub/programs?${query}`);
    },
    initialPageParam: 0,
    getNextPageParam: (last, pages) => (pages.length * HUB_PAGE < last.matching ? pages.length * HUB_PAGE : undefined),
    placeholderData: keepPreviousData,
  });

/** Tags of public programs that hold the text. */
export function useHubTags(text: string): string[] {
  const q = text.trim();
  const { data } = useQuery({
    queryKey: ["hubTags", q],
    queryFn: () => api<HubTags>("GET", `/hub/tags?${new URLSearchParams({ q })}`),
    placeholderData: keepPreviousData,
  });
  return data?.tags ?? [];
}

/** Gives, changes or, with null, removes the caller's rating. */
export function useRateProgram(programId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (stars: number | null) =>
      stars === null
        ? api<ProgramStats>("DELETE", `/programs/${programId}/rating`)
        : api<ProgramStats>("PUT", `/programs/${programId}/rating`, { stars }),
    onSuccess: (stats) => {
      client.setQueryData<ProgramContent>(["program", programId], (program) => program && { ...program, stats });
      // The average drives the Hub's cards and its Stars order.
      return client.invalidateQueries({ queryKey: ["hub"] });
    },
  });
}
