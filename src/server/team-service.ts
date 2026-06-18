import "server-only";

import { z } from "zod";
import { createTeamSchema } from "@/lib/schemas";
import { createAdminClient } from "@/server/admin-client";
import { ApiError } from "@/server/api-errors";

export type CreateTeamInput = z.infer<typeof createTeamSchema>;

export async function createTeamForUser(userId: string, input: unknown): Promise<string> {
    const parsed = createTeamSchema.safeParse(input);
    if (!parsed.success) {
        throw new ApiError(
            "入力内容に誤りがあります",
            422,
            parsed.error.flatten().fieldErrors as Record<string, string[]>
        );
    }

    const admin = createAdminClient();
    const { data, error } = await admin.rpc("create_team_with_defaults", {
        p_owner_id: userId,
        p_name: parsed.data.name,
        p_category: parsed.data.category,
    });
    if (error || !data) {
        console.error("create_team_with_defaults failed", error);
        throw new ApiError("チーム作成に失敗しました", 500);
    }
    return data;
}
