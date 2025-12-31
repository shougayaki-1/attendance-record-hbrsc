import { format } from "date-fns";

type EventData = {
  title: string;
  start_at: string;
  end_at: string | null;
  location: string | null;
  description: string | null;
};

// YYYYMMDDTHHmmssZ 形式に変換 (UTC)
function formatToICSDate(dateStr: string): string {
  // 単純化のため、JST(UTC+9)前提で "YYYYMMDDTHHmmss" 形式でローカル時刻として渡すのが最も互換性が高い
  // (多くのカレンダーアプリは端末のタイムゾーンで解釈してくれるため)
  const date = new Date(dateStr);
  return format(date, "yyyyMMdd'T'HHmmss");
}

// 1. Googleカレンダー追加用URL
export function getGoogleCalendarUrl(event: EventData): string {
  const start = formatToICSDate(event.start_at);
  // 終了時間がなければ開始時間の1時間後とする
  const end = event.end_at 
    ? formatToICSDate(event.end_at) 
    : formatToICSDate(new Date(new Date(event.start_at).getTime() + 60 * 60 * 1000).toISOString());

  const details = event.description || "";
  const location = event.location || "";

  const url = new URL("https://www.google.com/calendar/render");
  url.searchParams.append("action", "TEMPLATE");
  url.searchParams.append("text", event.title);
  url.searchParams.append("dates", `${start}/${end}`);
  url.searchParams.append("details", details);
  url.searchParams.append("location", location);
  
  return url.toString();
}

// 2. iCal (.ics) ファイルの中身生成
export function generateICSContent(event: EventData): string {
  const start = formatToICSDate(event.start_at);
  const end = event.end_at 
    ? formatToICSDate(event.end_at) 
    : formatToICSDate(new Date(new Date(event.start_at).getTime() + 60 * 60 * 1000).toISOString());
  
  const now = formatToICSDate(new Date().toISOString());

  // description内の改行をエスケープ
  const description = (event.description || "").replace(/\n/g, "\\n");

  return `BEGIN:VCALENDAR
VERSION:2.0
PRODID:-//Attendance Record//JP
BEGIN:VEVENT
UID:${crypto.randomUUID()}
DTSTAMP:${now}
DTSTART:${start}
DTEND:${end}
SUMMARY:${event.title}
DESCRIPTION:${description}
LOCATION:${event.location || ""}
END:VEVENT
END:VCALENDAR`.trim();
}

// 3. ダウンロード処理 (クライアントサイド用)
export function downloadICSFile(event: EventData) {
  const content = generateICSContent(event);
  const blob = new Blob([content], { type: "text/calendar;charset=utf-8" });
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.setAttribute("download", `${event.title}.ics`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}