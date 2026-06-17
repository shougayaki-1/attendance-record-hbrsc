"use server";

import { createClient } from "@supabase/supabase-js";
import { Database } from "@/types/supabase";
import { env } from "@/env";
import crypto from "crypto";
import jwt from "jsonwebtoken";
import { cookies, headers } from "next/headers";
import { revalidatePath } from "next/cache";

function createAdminClient() {
    return createClient<Database>(
        env.NEXT_PUBLIC_SUPABASE_URL,
        env.SUPABASE_SERVICE_ROLE_KEY,
        { auth: { persistSession: false } }
    );
}

const COOKIE_NAME = "attendance_session";
const JWT_EXPIRES_IN = "7d"; 
const COOKIE_MAX_AGE = 60 * 60 * 24 * 7; 

export async function verifyTokenAndSetCookie(rawToken: string) {
    const supabase = createAdminClient();
    const tokenHash = crypto.createHmac('sha256', env.TOKEN_SECRET).update(rawToken).digest('hex');

    const { data, error } = await supabase
        .from("attendance_tokens")
        .select("member_id, event_id, team_id")
        .eq("token_hash", tokenHash)
        .gt("expires_at", new Date().toISOString())
        .single();

    if (error || !data) {
        return { success: false, error: "リンクが無効か、有効期限切れです。" };
    }

    const payload = { memberId: data.member_id, eventId: data.event_id, teamId: data.team_id };
    const sessionToken = jwt.sign(payload, env.SESSION_SECRET, { expiresIn: JWT_EXPIRES_IN });

    const cookieStore = await cookies();
    cookieStore.set(COOKIE_NAME, sessionToken, {
        httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict", path: "/public/events", maxAge: COOKIE_MAX_AGE,
    });

    return { success: true };
}

// データベースからの戻り値の型を定義
type MemberWithGroups = {
    id: string;
    name: string;
    avatar_url: string | null;
    role: string | null;
    graduation_year: number | null;
    group_members: { groups: { id: string; name: string; } | { id: string; name: string; }[] | null }[] | null;
};

export async function getPublicEventData() {
    const cookieStore = await cookies();
    const token = cookieStore.get(COOKIE_NAME)?.value;

    if (!token) return null;

    try {
        const decoded = jwt.verify(token, env.SESSION_SECRET) as { memberId: string; eventId: string; teamId: string };
        const { memberId, eventId, teamId } = decoded;

        const supabase = createAdminClient();

        // 既読情報(event_reads)も取得するよう追加
        const [eventRes, myMemberRes, allMembersRes, allAttendancesRes, eventReadsRes] = await Promise.all([
            supabase.from("events").select("*, teams(name, category, grade_config, fiscal_year_start_month, fiscal_year_start_day)").eq("id", eventId).single(),
            supabase.from("members").select("name, avatar_url, role").eq("id", memberId).single(),
            supabase.from("members").select("id, name, avatar_url, role, graduation_year, group_members(groups(id, name))").eq("team_id", teamId).eq("status", "active").order("graduation_year", { ascending: true }).order("name"),
            supabase.from("attendances").select("member_id, status, note, updated_at").eq("event_id", eventId),
            supabase.from("event_reads").select("member_id").eq("event_id", eventId)
        ]);

        if (!eventRes.data || !myMemberRes.data) return null;

        const myAttendance = allAttendancesRes.data?.find(a => a.member_id === memberId) || { status: "undecided", note: "" };

        const rawMembers = (allMembersRes.data as unknown as MemberWithGroups[]) || [];
        const formattedMembers = rawMembers.map((m) => {
            const extractedGroups: { id: string; name: string }[] = [];
            if (m.group_members) {
                m.group_members.forEach(gm => {
                    if (gm.groups) {
                        if (Array.isArray(gm.groups)) {
                             extractedGroups.push(...gm.groups);
                        } else {
                             extractedGroups.push(gm.groups);
                        }
                    }
                });
            }

            return {
                id: m.id,
                name: m.name,
                avatar_url: m.avatar_url,
                role: m.role,
                graduation_year: m.graduation_year,
                groups: extractedGroups
            };
        });

        const readMemberIds = (eventReadsRes.data || []).map(r => r.member_id);

        return {
            event: eventRes.data,
            member: myMemberRes.data,
            attendance: myAttendance,
            allMembers: formattedMembers,
            allAttendances: allAttendancesRes.data || [],
            readMemberIds,
            memberId,
            eventId,
            teamId 
        };
    } catch (e) {
        console.error("JWT Verify Error:", e);
        return null;
    }
}

