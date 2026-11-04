import { apiRequest } from "@/lib/api-client";
import { Stats } from "@/types/stats";

export const statService = {
    stats: () =>
        apiRequest<Stats>("/api/v1/stats", {method: "GET"})
}
