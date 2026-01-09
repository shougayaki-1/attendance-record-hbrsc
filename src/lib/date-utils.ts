import { format as fnsFormat, isSameDay } from "date-fns";
import { ja } from "date-fns/locale";

export function formatJst(dateInput: string | Date | null | undefined, formatStr: string): string {
    if (!dateInput) return "";
    const date = typeof dateInput === "string" ? new Date(dateInput) : dateInput;

    const jstOffset = 9 * 60 * 60 * 1000;
    const localOffset = date.getTimezoneOffset() * 60 * 1000;
    const jstDate = new Date(date.getTime() + jstOffset + localOffset);

    return fnsFormat(jstDate, formatStr, { locale: ja });
}

export function isSameDayJst(dateStr: string, targetDate: Date | undefined): boolean {
    if (!targetDate) return false;
    const date = new Date(dateStr);
    const jstOffset = 9 * 60 * 60 * 1000;
    const localOffset = date.getTimezoneOffset() * 60 * 1000;
    const jstDate = new Date(date.getTime() + jstOffset + localOffset);

    return isSameDay(jstDate, targetDate);
}

export function toJstDate(dateStr: string): Date {
    const date = new Date(dateStr);
    const jstOffset = 9 * 60 * 60 * 1000;
    const localOffset = date.getTimezoneOffset() * 60 * 1000;
    return new Date(date.getTime() + jstOffset + localOffset);
}

// ★追加: 時間を非表示にするかどうかの判定ロジック
// 開始が00:00(JST) かつ 終了時間がnull の場合 true
export function shouldHideTime(startAt: string | Date, endAt: string | Date | null | undefined): boolean {
    const timeStr = formatJst(startAt, "HH:mm");
    return timeStr === "00:00" && !endAt;
}