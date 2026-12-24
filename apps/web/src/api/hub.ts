import { HUB_PAGE, type HubProgramList, type HubSort, type HubTags } from "@pwr-bldr/shared";
import { keepPreviousData, useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { api } from "./client";

/** The Hub's results, kept by what the address says, so that going back restores them (R10). */
export const useHubPrograms = (q: string, tags: string[], sort: HubSort) =>
  useInfiniteQuery({
    queryKey: ["hub", q, tags, sort],
    queryFn: ({ pageParam }) => {
      const query = new URLSearchParams({ q, sort, offset: String(pageParam) });
      for (const tag of tags) query.append("tag", tag);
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
