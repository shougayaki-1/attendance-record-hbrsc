"use server";

import { createClient } from "@/utils/supabase/server";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { calculateGraduationYearFromDob } from "@/lib/grade-logic";
import { requireAdminRole } from "@/lib/auth-check";
import { ensureDefaultGroups, syncMemberGroups } from "@/actions/member-actions";
import { Database } from "@/types/supabase";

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

// 共通ヘルパー: メールアドレスの正規化
function normalizeEmail(email: string | null | undefined): string | null {
    if (!email) return null;
    return email.trim().toLowerCase();
}

export async function createMemberInvite(teamId: string, memberIds: string[], role: string = 'general') {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error("Unauthorized");
    if (!(await requireAdminRole(supabase, teamId, user.id))) throw new Error("権限がありません");

    // メンバー情報からメールアドレスを取得
    const { data: members } = await supabase
        .from("members")
        .select("id, email")
        .in("id", memberIds);

    const emails = new Set(members?.map(m => normalizeEmail(m.email)).filter(Boolean));

    let existingInvite = null;
    let targetEmail: string | null = null;

    // 全員が同じメールアドレスを持っている場合のみ、既存招待の検索・マージを試みる
    if (emails.size === 1) {
        targetEmail = Array.from(emails)[0] as string;
        const { data: invite } = await supabase
            .from("member_invitations")
            .select("*")
            .eq("team_id", teamId)
            .eq("email", targetEmail)
            .is("used_at", null)
            .gt("expires_at", new Date().toISOString())
            .maybeSingle();
        existingInvite = invite;
    }

    if (existingInvite) {
        // 既存招待にマージ
        const mergedIds = Array.from(new Set([...existingInvite.target_member_ids, ...memberIds]));
        const { error } = await supabase
            .from("member_invitations")
            .update({ target_member_ids: mergedIds })
            .eq("id", existingInvite.id);

        if (error) throw new Error("招待の更新に失敗しました");
        return existingInvite.token;
    } else {
        // 新規作成
        const token = crypto.randomUUID();
        const code = Math.random().toString(36).substring(2, 8).toUpperCase();
        const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

        const { error } = await supabase.from("member_invitations").insert({
            token,
            team_id: teamId,
            target_member_ids: memberIds,
            role: role,
            created_by: user.id,
            expires_at: expiresAt,
            code: code,
            email: targetEmail
        });
        if (error) throw new Error("招待リンクの生成に失敗しました");
        return token;
    }
}

export async function acceptMemberInvite(token: string) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { success: false, message: "ログインしてください" };

    const supabaseAdmin = createAdminClient();

    const { data: invite } = await supabaseAdmin
        .from("member_invitations")
        .select("*")
        .eq("token", token)
        .gt("expires_at", new Date().toISOString())
        .is("used_at", null)
        .single();

    if (!invite) return { success: false, message: "無効な招待リンクです" };

    return await processInvite(supabaseAdmin, user, invite);
}

export async function acceptMemberInviteByCode(code: string) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { success: false, message: "ログインしてください" };

    const supabaseAdmin = createAdminClient();

    const { data: invites } = await supabaseAdmin
        .from("member_invitations")
        .select("*")
        .eq("code", code.toUpperCase())
        .gt("expires_at", new Date().toISOString())
        .is("used_at", null);

    if (!invites || invites.length === 0) {
        return { success: false, message: "無効な招待コードです" };
    }

    for (const invite of invites) {
        await processInvite(supabaseAdmin, user, invite);
    }

    return { success: true };
}

