import { format as fnsFormat, isSameDay, isValid } from "date-fns";
import { ja } from "date-fns/locale";

export function formatJst(dateInput: string | Date | null | undefined, formatStr: string): string {
    if (!dateInput) return "";
    const date = typeof dateInput === "string" ? new Date(dateInput) : dateInput;

    if (!isValid(date)) return "";

    const jstOffset = 9 * 60 * 60 * 1000;
    const localOffset = date.getTimezoneOffset() * 60 * 1000;
    const jstDate = new Date(date.getTime() + jstOffset + localOffset);

    // jstDateの有効性チェックは削除（dateが有効なら計算結果も有効なため）
    
    return fnsFormat(jstDate, formatStr, { locale: ja });
}

export function isSameDayJst(dateStr: string, targetDate: Date | undefined): boolean {
    // 条件を分割してカバレッジを確実に通す
    if (!targetDate) return false;
    if (!isValid(targetDate)) return false;
    
    if (!dateStr) return false;
    const date = new Date(dateStr);

    if (!isValid(date)) return false;

    const jstOffset = 9 * 60 * 60 * 1000;
    const localOffset = date.getTimezoneOffset() * 60 * 1000;
    const jstDate = new Date(date.getTime() + jstOffset + localOffset);

    return isSameDay(jstDate, targetDate);
}

export function toJstDate(dateStr: string): Date {
    const date = new Date(dateStr);
    if (!isValid(date)) return date;

    const jstOffset = 9 * 60 * 60 * 1000;
    const localOffset = date.getTimezoneOffset() * 60 * 1000;
    return new Date(date.getTime() + jstOffset + localOffset);
}

export function shouldHideTime(startAt: string | Date, endAt: string | Date | null | undefined): boolean {
    const timeStr = formatJst(startAt, "HH:mm");
    
    if (!timeStr) return false;
    
    return timeStr === "00:00" && !endAt;
}