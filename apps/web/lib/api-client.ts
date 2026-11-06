import { UserMe } from "@/types/user";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8080"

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

    
    if (response.status === 401 && !path.includes("/auth/refresh" ) && !retried ) {
        const r = await fetch(`${API_URL}/api/v1/auth/refresh`, { 
            method: "POST", 
            credentials: "include" 
        })

        if (r.ok) {
            return apiRequest<T>(
                path,
                options,
                true
            )
        }
    }

    if (!response.ok) {
        const body = await response.json().catch(() => null);

        if (response.status === 429) {
            const wait = response.headers.get("Retry-After");
            throw new Error(wait ? `Too many requests. Try again in ${wait}s.` : "Too many requests. Try again later.");
        }

        throw new Error(body?.error?.message ?? `API request failed: ${response.status}`);
    }

    if (response.status === 204) {
        return undefined as T;
    }

    const body = await response.json();
    return body.success?.data as T;
}