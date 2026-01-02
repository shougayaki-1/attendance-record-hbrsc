import { Database } from "@/types/supabase";
import { GradeConfig } from "@/lib/grade-logic";

type TableMember = Database['public']['Tables']['members']['Row'];
type TableGroup = Database['public']['Tables']['groups']['Row'];

export type MemberWithGroups = TableMember & {
    group_ids: string[];
};

export type TeamUser = {
    id: string; // 連携済みならUserID、未連携ならMemberID
    name: string;
    email: string | null;
    role: Database['public']['Enums']['admin_role'] | 'general';
    is_parent: boolean;
    // ★追加
    is_pending?: boolean;
    claim_code?: string | null;
};

export type MembersPageProps = {
    teamId: string;
    initialGroups: TableGroup[];
    initialMembers: MemberWithGroups[];
    initialTeamUsers: TeamUser[];
    gradeConfig: GradeConfig[];
    teamCategory: Database['public']['Enums']['team_category'];
    fMonth: number;
    fDay: number;
};