"use server";

import { createClient } from "@/utils/supabase/server";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { announcementSchema } from "@/lib/schemas";
import { sendNotificationToTeam } from "@/lib/push-notification";
import { requireManagerRole } from "@/lib/auth-check";
import { Database } from "@/types/supabase";
import { getTargetEmails, isGasEmailEnabled } from "@/lib/mail-utils";
import { sendNotificationMail } from "@/actions/gas-actions";

export type ActionResponse = {
    success?: boolean;
    error?: string;
    fieldErrors?: Record<string, string[]>;
    id?: string;
};

function createAdminClient() {
    return createSupabaseClient<Database>(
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

export async function createAnnouncement(formData: FormData): Promise<ActionResponse> {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { error: "Unauthorized" };

    // formDataの取得時にターゲット情報を明示的に取得
    const rawData = {
        teamId: formData.get("teamId"),
        title: formData.get("title"),
        content: formData.get("content"),
        importance: formData.get("importance"),
        scheduledAt: formData.get("scheduledAt"),
        // 数値変換と配列取得
        targetGradYears: formData.getAll("targetGradYears").map(v => parseInt(v as string)),
        targetGroupIds: formData.getAll("targetGroupIds") as string[]
    };

    const validatedFields = announcementSchema.safeParse(rawData);

    if (!validatedFields.success) {
        return {
            error: "入力内容に誤りがあります。",
            fieldErrors: validatedFields.error.flatten().fieldErrors as Record<string, string[]>
        };
    }

    const data = validatedFields.data;

    if (!(await requireManagerRole(supabase, data.teamId, user.id))) return { error: "権限がありません" };

    const supabaseAdmin = createAdminClient();

    // DBへの保存
    const { data: inserted, error } = await supabaseAdmin.from("announcements").insert({
        team_id: data.teamId,
        title: data.title,
        content: data.content,
        importance: data.importance,
        scheduled_at: data.scheduledAt || null,
        created_by: user.id,
        // バリデーション済みのデータからターゲット情報を保存
        target_grad_years: data.targetGradYears && data.targetGradYears.length > 0 ? data.targetGradYears : null,
        target_group_ids: data.targetGroupIds && data.targetGroupIds.length > 0 ? data.targetGroupIds : null
    }).select().single();

    if (error) {
        console.error("Announcement Create Error:", error);
        return { error: "お知らせの作成に失敗しました" };
    }

    try {
        if (!data.scheduledAt || new Date(data.scheduledAt) <= new Date()) {
            // チーム情報を取得（略称を含む）
            const { data: team } = await supabase.from("teams").select("name, abbreviation").eq("id", data.teamId).single();
            const teamName = team?.name || "チーム";
            
            // 略称があればそちらを優先表示するプレフィックスを作成
            const subjectPrefix = team?.abbreviation ? `【${team.abbreviation}】` : `【${teamName}】`;
            const senderNameStr = team?.abbreviation ? `[${team.abbreviation}] 出欠アプリ` : `[${teamName}] 出欠アプリ`;

            // 1. Push Notification
            await sendNotificationToTeam(data.teamId, {
                title: `${subjectPrefix} お知らせ`,
                body: data.title,
                url: `/information/${inserted.id}`,
                // 保存されたターゲット情報を使用
                targetGradYears: inserted.target_grad_years,
                targetGroupIds: inserted.target_group_ids,
            });

            // 2. Email Notification (GAS)
            if (await isGasEmailEnabled(data.teamId)) {
                try {
                    const emails = await getTargetEmails(data.teamId, {
                        targetGradYears: inserted.target_grad_years,
                        targetGroupIds: inserted.target_group_ids
                    });

                    if (emails.length > 0) {
                        const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || 'https://attendance-app.com';
                        const mailBody =
                            `${teamName} から新しいお知らせです。

■ ${data.title}

${data.content}

--------------------------------
詳細はこちら:
${baseUrl}/information/${inserted.id}`;

                        // Send asynchronously
                        sendNotificationMail(
                            emails, 
                            `${subjectPrefix} ${data.title}`, 
                            mailBody,
                            { senderName: senderNameStr }
                        ).catch(e => console.error("Mail Send Error:", e));
                    }
                } catch (e) {
                    console.error("Failed to process email notifications:", e);
                }
            }
        }
    } catch (e) {
        console.error("Notification Error:", e);
    }

    revalidatePath("/information");
    revalidatePath("/");
    revalidatePath(`/teams/${data.teamId}/dashboard`);
    return { success: true, id: inserted.id };
}

export async function updateAnnouncement(formData: FormData): Promise<ActionResponse> {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { error: "Unauthorized" };

    const id = formData.get("id") as string;
    const { data: current } = await supabase.from("announcements").select("team_id, title").eq("id", id).single();
    if (!current) return { error: "お知らせが見つかりません" };

    if (!(await requireManagerRole(supabase, current.team_id, user.id))) return { error: "権限がありません" };

    const title = formData.get("title") as string;
    const content = formData.get("content") as string;
    const importance = formData.get("importance") as string;
    const scheduledAt = formData.get("scheduledAt") as string;

    if (!title || !content) {
        return { error: "タイトルと本文は必須です" };
    }

    const supabaseAdmin = createAdminClient();
    const { error } = await supabaseAdmin.from("announcements").update({
        title, content, importance, scheduled_at: scheduledAt || null
    }).eq("id", id);

    if (error) {
        console.error("Announcement Update Error:", error);
        return { error: "更新に失敗しました" };
    }

    if (current.title !== title) {
        await supabaseAdmin.from("announcement_reads").delete().eq("announcement_id", id);

        if (!scheduledAt || new Date(scheduledAt) <= new Date()) {
            const { data: team } = await supabase.from("teams").select("name, abbreviation").eq("id", current.team_id).single();
            const teamName = team?.name || "チーム";
            const subjectPrefix = team?.abbreviation ? `【${team.abbreviation}】` : `【${teamName}】`;

            await sendNotificationToTeam(current.team_id, {
                title: `${subjectPrefix} お知らせ(訂正)`,
                body: title,
                url: `/information/${id}`
            });
        }
    }

    revalidatePath(`/information/${id}`);
    revalidatePath("/information");
    revalidatePath("/");
    return { success: true };
}

export async function markAsRead(announcementId: string) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const { data: announcement } = await supabase.from("announcements").select("team_id").eq("id", announcementId).single();
    if (!announcement) return;

    let allowed = false;
    const { data: team } = await supabase.from("teams").select("owner_id").eq("id", announcement.team_id).single();
    if (team?.owner_id === user.id) allowed = true;
    else {
        const { data: admin } = await supabase.from("team_admins").select("id").eq("team_id", announcement.team_id).eq("user_id", user.id).single();
        if (admin) allowed = true;
        else {
            const { data: familyUser } = await supabase.from("family_users").select("family_id").eq("user_id", user.id).single();
            if (familyUser) {
                const { count } = await supabase.from("members").select("*", { count: 'exact', head: true }).eq("team_id", announcement.team_id).eq("family_id", familyUser.family_id);
                if (count && count > 0) allowed = true;
            }
        }
    }

    if (!allowed) return;

    const supabaseAdmin = createAdminClient();
    await supabaseAdmin.from("announcement_reads").upsert({ announcement_id: announcementId, user_id: user.id }, { onConflict: 'announcement_id, user_id', ignoreDuplicates: true });

    revalidatePath(`/information/${announcementId}`);
    revalidatePath("/", "layout");
    revalidatePath("/information");
}

export async function deleteAnnouncement(id: string) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { error: "Unauthorized" };

    const { data: current } = await supabase.from("announcements").select("team_id").eq("id", id).single();
    if (!current) return { error: "お知らせが見つかりません" };

    if (!(await requireManagerRole(supabase, current.team_id, user.id))) return { error: "権限がありません" };

    const supabaseAdmin = createAdminClient();
    await supabaseAdmin.from("announcement_reads").delete().eq("announcement_id", id);
    const { error } = await supabaseAdmin.from("announcements").delete().eq("id", id);

    if (error) {
        console.error("Delete Error:", error);
        return { error: "削除に失敗しました" };
    }
    revalidatePath("/information");
    revalidatePath("/");
    return { success: true };
}