import { apiRequest } from "@/lib/api-client";
import { saveAuthHint } from "@/lib/auth-hint";
import type { AuthResponse, LoginInput, RegisterInput } from "@/types/auth";
import { UserMe } from "@/types/user";

export const authService = {
  login: async (input: LoginInput) => {
    const res = await apiRequest<AuthResponse>("/api/v1/auth/login", { method: "POST", body: JSON.stringify(input) });
    saveAuthHint(true);
    return res;
  },
  register: (input: RegisterInput) =>
    apiRequest<AuthResponse>("/api/v1/auth/register", { method: "POST", body: JSON.stringify(input) }),
  // Keeps the auth hint in step with the real session, so the next page load guesses right.
  me: async () => {
    try {
      const user = await apiRequest<UserMe>("/api/v1/auth/me", { method: "GET", cache: "no-store" });
      saveAuthHint(true);
      return user;
    } catch (error) {
      saveAuthHint(false);
      throw error;
    }
  },
  // The session is treated as gone even if the request fails (see dashboard-shell).
  logout: () => apiRequest<void>("/api/v1/auth/logout", { method: "POST" }).finally(() => saveAuthHint(false)),
};
