import { Database } from "@/types/supabase";

// 基本テーブル型
export type Team = Database['public']['Tables']['teams']['Row'];
export type Event = Database['public']['Tables']['events']['Row'];
export type Announcement = Database['public']['Tables']['announcements']['Row'];
export type Member = Database['public']['Tables']['members']['Row'] & {
    birthday?: string | null;
};
export type Attendance = Database['public']['Tables']['attendances']['Row'];
export type Group = Database['public']['Tables']['groups']['Row'];

export type EventTemplate = Database['public']['Tables']['event_templates']['Row'];
export type LocationTemplate = Database['public']['Tables']['location_templates']['Row'];
export type DescriptionTemplate = Database['public']['Tables']['description_templates']['Row'];
export type AnnouncementTemplate = Database['public']['Tables']['announcement_templates']['Row'];

export type AnyTemplate = EventTemplate | LocationTemplate | DescriptionTemplate | AnnouncementTemplate;

// 拡張型
export type EventWithTeam = Event & {
    teams: Pick<Team, 'name' | 'logo_url'> | null;
    attendances: Pick<Attendance, 'status' | 'note' | 'member_id'>[];
};

export type EventWithMyAttendance = EventWithTeam & {
    myAttendance?: {
        required: number;
        completed: number;
    };
};

export type EventForStats = Pick<Event, 'id' | 'title' | 'start_at' | 'event_type'> & {
    attendances: Pick<Attendance, 'status' | 'member_id'>[];
};

export type AnnouncementWithTeam = Announcement & {
    teams: Pick<Team, 'name' | 'logo_url'> | null;
    announcement_reads: { user_id: string }[];
};

export type MemberWithTeam = Member & {
    teams: Pick<Team, 'name' | 'category'> | null;
};

export type UnifiedMember = Member & {
    group_ids: string[];
    is_owner?: boolean;
    email?: string | null;
    pin?: string | null;
    invite_token?: string | null;
};

// ★追加: 出欠リスト表示用のメンバー型
export type MemberForList = Member & {
    teams: { category: string } | null;
    groups: { id: string; name: string }[];
};

export type GlobalData = {
    teams: Pick<Team, 'id' | 'name' | 'logo_url' | 'event_type_config' | 'grade_config' | 'fiscal_year_start_month' | 'fiscal_year_start_day' | 'category'>[];
    groups: Group[];
    eventTemplates: EventTemplate[];
    locationTemplates: LocationTemplate[];
    descTemplates: DescriptionTemplate[];
    announcementTemplates: AnnouncementTemplate[];
    userRolesMap: Record<string, string>;
    userAvatarUrl?: string | null;
    userName?: string | null;
};

export type UserPermissions = {
    isFamily: boolean;
    isManager: boolean;
    isAdmin: boolean;
};