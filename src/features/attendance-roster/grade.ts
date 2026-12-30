import type { DateKey, Participant } from "@/lib/attendance-web/contracts";

export function validDate(value: string): value is DateKey {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + "T00:00:00Z");
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

/** Calendar days in the team's Japanese school calendar; no host clock/timezone dependence. */
export function academicYear(date: DateKey): number {
  if (!validDate(date)) throw new Error("日付を確認してください");
  return Number(date.slice(0, 4)) - (date.slice(5) < "04-01" ? 1 : 0);
}

/** April 1 is the last birthday in the previous April 2 cohort. */
export function gradeFromBirthDate(dateOfBirth: DateKey, on: DateKey): number | undefined {
  if (!validDate(dateOfBirth) || !validDate(on) || dateOfBirth > on) return undefined;
  const birthCohort = Number(dateOfBirth.slice(0, 4)) - (dateOfBirth.slice(5) < "04-02" ? 1 : 0);
  const grade = academicYear(on) - birthCohort - 6;
  return grade > 0 ? grade : undefined;
}

/** An explicit manual entry is an override anchored to the specified academic year. */
export function gradeAt(person: Participant, on: DateKey): number | undefined {
  if (!validDate(on)) return undefined;
  if (person.manualGrade) {
    const { baseYear, grade } = person.manualGrade;
    if (!Number.isInteger(baseYear) || !Number.isInteger(grade) || grade < 1) return undefined;
    const result = grade + academicYear(on) - baseYear;
    return result > 0 ? result : undefined;
  }
  return person.dateOfBirth ? gradeFromBirthDate(person.dateOfBirth, on) : undefined;
}

export function gradeLabel(grade: number | undefined): string {
  if (grade === undefined || !Number.isInteger(grade) || grade < 1) return "未設定";
  if (grade <= 6) return "小" + grade;
  if (grade <= 9) return "中" + (grade - 6);
  if (grade <= 12) return "高" + (grade - 9);
  if (grade <= 16) return "大" + (grade - 12);
  return "卒業相当";
}

export function isActiveAt(period: { from: DateKey; until?: DateKey }, on: DateKey): boolean {
  return validDate(on) && validDate(period.from) && period.from <= on
    && (!period.until || (validDate(period.until) && on < period.until));
}

export function dateKeyJst(instant: string): DateKey {
  const timestamp = new Date(instant);
  if (Number.isNaN(timestamp.getTime())) throw new Error("日時を確認してください");
  return new Date(timestamp.getTime() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
}
