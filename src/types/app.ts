import { Database } from "@/types/supabase";

// --- Google Drive 添付ファイル型 (エクスポート必須) ---
export type AttachmentFile = {
    id: string;
    name: string;
    webViewLink: string;
    webContentLink: string;
    mimeType: string;
};

// --- 基本テーブル型 (DB拡張反映) ---

// Team型: 設定項目を追加
export type Team = Database['public']['Tables']['teams']['Row'] & {
    abbreviation?: string | null;
    file_retention_days?: number | null;
    deadline_message?: string | null;
};

// Event型: 期限と添付ファイルを追加
// ★修正: DB上の Json[] 型を AttachmentFile[] 型として上書き定義
export type Event = Omit<Database['public']['Tables']['events']['Row'], 'attachments'> & {
    response_deadline?: string | null;
    allow_late_answer?: boolean | null;
    attachments?: AttachmentFile[] | null; 
};

export type Announcement = Database['public']['Tables']['announcements']['Row'];

// Member型: birthdayはDB上はdate型だがアプリ内ではstring扱いすることが多い
export type Member = Database['public']['Tables']['members']['Row'] & {
    birthday?: string | null;
};

export type Attendance = Database['public']['Tables']['attendances']['Row'];
export type Group = Database['public']['Tables']['groups']['Row'];

// Family型: 通知用メールを追加
export type Family = Database['public']['Tables']['families']['Row'] & {
    additional_emails?: string[] | null;
};

// --- テンプレート型 ---
export type EventTemplate = Database['public']['Tables']['event_templates']['Row'];
export type LocationTemplate = Database['public']['Tables']['location_templates']['Row'];
export type DescriptionTemplate = Database['public']['Tables']['description_templates']['Row'];
export type AnnouncementTemplate = Database['public']['Tables']['announcement_templates']['Row'];

export type AnyTemplate = EventTemplate | LocationTemplate | DescriptionTemplate | AnnouncementTemplate;

// --- 拡張型 ---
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
    isOwner: boolean;
    isAdmin: boolean;
    isManager: boolean;
    isCoach: boolean;
};

// ★追加: 監査ログ型
export type AuditLog = {
    id: number;
    timestamp: string;
    user_id: string | null;
    team_id: string | null;
    action: string;
    details: string; // JSON string
    ip_address: string;
    status: string;
    environment: string;
};

// ★追加: チーム一覧サマリ型
export type TeamSummary = {
    id: string;
    name: string;
    owner_name: string;
    member_count: number;
    billing_plan: string;
    is_gas_enabled: boolean;
    created_at: string;
};