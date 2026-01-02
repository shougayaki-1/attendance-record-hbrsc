import { Database } from "@/types/supabase";
import { GradeConfig } from "@/lib/grade-logic";

type TableMember = Database['public']['Tables']['members']['Row'];
type TableGroup = Database['public']['Tables']['groups']['Row'];

// メンバー情報（グループIDの配列を追加した拡張型）
export type MemberWithGroups = TableMember & {
    group_ids: string[];
};

// チームスタッフ情報（ProfilesとAdminRolesを結合した型）
export type TeamUser = {
    id: string;
    name: string;
    email: string | null;
    role: Database['public']['Enums']['admin_role'] | 'general';
    is_parent: boolean;
};

// 親コンポーネントに渡されるPropsの定義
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