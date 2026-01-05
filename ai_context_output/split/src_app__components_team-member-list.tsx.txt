import { createClient } from "@/utils/supabase/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Users as UsersIcon, UserPlus } from "lucide-react";
import { MemberDialog } from "@/components/member-dialog";
import { getGradeLabel, GradeConfig } from "@/lib/grade-logic";
import { TEAM_CATEGORY } from "@/lib/constants";
import { Role, hasRole } from "@/lib/permissions";

type Props = {
    teamId: string;
    teamCategory: "school" | "general";
    gradeConfig: GradeConfig[];
    fMonth: number;
    fDay: number;
    userRole: Role;
};

export async function TeamMemberList({ teamId, teamCategory, gradeConfig, fMonth, fDay, userRole }: Props) {
    const supabase = await createClient();

    // 必要なカラムのみ取得 (role を追加)
    const [membersRes, groupsRes] = await Promise.all([
        supabase
            .from("members")
            .select("id, name, avatar_url, graduation_year, family_id, claim_code, role")
            .eq("team_id", teamId)
            .eq("status", "active")
            .order("graduation_year", { ascending: true })
            .order("name", { ascending: true }),
        supabase
            .from("groups")
            .select("*")
            .eq("team_id", teamId)
            .order("name")
    ]);

    const memberList = membersRes.data || [];
    const groups = groupsRes.data || [];

    // トリガーボタンのコンポーネント定義
    const TriggerButton = (
        <Button size="sm" className="rounded-xl font-bold bg-primary hover:bg-primary/90 shadow-soft">
            <UserPlus className="mr-2 h-4 w-4" /> メンバー追加
        </Button>
    );

    return (
        <Card className="lg:col-span-1 border-0 shadow-soft rounded-3xl overflow-hidden bg-white h-fit">
            <CardHeader className="flex flex-row items-center justify-between border-b bg-slate-50/50 px-5 py-4">
                <CardTitle className="text-lg font-bold flex items-center gap-2">
                    <UsersIcon className="h-5 w-5 text-primary" /> Members
                </CardTitle>
                {hasRole(userRole, 'admin') && (
                    <MemberDialog
                        trigger={TriggerButton}
                        member={null}
                        teamId={teamId}
                        teamCategory={teamCategory}
                        gradeConfig={gradeConfig}
                        groups={groups}
                        fMonth={fMonth}
                        fDay={fDay}
                    />
                )}
            </CardHeader>
            <CardContent className="p-0 max-h-[500px] overflow-y-auto">
                {memberList.length > 0 ? (
                    <ul className="divide-y">
                        {memberList.map((member) => (
                            <li key={member.id} className="p-4 flex justify-between items-center hover:bg-slate-50 transition-colors">
                                <div className="flex items-center gap-3">
                                    <Avatar className="h-10 w-10 border shadow-sm">
                                        <AvatarImage src={member.avatar_url || ""} />
                                        <AvatarFallback className="text-xs bg-primary/5 text-primary font-bold">{member.name[0]}</AvatarFallback>
                                    </Avatar>
                                    <div className="min-w-0">
                                        <div className="font-bold text-sm text-slate-800 truncate">{member.name}</div>
                                        <div className="text-[10px] text-slate-400 font-medium">
                                            {teamCategory === TEAM_CATEGORY.SCHOOL
                                                ? (member.role && member.role !== 'general' ? "スタッフ" : getGradeLabel(member.graduation_year, gradeConfig, fMonth, fDay))
                                                : "一般"}
                                        </div>
                                    </div>
                                </div>
                                {!member.family_id && (
                                    <Badge variant="outline" className="text-[10px] font-mono text-primary border-primary/20 bg-primary/5">
                                        {member.claim_code}
                                    </Badge>
                                )}
                            </li>
                        ))}
                    </ul>
                ) : (
                    <div className="p-10 text-center text-slate-400 text-sm">メンバーはいません。</div>
                )}
            </CardContent>
        </Card>
    );
}