import type {
  AuthConfig,
  LoginInput,
  Recovery,
  RecoveryCodeInput,
  RecoveryInput,
  RegisterInput,
  SecondStep,
  SecondStepChallenge,
  SecondStepProof,
  SessionUser,
} from "@pwr-bldr/shared";
import { type QueryClient, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, ApiError } from "./client";

type UserResponse = { user: SessionUser };
/** A login answers with the user, or with the second step still to do. */
export type LoginResponse = UserResponse | { secondStep: SecondStep };
export interface PendingRegistration {
  email: string;
  resendAt: string;
}

const removeUserData = (client: QueryClient) =>
  client.removeQueries({ predicate: (query) => query.queryKey[0] !== "me" });

/** Cached data belongs to one account: drop it when a different one signs in (FR-018). */
function signIn(client: QueryClient, user: SessionUser) {
  const previous = client.getQueryData<SessionUser | null>(["me"]);
  if (previous && previous.id !== user.id) removeUserData(client);
  client.setQueryData(["me"], user);
}

export function useMe() {
  return useQuery({
    queryKey: ["me"],
    queryFn: async () => {
      try {
        return (await api<UserResponse>("GET", "/auth/me")).user;
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) return null;
        throw error;
      }
    },
    staleTime: Infinity,
  });
}

/** Which optional services this server has. */
export function useAuthConfig() {
  return useQuery({
    queryKey: ["auth-config"],
    queryFn: () => api<AuthConfig>("GET", "/auth/config"),
    staleTime: Infinity,
  });
}

/** After a sign-in that happened elsewhere, in a popup: reads who it was. */
export function useSignedInAgain() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => api<UserResponse>("GET", "/auth/me"),
    onSuccess: ({ user }) => signIn(client, user),
  });
}

export function useLogin() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: LoginInput) => api<LoginResponse>("POST", "/auth/login", input),
    onSuccess: (response) => {
      if ("user" in response) signIn(client, response.user);
    },
  });
}

export function useRegister() {
  return useMutation({
    mutationFn: (input: RegisterInput) => api<PendingRegistration>("POST", "/auth/register", input),
  });
}

export function useResendConfirmation() {
  return useMutation({
    mutationFn: (email: string) => api<void>("POST", "/auth/register/resend", { email }),
  });
}

/** A query, not a mutation: the link works once, and a remount must not send it again. */
export function useConfirmEmail(token: string | null) {
  const client = useQueryClient();
  return useQuery({
    queryKey: ["confirm-email", token],
    queryFn: async () => {
      const { user } = await api<UserResponse>("POST", "/auth/confirm", { token });
      signIn(client, user);
      return user;
    },
    enabled: !!token,
    staleTime: Infinity,
    gcTime: Infinity,
    retry: false,
  });
}

export function useRequestRecovery() {
  return useMutation({
    mutationFn: (input: RecoveryInput) => api<{ resendAt: string }>("POST", "/auth/recovery", input),
  });
}

/** Opens the emailed link; without a token (after a reload) reads the recovery already open. */
export function useRecovery(token: string | null) {
  return useQuery({
    queryKey: ["recovery", token],
    queryFn: () =>
      token ? api<Recovery>("POST", "/auth/recovery/open", { token }) : api<Recovery>("GET", "/auth/recovery"),
    staleTime: Infinity,
    gcTime: 0,
    retry: false,
  });
}

export function useRecoverPassword() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (password: string) => api<UserResponse>("POST", "/auth/recovery/password", { password }),
    onSuccess: ({ user }) => signIn(client, user),
  });
}

export function useRecoverByCode() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: RecoveryCodeInput) => api<UserResponse>("POST", "/auth/recovery/sms", input),
    onSuccess: ({ user }) => signIn(client, user),
  });
}

/** The session ended here: nothing of the account stays in memory, and the app goes to login. */
export function signOut(client: QueryClient) {
  removeUserData(client);
  client.setQueryData(["me"], null);
}

export function useLogout() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => api<void>("POST", "/auth/logout"),
    onSuccess: () => signOut(client),
  });
}

/** What is left to do for a session that has the password only. */
export function useSecondStep(enabled = true) {
  return useQuery({
    queryKey: ["second-step"],
    queryFn: () => api<SecondStep>("GET", "/auth/second-step"),
    enabled,
    gcTime: 0,
    retry: false,
  });
}

export const useSecondStepChallenge = () =>
  useMutation({
    mutationFn: (methodId: string) => api<SecondStepChallenge>("POST", "/auth/second-step/challenge", { methodId }),
  });

/** Signs nobody in by itself: after a recovery there is still a password to set. */
export const useVerifySecondStep = () =>
  useMutation({
    mutationFn: (proof: SecondStepProof) => api<UserResponse>("POST", "/auth/second-step/verify", proof),
  });

export const useRequestRemoval = () =>
  useMutation({ mutationFn: () => api<void>("POST", "/auth/second-step/removal") });

/** The link of an email. A query, not a mutation: the link works once. */
export function useRemovalLink(kind: "confirm" | "cancel", token: string | null) {
  return useQuery({
    queryKey: ["two-factor-removal", kind, token],
    queryFn: async () =>
      (await api<{ removeAt: string } | undefined>("POST", `/auth/two-factor-removal/${kind}`, { token })) ?? null,
    staleTime: Infinity,
    gcTime: Infinity,
    retry: false,
  });
}
