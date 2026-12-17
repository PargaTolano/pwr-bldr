import type { LoginInput, RegisterInput, SessionUser } from "@pwr-bldr/shared";
import { type QueryClient, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, ApiError } from "./client";

type UserResponse = { user: SessionUser };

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

export function useLogin() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: LoginInput) => api<UserResponse>("POST", "/auth/login", input),
    onSuccess: ({ user }) => signIn(client, user),
  });
}

export function useRegister() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: RegisterInput) => api<UserResponse>("POST", "/auth/register", input),
    onSuccess: ({ user }) => signIn(client, user),
  });
}

export function useLogout() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => api<void>("POST", "/auth/logout"),
    onSuccess: () => {
      removeUserData(client);
      client.setQueryData(["me"], null);
    },
  });
}
