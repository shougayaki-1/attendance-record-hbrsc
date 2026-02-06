"use server";

import { createClient } from "@supabase/supabase-js";
import { createClient as createServerClient } from "@/utils/supabase/server";
import { Database } from "@/types/supabase";
import { revalidatePath } from "next/cache";
import { env } from "@/env";
// ★修正: TeamSummary と AuditLog をインポート
import { TeamSummary, AuditLog } from "@/types/app";

// Admin Client (RLS回避用)
function createAdminClient() {
    return createClient<Database>(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.SUPABASE_SERVICE_ROLE_KEY!,
        {
            auth: {
                autoRefreshToken: false,
                persistSession: false
            }
        }
    );
}

// 特権管理者かどうかチェック
export async function isSuperAdmin(): Promise<boolean> {
    const supabase = await createServerClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return false;

    const { count } = await supabase
        .from("super_admins")
        .select("*", { count: 'exact', head: true })
        .eq("user_id", user.id);

    return (count || 0) > 0;
}

// ★削除: ここにあった type TeamSummary の定義を削除してください
// export type TeamSummary = { ... };

// 全チームデータの取得
export async function getAllTeamsForAdmin(): Promise<TeamSummary[]> {
    if (!(await isSuperAdmin())) throw new Error("Forbidden");

    const supabaseAdmin = createAdminClient();

    const { data: teams, error } = await supabaseAdmin
        .from("teams")
        .select(`
            id, name, billing_plan, is_gas_enabled, created_at, owner_id,
            members(count)
        `)
        .order("created_at", { ascending: false });

    if (error) throw new Error(error.message);

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const ownerIds = Array.from(new Set(teams.map((t: any) => t.owner_id).filter(Boolean))) as string[];

    const profileMap = new Map<string, string>();
    if (ownerIds.length > 0) {
        const { data: profiles } = await supabaseAdmin
            .from("profiles")
            .select("id, name")
            .in("id", ownerIds);

        profiles?.forEach(p => {
            if (p.name) profileMap.set(p.id, p.name);
        });
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return teams.map((t: any) => ({
        id: t.id,
        name: t.name,
        owner_name: profileMap.get(t.owner_id) || "Unknown",
        member_count: t.members?.[0]?.count || 0,
        billing_plan: t.billing_plan || "free",
        is_gas_enabled: t.is_gas_enabled || false,
        created_at: t.created_at || "",
    }));
}

// 設定の更新
export async function updateTeamStatus(teamId: string, updates: { billing_plan?: string; is_gas_enabled?: boolean }) {
    if (!(await isSuperAdmin())) throw new Error("Forbidden");

    const supabaseAdmin = createAdminClient();

    const { error } = await supabaseAdmin
        .from("teams")
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        .update(updates as any)
        .eq("id", teamId);

    if (error) throw new Error(error.message);

    revalidatePath("/super-admin");
    return { success: true };
}

// 監査ログ取得アクション
export async function getAuditLogs(params?: { userId?: string; action?: string; limit?: number }): Promise<AuditLog[]> {
    if (!(await isSuperAdmin())) throw new Error("Forbidden");

    const workerUrl = env.CLOUDFLARE_LOGGER_URL;
    const authKey = env.CLOUDFLARE_LOGGER_KEY;

    if (!workerUrl || !authKey) {
        console.warn("Cloudflare Logger settings are missing.");
        return [];
    }

    try {
        const url = new URL(workerUrl);
        if (params?.userId) url.searchParams.set("userId", params.userId);
        if (params?.action) url.searchParams.set("action", params.action);
        if (params?.limit) url.searchParams.set("limit", params.limit.toString());

        const res = await fetch(url.toString(), {
            method: "GET",
            headers: {
                "X-Auth-Key": authKey,
                "Content-Type": "application/json",
            },
            cache: "no-store",
        });

        if (!res.ok) {
            throw new Error(`Logger API Error: ${res.statusText}`);
        }

        const logs = await res.json() as AuditLog[];
        return logs;
    } catch (e) {
        console.error("Failed to fetch audit logs:", e);
        return [];
    }
}