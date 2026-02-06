"use server";

import { createClient } from "@/utils/supabase/server";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { Database } from "@/types/supabase";
import { env } from "@/env";

// Admin Client (RLS回避のため、子供のデータを親が見たときに更新するため)
function createAdminClient() {
    return createSupabaseClient<Database>(
        env.NEXT_PUBLIC_SUPABASE_URL,
        env.SUPABASE_SERVICE_ROLE_KEY,
        { auth: { persistSession: false } }
    );
}

export async function markEventAsRead(eventId: string) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const supabaseAdmin = createAdminClient();

    // 1. このユーザーに関連する「家族ID」を取得
    const { data: familyUser } = await supabaseAdmin
        .from("family_users")
        .select("family_id")
        .eq("user_id", user.id)
        .maybeSingle();

    if (!familyUser) return;

    // 2. その家族に所属し、かつこのイベントのチームに所属するメンバーIDを取得
    // (まずはイベントのチームIDを知る必要がある)
    const { data: event } = await supabaseAdmin
        .from("events")
        .select("team_id")
        .eq("id", eventId)
        .single();

    if (!event) return;

    const { data: members } = await supabaseAdmin
        .from("members")
        .select("id")
        .eq("family_id", familyUser.family_id)
        .eq("team_id", event.team_id);

    if (!members || members.length === 0) return;

    // 3. 対象メンバー全員分の既読レコードを作成 (upsert)
    const upsertData = members.map(m => ({
        event_id: eventId,
        member_id: m.id,
        read_at: new Date().toISOString()
    }));

    await supabaseAdmin
        .from("event_reads")
        .upsert(upsertData, { onConflict: 'event_id, member_id', ignoreDuplicates: true });
}