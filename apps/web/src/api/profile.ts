import type { CoachReview, PublicProfile, ReviewInput } from "@pwr-bldr/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, ApiError } from "./client";

/** The handle as the API takes it: without "@", and safe in a path. */
const inPath = (handle: string) => encodeURIComponent(handle.replace(/^@/, ""));
const keyOf = (handle: string) => ["profiles", handle.replace(/^@/, "").toLowerCase()];

/** A public profile, by handle. Null when there is none. */
export const usePublicProfile = (handle: string) =>
  useQuery({
    queryKey: keyOf(handle),
    queryFn: async () => {
      try {
        return await api<PublicProfile>("GET", `/profiles/${inPath(handle)}`);
      } catch (error) {
        if (error instanceof ApiError && error.status === 404) return null;
        throw error;
      }
    },
  });

/** The reviews that did not come with the profile. */
export const useRemainingReviews = (handle: string, enabled: boolean) =>
  useQuery({
    queryKey: [...keyOf(handle), "reviews"],
    queryFn: async () => (await api<{ reviews: CoachReview[] }>("GET", `/coaching/reviews/${inPath(handle)}`)).reviews,
    enabled,
  });

/** A change of what this profile shows, which is read again afterwards, also when it was refused. */
function useProfileChange<Input>(handle: string, send: (input: Input) => Promise<unknown>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: send,
    onSettled: () => client.invalidateQueries({ queryKey: keyOf(handle) }),
  });
}

export const useSaveReview = (handle: string) =>
  useProfileChange(handle, (input: ReviewInput) => api("PUT", `/coaching/reviews/${inPath(handle)}`, input));

export const useDeleteReview = (handle: string) =>
  useProfileChange<void>(handle, () => api("DELETE", `/coaching/reviews/${inPath(handle)}`));

export const useRequestCoaching = (handle: string) =>
  useProfileChange<void>(handle, () => api("POST", "/coaching/requests", { handle: handle.replace(/^@/, "") }));

export const useCancelRequest = (handle: string) =>
  useProfileChange(handle, (id: string) => api("DELETE", `/coaching/requests/${id}`));
