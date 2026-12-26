import type {
  ChangePasswordData,
  Profile,
  ProfileData,
  Security,
  SessionUser,
  TwoFactorProof,
  TwoFactorSetup,
  TwoFactorType,
} from "@pwr-bldr/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { signOut } from "./auth";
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

export function useSecurity() {
  return useQuery({ queryKey: ["security"], queryFn: () => api<Security>("GET", "/account/security") });
}

/** A change on the Security screen, which is read again afterwards. */
function useSecurityChange<Input>(send: (input: Input) => Promise<void>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: send,
    onSuccess: () => client.invalidateQueries({ queryKey: ["security"] }),
  });
}

export const useChangePassword = () =>
  useSecurityChange((input: ChangePasswordData) => api<void>("PUT", "/account/password", input));

export const useUnlinkGoogle = () =>
  useSecurityChange((currentPassword: string) => api<void>("DELETE", "/account/google", { currentPassword }));

/** Sends a code to the new address or number. Nothing on the screen changes yet. */
export const useSendContactCode = (kind: "email" | "phone") =>
  useMutation({
    mutationFn: ({ value, currentPassword }: { value: string; currentPassword?: string }) =>
      api<{ resendAt: string }>("POST", `/account/${kind}`, { [kind]: value, currentPassword }),
  });

export function useVerifyContact(kind: "email" | "phone") {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ value, code }: { value: string; code: string }) =>
      api<void>("POST", `/account/${kind}/verify`, { [kind]: value, code }),
    onSuccess: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: ["security"] }),
        client.invalidateQueries({ queryKey: ["me"] }),
      ]),
  });
}

/** Answers with Google's address, where the whole page then goes. */
export const useLinkGoogle = () =>
  useMutation({
    mutationFn: (currentPassword: string) => api<{ url: string }>("POST", "/account/google", { currentPassword }),
    onSuccess: ({ url }) => window.location.assign(url),
  });

export const useStartTwoFactor = () =>
  useMutation({
    mutationFn: (input: { type: TwoFactorType; currentPassword?: string }) =>
      api<TwoFactorSetup>("POST", "/account/two-factor", input),
  });

/** Reads nothing again by itself: recovery codes may have to be shown first. */
export const useVerifyTwoFactor = () =>
  useMutation({
    mutationFn: ({ methodId, ...proof }: TwoFactorProof & { methodId: string }) =>
      api<{ recoveryCodes?: string[] }>("POST", `/account/two-factor/${methodId}/verify`, proof),
  });

export const useRemoveTwoFactor = () =>
  useSecurityChange(({ methodId, currentPassword }: { methodId: string; currentPassword?: string }) =>
    api<void>("DELETE", `/account/two-factor/${methodId}`, { currentPassword }),
  );

export const useNewRecoveryCodes = () =>
  useMutation({
    mutationFn: (currentPassword?: string) =>
      api<{ recoveryCodes: string[] }>("POST", "/account/recovery-codes", { currentPassword }),
  });

export const useCancelRemoval = () =>
  useSecurityChange((_: void) => api<void>("DELETE", "/account/two-factor-removal"));

export function useDeleteAccount() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (currentPassword?: string) => api<void>("DELETE", "/account", { currentPassword }),
    onSuccess: () => signOut(client),
  });
}
