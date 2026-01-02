import { Database } from "@/types/supabase";
import { Role } from "@/lib/permissions";
import {
    EventTemplate,
    LocationTemplate,
    DescriptionTemplate,
    AnnouncementTemplate
} from "@/types/app";

export type Team = Database['public']['Tables']['teams']['Row'];

export type StaffCandidate = {
    id: string;
    name: string;
};

export type SettingsProps = {
    team: Team;
    eventTemplates: EventTemplate[];
    locationTemplates: LocationTemplate[];
    descTemplates: DescriptionTemplate[];
    announcementTemplates: AnnouncementTemplate[];
    userRole: Role;
    staffCandidates: StaffCandidate[];
};