async function processInvite(supabaseAdmin: any, user: any, invite: any) {
    // 1. 家族情報の取得・作成
    let { data: familyUser } = await supabaseAdmin
        .from("family_users")
        .select("family_id")
        .eq("user_id", user.id)
        .single();

    if (!familyUser) {
        const { data: newFamily, error: createError } = await supabaseAdmin
            .from("families")
            .insert({ name: "My Family", owner_id: user.id })
            .select()
            .single();

        if (createError) return { success: false, message: "家族データの作成に失敗しました" };

        await supabaseAdmin.from("family_users").insert({ family_id: newFamily.id, user_id: user.id });
        familyUser = { family_id: newFamily.id };
    }

    // 2. メンバーとの紐付け更新
    if (invite.target_member_ids && Array.isArray(invite.target_member_ids)) {
        await Promise.all(invite.target_member_ids.map(async (memberId: string) => {
            try {
                const { error } = await supabaseAdmin
                    .from("members")
                    .update({ family_id: familyUser.family_id })
                    .eq("id", memberId);

                if (error) {
                    console.error(`Failed to link member ${memberId}:`, error);
                } else {
                    await syncMemberGroups(invite.team_id, memberId);
                }
            } catch (e) {
                console.error(`Exception linking member ${memberId}:`, e);
            }
        }));
    }

    // 3. 管理者権限の付与
    if (invite.role && invite.role !== 'general') {
        await supabaseAdmin
            .from("team_admins")
            .upsert(
                { team_id: invite.team_id, user_id: user.id, role: invite.role as any },
                { onConflict: 'team_id, user_id' }
            );
    }

    // 4. 招待の使用済み化
    await supabaseAdmin
        .from("member_invitations")
        .update({ used_at: new Date().toISOString() })
        .eq("id", invite.id);

    // 5. 重複招待の削除
    if (invite.email) {
        await supabaseAdmin.from("member_invitations")
            .delete()
            .eq("team_id", invite.team_id)
            .ilike("email", invite.email)
            .neq("id", invite.id);
    }

    revalidatePath("/");
    return { success: true };
}


export async function getTeamInvitations(teamId: string) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return [];

    if (!(await requireAdminRole(supabase, teamId, user.id))) return [];

    const { data: invitations } = await supabase
        .from("member_invitations")
        .select("*")
        .eq("team_id", teamId)
        .gt("expires_at", new Date().toISOString())
        .is("used_at", null)
        .order("created_at", { ascending: false });

    if (!invitations) return [];

    const emailMap = new Map<string, any>();
    const noEmailList: any[] = [];

    for (const inv of invitations) {
        if (!inv.email) {
            noEmailList.push(inv);
            continue;
        }

        const emailKey = inv.email.trim().toLowerCase();

        if (emailMap.has(emailKey)) {
            const existing = emailMap.get(emailKey);
            const mergedTargets = Array.from(new Set([...existing.target_member_ids, ...inv.target_member_ids]));
            const isNewer = new Date(inv.created_at!) > new Date(existing.created_at!);
            const base = isNewer ? inv : existing;

            emailMap.set(emailKey, {
                ...base,
                target_member_ids: mergedTargets,
                email: emailKey
            });
        } else {
            emailMap.set(emailKey, { ...inv, email: emailKey });
        }
    }

    const aggregatedInvitations = [...noEmailList, ...Array.from(emailMap.values())];
    const allTargetIds = Array.from(new Set(aggregatedInvitations.flatMap(i => i.target_member_ids)));

    let memberNamesMap = new Map<string, string>();
    if (allTargetIds.length > 0) {
        const { data: members } = await supabase
            .from("members")
            .select("id, name")
            .in("id", allTargetIds);
        members?.forEach(m => memberNamesMap.set(m.id, m.name));
    }

    return aggregatedInvitations
        .sort((a, b) => new Date(b.created_at!).getTime() - new Date(a.created_at!).getTime())
        .map(inv => ({
            ...inv,
            target_names: inv.target_member_ids.map((id: string) => memberNamesMap.get(id) || "不明").join(", ")
        }));
}

