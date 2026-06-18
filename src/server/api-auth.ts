import "server-only";

import { User } from "@supabase/supabase-js";
import { ApiError } from "@/server/api-errors";
import { createAdminClient } from "@/server/admin-client";

export async function requireBearerUser(request: Request): Promise<User> {
    const authHeader = request.headers.get("Authorization") ?? "";
    const token = authHeader.replace(/^Bearer\s+/i, "");
    if (!token) throw new ApiError("ログインしてください", 401);

    const { data: { user }, error } = await createAdminClient().auth.getUser(token);
    if (error || !user) throw new ApiError("ログインしてください", 401);
    return user;
}
