import { apiRequest } from "@/lib/api-client";
import { Stats } from "@/types/stats";

export const statService = {
    stats: (id: string) =>
        apiRequest<Stats>(`/api/v1/stats/${id}`, {method: "GET"})
}