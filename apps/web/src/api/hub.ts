import { HUB_PAGE, type HubProgramList, type HubSort } from "@pwr-bldr/shared";
import { keepPreviousData, useInfiniteQuery } from "@tanstack/react-query";
import { api } from "./client";

/** The Hub's results, kept by what the address says, so that going back restores them (R10). */
export const useHubPrograms = (q: string, sort: HubSort) =>
  useInfiniteQuery({
    queryKey: ["hub", q, sort],
    queryFn: ({ pageParam }) => {
      const query = new URLSearchParams({ q, sort, offset: String(pageParam) });
      return api<HubProgramList>("GET", `/hub/programs?${query}`);
    },
    initialPageParam: 0,
    getNextPageParam: (last, pages) => (pages.length * HUB_PAGE < last.matching ? pages.length * HUB_PAGE : undefined),
    placeholderData: keepPreviousData,
  });
