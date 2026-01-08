import { Role } from "@/lib/permissions";
import {
    Team,
    EventTemplate,
    LocationTemplate,
    DescriptionTemplate,
    AnnouncementTemplate
} from "@/types/app";

// ここで Team を再エクスポートします
export type { Team };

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