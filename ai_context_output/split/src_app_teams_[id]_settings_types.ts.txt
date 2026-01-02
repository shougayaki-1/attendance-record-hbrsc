import { Database } from "@/types/supabase";
import { Role } from "@/lib/permissions";

export type Team = Database['public']['Tables']['teams']['Row'];
export type Template = {
    id: string;
    team_id: string;
    // テンプレートによって異なるフィールドを持つためUnion型にする
    name?: string; // location, event
    title?: string; // event, desc, announcement
    content?: string; // desc, announcement
    url?: string; // location
    start_time?: string | null; // event
    end_time?: string | null; // event
    location?: string | null; // event
};

export type StaffCandidate = {
    id: string;
    name: string;
};

export type SettingsProps = {
    team: Team;
    eventTemplates: Template[];
    locationTemplates: Template[];
    descTemplates: Template[];
    announcementTemplates: Template[];
    userRole: Role;
    staffCandidates: StaffCandidate[];
};