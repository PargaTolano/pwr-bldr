import type { Profile, ProfileData, SessionUser } from "@pwr-bldr/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./client";

type ProfileResponse = { profile: Profile };

export function useProfile() {
  return useQuery({
    queryKey: ["profile"],
    queryFn: async () => (await api<ProfileResponse>("GET", "/account/profile")).profile,
  });
}

export function useUpdateProfile() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({ data, picture }: { data: ProfileData; picture: File | null }) => {
      const form = new FormData();
      form.set("data", JSON.stringify(data));
      if (picture) form.set("picture", picture);
      return (await api<ProfileResponse>("PUT", "/account/profile", form)).profile;
    },
    onSuccess: (profile) => {
      client.setQueryData(["profile"], profile);
      const { handle, displayName, pictureUrl } = profile;
      client.setQueryData<SessionUser | null>(["me"], (me) => me && { ...me, handle, displayName, pictureUrl });
    },
  });
}
