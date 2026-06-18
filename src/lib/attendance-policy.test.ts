import { describe, expect, it } from "vitest";
import { isAttendanceClosed, isAttendanceTarget } from "./attendance-policy";

const base = { targetGradYears: [] as number[], targetGroupIds: [] as string[], responseDeadline: null, allowLateAnswer: false };

describe("attendance policy", () => {
    it("targets everyone when no target is configured", () => {
        expect(isAttendanceTarget({ graduationYear: null, groupIds: [] }, base)).toBe(true);
    });
    it("accepts either a matching graduation year or group", () => {
        const event = { ...base, targetGradYears: [2028], targetGroupIds: ["a"] };
        expect(isAttendanceTarget({ graduationYear: 2028, groupIds: [] }, event)).toBe(true);
        expect(isAttendanceTarget({ graduationYear: 2029, groupIds: ["a"] }, event)).toBe(true);
        expect(isAttendanceTarget({ graduationYear: 2029, groupIds: ["b"] }, event)).toBe(false);
    });
    it("closes after deadline unless late answers are allowed", () => {
        const event = { ...base, responseDeadline: "2026-01-01T00:00:00Z" };
        expect(isAttendanceClosed(event, new Date("2026-01-02T00:00:00Z"))).toBe(true);
        expect(isAttendanceClosed({ ...event, allowLateAnswer: true }, new Date("2026-01-02T00:00:00Z"))).toBe(false);
    });
});