export async function cancelInvitation(inviteId: string, teamId: string) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { error: "Unauthorized" };

    if (!(await requireAdminRole(supabase, teamId, user.id))) return { error: "権限がありません" };

    const { data: targetInvite } = await supabase
        .from("member_invitations")
        .select("email")
        .eq("id", inviteId)
        .single();

    if (targetInvite && targetInvite.email) {
        const { error } = await supabase
            .from("member_invitations")
            .delete()
            .eq("team_id", teamId)
            .ilike("email", targetInvite.email);

        if (error) return { error: "削除に失敗しました" };
    } else {
        const { error } = await supabase
            .from("member_invitations")
            .delete()
            .eq("id", inviteId);

        if (error) return { error: "削除に失敗しました" };
    }

    revalidatePath(`/teams/${teamId}/members`);
    return { success: true };
}

// ★大幅修正: チーム内の招待を一括再生成し、DB内の重複を強制的にマージする
export async function regenerateAllTeamInvitations(teamId: string, expiresIn: string = "30") {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { error: "Unauthorized" };

    if (!(await requireAdminRole(supabase, teamId, user.id))) return { error: "権限がありません" };

    // 1. 有効期限の計算
    let expiresAtDate: Date;
    if (expiresIn === "forever") {
        expiresAtDate = new Date();
        expiresAtDate.setFullYear(expiresAtDate.getFullYear() + 100);
    } else {
        const days = parseInt(expiresIn);
        expiresAtDate = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
    }
    const expiresAt = expiresAtDate.toISOString();
    let count = 0;

    // 2. 既存の招待を全て取得
    const { data: existingInvites } = await supabase
        .from("member_invitations")
        .select("id, target_member_ids, email")
        .eq("team_id", teamId)
        .is("used_at", null);

    const processedMemberIds = new Set<string>();

    // 3. メールアドレスごとにグルーピングしてマージ処理
    const emailMap = new Map<string, any[]>();
    const noEmailInvites: any[] = [];

    if (existingInvites) {
        // 分類
        for (const inv of existingInvites) {
            // メールアドレスがないが、紐づくメンバーから取得できるかトライ
            let email = normalizeEmail(inv.email);
            if (!email && inv.target_member_ids.length > 0) {
                const { data: member } = await supabase.from("members").select("email").eq("id", inv.target_member_ids[0]).single();
                email = normalizeEmail(member?.email);
            }

            if (email) {
                if (!emailMap.has(email)) emailMap.set(email, []);
                emailMap.get(email)!.push({ ...inv, email }); // emailを補完した状態で保存
            } else {
                noEmailInvites.push(inv);
            }
        }
    }

    // A. メールアドレスありのグループ: マージして更新
    for (const [email, invites] of emailMap) {
        // 重複があればまとめる
        const allTargetIds = Array.from(new Set(invites.flatMap(i => i.target_member_ids)));

        // 最初の1つを生かして、残りは削除
        const primaryInvite = invites[0];
        const invitesToDelete = invites.slice(1);

        const token = crypto.randomUUID();
        const code = Math.random().toString(36).substring(2, 8).toUpperCase();

        // 生かす招待を更新
        const { error } = await supabase
            .from("member_invitations")
            .update({
                token,
                code,
                expires_at: expiresAt,
                created_at: new Date().toISOString(),
                target_member_ids: allTargetIds, // ★ここでIDを結合！
                email: email
            })
            .eq("id", primaryInvite.id);

        if (!error) {
            count++;
            allTargetIds.forEach((id: unknown) => processedMemberIds.add(id as string));

            // メンバー側のClaim Code更新
            await supabase.from("members").update({ claim_code: code }).in("id", allTargetIds);

            // 不要な重複招待を削除
            if (invitesToDelete.length > 0) {
                await supabase
                    .from("member_invitations")
                    .delete()
                    .in("id", invitesToDelete.map(i => i.id));
            }
        }
    }

    // B. メールアドレスなしの招待: 個別に更新
    for (const invite of noEmailInvites) {
        const token = crypto.randomUUID();
        const code = Math.random().toString(36).substring(2, 8).toUpperCase();

        const { error } = await supabase
            .from("member_invitations")
            .update({
                token,
                code,
                expires_at: expiresAt,
                created_at: new Date().toISOString()
            })
            .eq("id", invite.id);

        if (!error) {
            count++;
            invite.target_member_ids.forEach((id: string) => processedMemberIds.add(id));
            await supabase.from("members").update({ claim_code: code }).in("id", invite.target_member_ids);
        }
    }

    // 4. まだ招待がない未連携メンバーを新規作成
    const { data: unlinkedMembers } = await supabase
        .from("members")
        .select("id, name, role, email")
        .eq("team_id", teamId)
        .is("family_id", null)
        .eq("status", "active");

    if (unlinkedMembers && unlinkedMembers.length > 0) {
        const membersToInvite = unlinkedMembers.filter(m => !processedMemberIds.has(m.id));
        const newEmailGroups = new Map<string, typeof membersToInvite>();
        const newNoEmailMembers: typeof membersToInvite = [];

        // 新規作成分のグルーピング
        for (const m of membersToInvite) {
            const email = normalizeEmail(m.email);
            if (email) {
                const group = newEmailGroups.get(email) || [];
                group.push(m);
                newEmailGroups.set(email, group);
            } else {
                newNoEmailMembers.push(m);
            }
        }

        // メールありを一括作成（※既存マージは上記で済んでいるため、ここに来るのは純粋な新規のみ）
        for (const [email, members] of newEmailGroups) {
            const ids = members.map(m => m.id);
            const token = crypto.randomUUID();
            const code = Math.random().toString(36).substring(2, 8).toUpperCase();
            const role = members.some(m => m.role !== 'general') ? 'manager' : 'general';

            const { error } = await supabase.from("member_invitations").insert({
                token,
                team_id: teamId,
                target_member_ids: ids,
                role,
                created_by: user.id,
                expires_at: expiresAt,
                code,
                email
            });

            if (!error) {
                count++;
                await supabase.from("members").update({ claim_code: code }).in("id", ids);
            }
        }

        // メールなしを個別作成
        for (const m of newNoEmailMembers) {
            const token = crypto.randomUUID();
            const code = Math.random().toString(36).substring(2, 8).toUpperCase();

            const { error } = await supabase.from("member_invitations").insert({
                token,
                team_id: teamId,
                target_member_ids: [m.id],
                role: m.role || 'general',
                created_by: user.id,
                expires_at: expiresAt,
                code,
                email: null
            });
            if (!error) {
                count++;
                await supabase.from("members").update({ claim_code: code }).eq("id", m.id);
            }
        }
    }

    revalidatePath(`/teams/${teamId}/members`);
    return { success: true, count };
}

