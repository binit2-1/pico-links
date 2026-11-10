import { apiRequest } from "@/lib/api-client";
import type { LinkStats, OverviewStats, Stats, StatsRange } from "@/types/stats";

export const statService = {
    stats: () =>
        apiRequest<Stats>("/api/v1/stats", { method: "GET" }),

    linkStats: (code: string, range: StatsRange, offset: number, tz: string) =>
        apiRequest<LinkStats>(
            `/api/v1/links/${encodeURIComponent(code)}/stats?${new URLSearchParams({ range, offset: String(offset), tz })}`,
            { method: "GET" },
        ),

    overview: (range: StatsRange, offset: number, tz: string) =>
        apiRequest<OverviewStats>(
            `/api/v1/stats/overview?${new URLSearchParams({ range, offset: String(offset), tz })}`,
            { method: "GET" },
        ),
}
