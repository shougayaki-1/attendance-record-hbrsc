import type { Team } from "@/lib/attendance-web/contracts";
import { makeSchoolRoster, makeTenPersonRoster } from "@/features/attendance-roster/fixtures";
import { gradeAt, isActiveAt } from "@/features/attendance-roster/grade";
import type { RosterState } from "@/features/attendance-roster/model";
import { japanDate, makeDraft, publishDraft, type EventRecord, type PreviewPerspective, type ProjectRoster } from "./model";

export const SAMPLE_NOW = "2026-12-30T00:00:00.000Z";
export const SAMPLE_START = "2027-01-07T00:00:00.000Z";
export const BASIC_ROSTER = makeTenPersonRoster();
export const SCHOOL_ROSTER = makeSchoolRoster();

export function projectDatedRoster(roster: RosterState): ProjectRoster {
  return (teamId, startsAt, asOf) => {
    const on = japanDate(startsAt);
    const observed = japanDate(asOf);
    // Fixture declarations represent known facts and their effective dates. A future-effective roster row
    // is only considered if entered in the caller's observed state; grade and membership are evaluated
    // at the event date. A later-created update is not supplied to finalized records.
    const candidates = roster.participants.filter(p => p.teamId === teamId &&
      roster.enrollments.some(e => e.participantId === p.id && e.teamId === teamId && isActiveAt(e, on))
    ).map(p => ({
      id: p.id, teamId, name: p.name, grade: roster.team.gradeEnabled ? gradeAt(p, on) : undefined,
      groupIds: roster.memberships.filter(m => m.participantId === p.id && m.teamId === teamId && isActiveAt(m, on))
        .map(m => m.groupId).sort()
    }));
    // The projected year is allowed to have zero members; the supported grade and group vocabulary
    // remains defined independently of the current roster's population.
    return { candidates, knownGroupIds: roster.groups.filter(g => g.teamId === teamId).map(g => g.id),
      knownGrades: roster.team.gradeEnabled ? Array.from({length: 16}, (_, i) => i + 1) : [],
      gradeEnabled: roster.team.gradeEnabled && Boolean(observed) };
  };
}
export const PERSPECTIVES: Record<"manager"|"self"|"shared"|"viewer", PreviewPerspective> = {
  manager: { accountId:"sample-manager", participantIds:["P1"], teamParticipant:true, operating:true },
  self: { accountId:"sample-person", participantIds:["P1"], teamParticipant:true, operating:false },
  shared: { accountId:"sample-parent", participantIds:["P1","P2"], teamParticipant:true, operating:false },
  viewer: { accountId:"sample-viewer", participantIds:["P8"], teamParticipant:true, operating:false }
};
export function sampleDraft(team: Team, id: string, startsAt = SAMPLE_START) {
  return { ...makeDraft(team, id, startsAt), title: "練習", location: "架空グラウンド",
    meetingAt: new Date(Date.parse(startsAt) - 15 * 60 * 1000).toISOString(),
    endsAt: new Date(Date.parse(startsAt) + 2 * 60 * 60 * 1000).toISOString() };
}
export function seedPublished(roster = SCHOOL_ROSTER): EventRecord[] {
  const result = publishDraft({ ...sampleDraft(roster.team, "sample-practice"), title: "合同練習",
    targetPlan: roster.team.gradeEnabled ? {mode:"conditions",conditions:[{grades:[4],groupIds:[]},{grades:[],groupIds:["A"]}],explicitParticipantIds:[]} : {mode:"all"},
    audience:"team-all" }, SAMPLE_NOW, projectDatedRoster(roster));
  return result.ok ? [result.value] : [];
}