export type CsvImportRow = {
    command: 'add' | 'edit' | 'delete';
    id?: string;
    name?: string;
    birthday?: string;
    parentEmail?: string;
    role?: string;
};

type BulkResult = {
    success: true;
    results: {
        added: number;
        updated: number;
        deleted: number;
        invites: { email: string; url: string; code: string; names: string[] }[]
    }
} | { success: false; message: string };

export async function bulkManageMembers(
    teamId: string,
    rows: CsvImportRow[],
    origin: string,
    expiresIn: string = "30"
): Promise<BulkResult> {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { success: false, message: "Unauthorized" };

    if (!(await requireAdminRole(supabase, teamId, user.id))) return { success: false, message: "権限がありません" };

    const { data: team, error: teamError } = await supabase.from("teams").select("*").eq("id", teamId).single();
    if (teamError || !team) return { success: false, message: "チーム情報が取得できません" };

    const baseAge = team.base_graduation_age ?? 12;
    const fMonth = team.fiscal_year_start_month ?? 4;
    const fDay = team.fiscal_year_start_day ?? 1;
    const isSchool = team.category === 'school';

    const results = { added: 0, updated: 0, deleted: 0, invites: [] as any[] };
    const insertedMembersMap: Record<number, string> = {};
    const emailGroups: Record<string, { memberIds: string[], role: string, names: string[] }> = {};

    try {
        await ensureDefaultGroups(teamId);

        for (let i = 0; i < rows.length; i++) {
            const row = rows[i];

            if (row.command === 'delete') {
                if (row.id) {
                    const { data: invitations } = await supabase
                        .from("member_invitations")
                        .select("id, target_member_ids")
                        .contains("target_member_ids", [row.id]);

                    if (invitations) {
                        for (const invite of invitations) {
                            const newTargets = invite.target_member_ids.filter((tid: string) => tid !== row.id);
                            if (newTargets.length === 0) {
                                await supabase.from("member_invitations").delete().eq("id", invite.id);
                            } else {
                                await supabase.from("member_invitations").update({ target_member_ids: newTargets }).eq("id", invite.id);
                            }
                        }
                    }

                    const { error } = await supabase.from("members").delete().eq("id", row.id).eq("team_id", teamId);
                    if (!error) results.deleted++;
                }
                continue;
            }

            if (row.command === 'edit') {
                if (row.id && row.name) {
                    const updates: any = { name: row.name };
                    if (row.role) updates.role = row.role;
                    if (row.birthday) {
                        updates.birthday = row.birthday;
                        updates.birth_month = new Date(row.birthday).getMonth() + 1;
                        if (isSchool) {
                            updates.graduation_year = calculateGraduationYearFromDob(row.birthday, baseAge, fMonth, fDay);
                        }
                    }
                    if (row.parentEmail) {
                        updates.email = normalizeEmail(row.parentEmail);
                    }
                    const { error } = await supabase.from("members").update(updates).eq("id", row.id).eq("team_id", teamId);
                    if (!error) {
                        results.updated++;
                        await syncMemberGroups(teamId, row.id);
                    }
                }
                continue;
            }

            if (row.command === 'add') {
                if (row.name) {
                    let targetId: string | null = null;
                    const { data: existingMember } = await supabase
                        .from("members")
                        .select("id, family_id, claim_code")
                        .eq("team_id", teamId)
                        .eq("name", row.name)
                        .is("family_id", null)
                        .maybeSingle();

                    if (existingMember) {
                        targetId = existingMember.id;
                        if (!existingMember.claim_code) {
                            const newCode = Math.random().toString(36).substring(2, 8).toUpperCase();
                            await supabase.from("members").update({ claim_code: newCode }).eq("id", targetId);
                        }
                        const updates: any = {};
                        if (row.birthday) {
                            updates.birthday = row.birthday;
                            updates.birth_month = new Date(row.birthday).getMonth() + 1;
                            if (isSchool) {
                                updates.graduation_year = calculateGraduationYearFromDob(row.birthday, baseAge, fMonth, fDay);
                            }
                        }
                        if (row.role) updates.role = row.role;
                        if (row.parentEmail) {
                            updates.email = normalizeEmail(row.parentEmail);
                        }
                        if (Object.keys(updates).length > 0) {
                            await supabase.from("members").update(updates).eq("id", targetId);
                        }
                        results.updated++;
                    } else {
                        let retryCount = 0;
                        while (retryCount < 3 && !targetId) {
                            const gradYear = (isSchool && row.birthday)
                                ? calculateGraduationYearFromDob(row.birthday, baseAge, fMonth, fDay)
                                : null;
                            const birthMonth = row.birthday
                                ? new Date(row.birthday).getMonth() + 1
                                : 4;

                            const email = normalizeEmail(row.parentEmail);

                            const { data, error } = await supabase.from("members").insert({
                                team_id: teamId,
                                name: row.name,
                                birth_month: isNaN(birthMonth) ? 4 : birthMonth,
                                birthday: row.birthday || null,
                                graduation_year: gradYear,
                                claim_code: Math.random().toString(36).substring(2, 8).toUpperCase(),
                                role: row.role || 'general',
                                email: email
                            }).select("id").single();
                            if (!error && data) {
                                targetId = data.id;
                                await syncMemberGroups(teamId, targetId);
                                results.added++;
                            } else if (error && error.code === '23505') {
                                retryCount++;
                            } else {
                                break;
                            }
                        }
                    }
                    if (targetId) {
                        insertedMembersMap[i] = targetId;
                    }
                }
            }
        }

        // --- 招待メール生成 ---
        rows.forEach((row, index) => {
            if (row.command !== 'add' || !insertedMembersMap[index]) return;

            const email = normalizeEmail(row.parentEmail);
            if (!email) return;

            if (!emailGroups[email]) emailGroups[email] = { memberIds: [], role: 'general', names: [] };
            emailGroups[email].memberIds.push(insertedMembersMap[index]);
            if (row.name) emailGroups[email].names.push(row.name);
            const roles = ['general', 'coach', 'manager', 'admin'];
            if (roles.indexOf(row.role || 'general') > roles.indexOf(emailGroups[email].role)) {
                emailGroups[email].role = row.role || 'general';
            }
        });

        let expiresAtDate: Date;
        if (expiresIn === "forever") {
            expiresAtDate = new Date();
            expiresAtDate.setFullYear(expiresAtDate.getFullYear() + 100);
        } else {
            const days = parseInt(expiresIn);
            expiresAtDate = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
        }
        const expiresAt = expiresAtDate.toISOString();

        for (const [email, group] of Object.entries(emailGroups)) {
            try {
                const { data: existingInvite } = await supabase
                    .from("member_invitations")
                    .select("*")
                    .eq("team_id", teamId)
                    .ilike("email", email)
                    .is("used_at", null)
                    .gt("expires_at", new Date().toISOString())
                    .maybeSingle();

                let token: string;
                let code: string;

                if (existingInvite) {
                    const mergedTargets = Array.from(new Set([...existingInvite.target_member_ids, ...group.memberIds]));
                    const roles = ['general', 'coach', 'manager', 'admin'];
                    const existingRoleIndex = roles.indexOf(existingInvite.role || 'general');
                    const newRoleIndex = roles.indexOf(group.role);
                    const finalRole = newRoleIndex > existingRoleIndex ? group.role : existingInvite.role;

                    await supabase.from("member_invitations").update({
                        target_member_ids: mergedTargets,
                        role: finalRole,
                        expires_at: expiresAt,
                        email: email
                    }).eq("id", existingInvite.id);

                    token = existingInvite.token;
                    code = existingInvite.code || "EXISTING";
                } else {
                    token = crypto.randomUUID();
                    code = Math.random().toString(36).substring(2, 8).toUpperCase();

                    await supabase.from("member_invitations").insert({
                        token,
                        team_id: teamId,
                        target_member_ids: group.memberIds,
                        role: group.role,
                        created_by: user.id,
                        expires_at: expiresAt,
                        email: email,
                        code: code
                    });
                }

                results.invites.push({ email, url: `${origin}/invite/member/${token}`, code, names: group.names });
            } catch (e) {
                console.error(`Invite creation failed for ${email}`, e);
            }
        }

        revalidatePath(`/teams/${teamId}/members`);
        return { success: true, results };
    } catch (e: any) {
        return { success: false, message: "インポート処理中に予期せぬエラーが発生しました" };
    }
}

export async function bulkInsertMembers(teamId: string, rows: any[], origin: string, expiresIn: string = "30") {
    const newRows: CsvImportRow[] = rows.map((r: any) => ({
        command: 'add',
        name: r.name,
        birthday: r.birthday,
        parentEmail: r.parentEmail,
        role: r.role
    }));

    const res = await bulkManageMembers(teamId, newRows, origin, expiresIn);

    if (res.success) {
        return { success: true, invites: res.results.invites };
    } else {
        return { success: false, message: res.message };
    }
}