"use server";

import { createClient } from "@supabase/supabase-js";
import { createClient as createServerClient } from "@/utils/supabase/server";
import { Database } from "@/types/supabase";
import { revalidatePath } from "next/cache";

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

export type TeamSummary = {
    id: string;
    name: string;
    owner_name: string;
    member_count: number;
    billing_plan: string;
    is_gas_enabled: boolean;
    created_at: string;
};

// 全チームデータの取得
export async function getAllTeamsForAdmin(): Promise<TeamSummary[]> {
    if (!(await isSuperAdmin())) throw new Error("Forbidden");

    const supabaseAdmin = createAdminClient();

    // 1. チームとメンバー数を取得
    // ※ profilesとの結合(join)はリレーションエラーになるため削除し、別途取得する方式に変更
    const { data: teams, error } = await supabaseAdmin
        .from("teams")
        .select(`
            id, name, billing_plan, is_gas_enabled, created_at, owner_id,
            members(count)
        `)
        .order("created_at", { ascending: false });

    if (error) throw new Error(error.message);

    // 2. オーナーIDのリストを作成
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const ownerIds = Array.from(new Set(teams.map((t: any) => t.owner_id).filter(Boolean))) as string[];

    // 3. プロフィール情報を別途取得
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

    // 4. データ結合して整形
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return teams.map((t: any) => ({
        id: t.id,
        name: t.name,
        // マップから名前を取得、なければUnknown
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

    // 型エラー回避のために as any を使用
    // (types/supabase.ts の Update 型で name が必須になっている場合の対策)
    const { error } = await supabaseAdmin
        .from("teams")
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        .update(updates as any)
        .eq("id", teamId);

    if (error) throw new Error(error.message);

    revalidatePath("/super-admin");
    return { success: true };
}