import { apiRequest } from "@/lib/api-client";
import type { AuthResponse, LoginInput, RegisterInput } from "@/types/auth";
import { UserMe } from "@/types/user";

export const authService = {
  login: (input: LoginInput) =>
    apiRequest<AuthResponse>("/api/v1/auth/login", { method: "POST", body: JSON.stringify(input) }),
  register: (input: RegisterInput) =>
    apiRequest<AuthResponse>("/api/v1/auth/register", { method: "POST", body: JSON.stringify(input) }),
  me: () => 
    apiRequest<UserMe>("/api/v1/auth/me", {method: "GET", cache: "no-store"}),
  logout: () =>
    apiRequest<void>("/api/v1/auth/logout", { method: "POST" }),
};