export async function submitPublicAttendance(status: string, note: string) {
    const headersList = await headers();
    const origin = headersList.get("origin");
    const appUrl = env.NEXT_PUBLIC_BASE_URL;
    
    try {
        if (!origin || new URL(origin).origin !== new URL(appUrl).origin) {
             throw new Error("Invalid Origin");
        }
    } catch {
        throw new Error("Invalid Origin Format");
    }

    const cookieStore = await cookies();
    const token = cookieStore.get(COOKIE_NAME)?.value;

    if (!token) throw new Error("セッション切れです。メールのリンクからやり直してください。");

    try {
        const decoded = jwt.verify(token, env.SESSION_SECRET) as { memberId: string; eventId: string; teamId: string };
        const { memberId, eventId, teamId } = decoded;

        const supabase = createAdminClient();

        const { data: event } = await supabase.from("events").select("response_deadline, allow_late_answer, team_id").eq("id", eventId).single();
        if (!event) throw new Error("イベントが見つかりません");
        if (event.team_id !== teamId) throw new Error("Invalid Team Context");

        if (event.response_deadline && !event.allow_late_answer) {
             if (new Date() > new Date(event.response_deadline)) throw new Error("回答期限を過ぎています");
        }

        const { error } = await supabase.from("attendances").upsert({
            event_id: eventId, 
            member_id: memberId, 
            status: status as Database["public"]["Enums"]["attendance_status"], 
            note: note, 
            updated_at: new Date().toISOString()
        }, { onConflict: 'event_id, member_id' });

        if (error) throw error;
        
        const newPayload = { memberId, eventId, teamId };
        const newSessionToken = jwt.sign(newPayload, env.SESSION_SECRET, { expiresIn: JWT_EXPIRES_IN });
        cookieStore.set(COOKIE_NAME, newSessionToken, {
            httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict", path: "/public/events", maxAge: COOKIE_MAX_AGE,
        });
        
        revalidatePath("/public/events/view");
        return { success: true };
    } catch (e) {
        console.error("Submit Error:", e);
        throw new Error("更新に失敗しました");
    }
}

export async function linkMembersByAttendanceToken(rawToken: string) {
    const supabase = createAdminClient();

    const tokenHash = crypto.createHmac('sha256', env.TOKEN_SECRET).update(rawToken).digest('hex');

    const { data: tokenData } = await supabase
        .from("attendance_tokens")
        .select("member_id, team_id")
        .eq("token_hash", tokenHash)
        .gt("expires_at", new Date().toISOString())
        .single();

    if (!tokenData) {
        return { error: "無効なリンクか、期限切れです" };
    }

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { error: "ログインしてください" };

    let familyId = null;
    const { data: familyUser } = await supabase.from("family_users").select("family_id").eq("user_id", user.id).maybeSingle();

    if (familyUser) {
        familyId = familyUser.family_id;
    } else {
        const { data: newFamily } = await supabase.from("families").insert({ name: "My Family", owner_id: user.id }).select().single();
        if (newFamily) {
            await supabase.from("family_users").insert({ family_id: newFamily.id, user_id: user.id });
            familyId = newFamily.id;
        }
    }

    if (!familyId) return { error: "家族グループの作成に失敗しました" };
    
    const { error } = await supabase
        .from("members")
        .update({
            family_id: familyId,
            claim_code: null
        })
        .eq("id", tokenData.member_id)
        .is("family_id", null);

    if (error) return { error: "連携に失敗しました" };

    revalidatePath("/");
    return { success: true, count: 1 };
}

export async function markEventAsReadPublic(eventId: string, memberId: string) {
    const supabase = createAdminClient();
    
    // 家族を取得して、同じ家族の子供全員を既読にする
    const { data: member } = await supabase.from("members").select("family_id, team_id").eq("id", memberId).single();
    
    if (member?.family_id) {
        const { data: familyMembers } = await supabase.from("members").select("id").eq("family_id", member.family_id).eq("team_id", member.team_id);
        if (familyMembers) {
            const upserts = familyMembers.map(m => ({ event_id: eventId, member_id: m.id, read_at: new Date().toISOString() }));
            await supabase.from("event_reads").upsert(upserts, { onConflict: 'event_id, member_id' });
        }
    } else {
        await supabase.from("event_reads").upsert({ event_id: eventId, member_id: memberId, read_at: new Date().toISOString() }, { onConflict: 'event_id, member_id' });
    }
}