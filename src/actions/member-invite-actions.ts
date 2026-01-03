"use server";

import { createClient } from "@/utils/supabase/server";
import { createClient as createSupabaseClient } from "@supabase/supabase-js"; // 追加
import { revalidatePath } from "next/cache";
import { calculateGraduationYearFromDob } from "@/lib/grade-logic";
import { requireAdminRole } from "@/lib/auth-check";
import { ensureDefaultGroups, syncMemberGroups } from "@/actions/member-actions";
import { Database } from "@/types/supabase"; // 追加

// Admin Client Helper (ここにも追加)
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

// ... (createMemberInvite は変更なし - 管理者が実行するため) ...
export async function createMemberInvite(teamId: string, memberIds: string[], role: string = 'general') {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error("Unauthorized");
    if (!(await requireAdminRole(supabase, teamId, user.id))) throw new Error("権限がありません");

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
        code: code
    });
    if (error) throw new Error("招待リンクの生成に失敗しました");
    return token;
}

// ★修正: 招待承認 (AdminClient使用)
export async function acceptMemberInvite(token: string) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { success: false, message: "ログインしてください" };

    const supabaseAdmin = createAdminClient();

    // AdminClientで招待を取得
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

// ★修正: コード承認 (AdminClient使用)
export async function acceptMemberInviteByCode(code: string) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { success: false, message: "ログインしてください" };

    const supabaseAdmin = createAdminClient();

    const { data: invite } = await supabaseAdmin
        .from("member_invitations")
        .select("*")
        .eq("code", code.toUpperCase())
        .gt("expires_at", new Date().toISOString())
        .is("used_at", null)
        .maybeSingle();

    if (!invite) return { success: false, message: "無効な招待コードです" };

    return await processInvite(supabaseAdmin, user, invite);
}

// ★修正: 処理ロジック (AdminClientを受け取る)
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
    if (invite.target_member_ids && invite.target_member_ids.length > 0) {
        await supabaseAdmin
            .from("members")
            .update({ family_id: familyUser.family_id })
            .in("id", invite.target_member_ids);

        // グループ同期 (Admin権限が必要な処理が含まれるため)
        // ※ syncMemberGroups は内部で AdminClient を生成しているため、そのままでOKだが
        // 念のためここでは呼び出しのみ行う
        for (const memberId of invite.target_member_ids) {
            await syncMemberGroups(invite.team_id, memberId);
        }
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
            .eq("email", invite.email)
            .neq("id", invite.id);
    }

    revalidatePath("/");
    return { success: true };
}

// ... (以下、getTeamInvitations, cancelInvitation, bulkManageMembers は既存のままでOK) ...
// ※ getTeamInvitations, cancelInvitation, bulkManageMembers は管理者が実行するため
//   通常の createClient() で問題ありません（管理者はポリシーでアクセス許可されているため）。

// 一応、前の回答で実装した bulkManageMembers 等のコードを含める必要がある場合は記述しますが、
// 今回の修正範囲は accept 系のみです。
// 元のファイルの後半部分はそのまま維持してください。

// 以下、念のためファイルの後半部分（既存コードの維持）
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

        if (emailMap.has(inv.email)) {
            const existing = emailMap.get(inv.email);
            const mergedTargets = Array.from(new Set([...existing.target_member_ids, ...inv.target_member_ids]));
            const isNewer = new Date(inv.created_at!) > new Date(existing.created_at!);
            const base = isNewer ? inv : existing;
            
            emailMap.set(inv.email, {
                ...base,
                target_member_ids: mergedTargets,
            });
        } else {
            emailMap.set(inv.email, inv);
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
            .eq("email", targetInvite.email);
            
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
                            const newTargets = invite.target_member_ids.filter(tid => tid !== row.id);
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
                            const { data, error } = await supabase.from("members").insert({
                                team_id: teamId,
                                name: row.name,
                                birth_month: isNaN(birthMonth) ? 4 : birthMonth,
                                birthday: row.birthday || null,
                                graduation_year: gradYear,
                                claim_code: Math.random().toString(36).substring(2, 8).toUpperCase(),
                                role: row.role || 'general',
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

        rows.forEach((row, index) => {
            if (row.command !== 'add' || !insertedMembersMap[index]) return;
            const email = row.parentEmail?.trim().toLowerCase();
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
                    .eq("email", email)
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