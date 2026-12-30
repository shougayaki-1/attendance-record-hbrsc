import { createClient } from "@/utils/supabase/server";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { redirect } from "next/navigation";
import { SettingsClient } from "./settings-client";
import { Database } from "@/types/supabase";

import { env } from "@/env";

export default async function SettingsPage() {
    const supabase = await createClient();
    const { data: { user }, error } = await supabase.auth.getUser();

    if (error || !user) {
        redirect("/login");
    }

    const supabaseAdmin = createSupabaseClient<Database>(
        env.NEXT_PUBLIC_SUPABASE_URL,
        env.SUPABASE_SERVICE_ROLE_KEY,
        { auth: { persistSession: false } }
    );

    // 1. プロフィール取得
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { data: profile } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .single();

    // 2. 家族情報取得
    const { data: familyUser } = await supabase
        .from("family_users")
        .select("family_id, families(id, name, owner_id, additional_emails)") // ★追加
        .eq("user_id", user.id)
        .single();

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let familyData: any = null;

    if (familyUser && familyUser.families) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const family = familyUser.families as any;
        
        // 2-a. 家族メンバー（保護者）取得
        const { data: familyUsers } = await supabaseAdmin
            .from("family_users")
            .select("user_id")
            .eq("family_id", family.id);
        
        const userIds = familyUsers?.map(u => u.user_id) || [];
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        let members: any[] = [];
        
        if (userIds.length > 0) {
            const { data: profiles } = await supabaseAdmin
                .from("profiles")
                .select("id, name, email, avatar_url")
                .in("id", userIds);
            members = profiles || [];
        }

        // 2-b. 子供（連携済みメンバー）取得
        const { data: children } = await supabaseAdmin
            .from("members")
            .select("id, name, teams(name), avatar_url")
            .eq("family_id", family.id);

        familyData = {
            id: family.id,
            name: family.name,
            ownerId: family.owner_id,
            additionalEmails: family.additional_emails || [], // ★追加
            members: members,
            children: children || []
        };
    }

    // 3. ログインプロバイダ情報の整理
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const providers = user.app_metadata.providers || [];
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const identityProviders = (user.identities || []).map((i: any) => i.provider);
    const linkedProviders = Array.from(new Set([...providers, ...identityProviders]));

    return (
        <div className="max-w-4xl mx-auto p-4 md:p-8 space-y-6 pb-24">
            <h1 className="text-2xl font-bold text-slate-800 mb-6">自分・家族</h1>
            
            <SettingsClient
                user={user}
                profile={profile}
                familyData={familyData}
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                linkedProviders={linkedProviders as any}
            />
        </div>
    );
}