import { Database } from "@/types/supabase";

// 基本テーブル型
export type Team = Database['public']['Tables']['teams']['Row'];
export type Event = Database['public']['Tables']['events']['Row'];
export type Announcement = Database['public']['Tables']['announcements']['Row'];
export type Member = Database['public']['Tables']['members']['Row'];
export type Attendance = Database['public']['Tables']['attendances']['Row'];
export type EventTemplate = Database['public']['Tables']['event_templates']['Row'];
export type LocationTemplate = Database['public']['Tables']['location_templates']['Row'];
export type DescriptionTemplate = Database['public']['Tables']['description_templates']['Row'];
export type AnnouncementTemplate = Database['public']['Tables']['announcement_templates']['Row'];

// 拡張型（JOINデータ付き）

// イベント一覧表示用
export type EventWithTeam = Event & {
    teams: Pick<Team, 'name' | 'logo_url'> | null;
    attendances: Pick<Attendance, 'status'>[];
};

// 統計用イベント
export type EventForStats = Pick<Event, 'id' | 'title' | 'start_at' | 'event_type'> & {
    attendances: Pick<Attendance, 'status' | 'member_id'>[];
};

// お知らせ一覧表示用
export type AnnouncementWithTeam = Announcement & {
    teams: Pick<Team, 'name' | 'logo_url'> | null;
    announcement_reads: { user_id: string }[];
};

// メンバー詳細（チーム情報付き）
export type MemberWithTeam = Member & {
    teams: Pick<Team, 'name' | 'category'> | null;
};

// グローバルデータ（サイドバーなどで使用）
export type GlobalData = {
    teams: Pick<Team, 'id' | 'name' | 'logo_url' | 'event_type_config' | 'grade_config' | 'fiscal_year_start_month' | 'fiscal_year_start_day' | 'category'>[];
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