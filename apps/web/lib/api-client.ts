const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8080"

// A 401 from these means wrong credentials or no session, not an expired access token.
const NO_REFRESH = ["/api/v1/auth/login", "/api/v1/auth/register", "/api/v1/auth/refresh"]

// Refreshing rotates the refresh token, so concurrent 401s must share one refresh: a
// second refresh would present the token the first one just replaced and fail.
let refreshing: Promise<boolean> | null = null

export const ErrorCode = {
    GuestLimitReached: "guest_limit_reached",
} as const

export class ApiError extends Error {
    constructor(
        message: string,
        public status: number,
        public code?: string,
    ) {
        super(message)
        this.name = "ApiError"
    }
}

const refreshSession = () =>
    (refreshing ??= fetch(`${API_URL}/api/v1/auth/refresh`, { method: "POST", credentials: "include" })
        .then((r) => r.ok)
        .catch(() => false)
        .finally(() => {
            refreshing = null
        }))

export async function apiRequest<T>(
    path: string,
    options: RequestInit = {},
    retried = false,
): Promise<T> {
    const response = await fetch(`${API_URL}${path}`, {
        credentials: "include",
        ...options,
        headers: {
            "Content-Type": "application/json",
            ...options.headers
        }
    })

    if (response.status === 401 && !retried && !NO_REFRESH.includes(path)) {
        // Retry once even if this refresh failed: another tab may have rotated the token
        // and already stored a new access cookie, and a dead session is served as a guest.
        await refreshSession()
        return apiRequest<T>(path, options, true)
    }

    if (!response.ok) {
        const body = await response.json().catch(() => null);

        if (response.status === 429) {
            const wait = response.headers.get("Retry-After");
            throw new Error(wait ? `Too many requests. Try again in ${wait}s.` : "Too many requests. Try again later.");
        }

        throw new ApiError(
            body?.error?.message ?? `API request failed: ${response.status}`,
            response.status,
            body?.error?.code,
        );
    }

    if (response.status === 204) {
        return undefined as T;
    }

    const body = await response.json();
    return body.success?.data as T;
}
