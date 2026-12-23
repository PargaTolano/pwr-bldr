import type { TraineesResponse } from "@pwr-bldr/shared";
import { useQuery } from "@tanstack/react-query";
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
