export type AttendanceTarget = {
    graduationYear: number | null;
    groupIds: string[];
};

export type EventAttendancePolicy = {
    targetGradYears: number[];
    targetGroupIds: string[];
    responseDeadline: string | null;
    allowLateAnswer: boolean | null;
};

export function isAttendanceTarget(member: AttendanceTarget, event: EventAttendancePolicy) {
    if (!event.targetGradYears.length && !event.targetGroupIds.length) return true;
    return (member.graduationYear !== null && event.targetGradYears.includes(member.graduationYear))
        || member.groupIds.some(id => event.targetGroupIds.includes(id));
}

export function isAttendanceClosed(event: EventAttendancePolicy, now = new Date()) {
    return Boolean(event.responseDeadline && !event.allowLateAnswer
        && now.getTime() > new Date(event.responseDeadline).getTime());
}
