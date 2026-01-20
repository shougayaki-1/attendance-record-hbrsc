type EventData = {
  title: string;
  start_at: string;
  end_at: string | null;
  location: string | null;
  description: string | null;
};

// UTCの値をそのまま文字列化して末尾にZを付ける (API側と統一)
function formatToICSDate(isoDateStr: string): string {
  const date = new Date(isoDateStr);

  const pad = (n: number) => n.toString().padStart(2, '0');

  const year = date.getUTCFullYear();
  const month = pad(date.getUTCMonth() + 1);
  const day = pad(date.getUTCDate());
  const hours = pad(date.getUTCHours());
  const minutes = pad(date.getUTCMinutes());
  const seconds = pad(date.getUTCSeconds());

  return `${year}${month}${day}T${hours}${minutes}${seconds}Z`;
}

export function getGoogleCalendarUrl(event: EventData): string {
  const start = formatToICSDate(event.start_at);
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

export function generateICSContent(event: EventData): string {
  const start = formatToICSDate(event.start_at);
  const end = event.end_at
    ? formatToICSDate(event.end_at)
    : formatToICSDate(new Date(new Date(event.start_at).getTime() + 60 * 60 * 1000).toISOString());

  const now = formatToICSDate(new Date().toISOString());
  const description = (event.description || "").replace(/\n/g, "\\n");

  return `BEGIN:VCALENDAR
VERSION:2.0
PRODID:-//Attendance Record//JP
CALSCALE:GREGORIAN
METHOD:PUBLISH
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

/* v8 ignore start */
export function downloadICSFile(event: EventData) {
  // ブラウザ環境依存のためテスト除外
  const content = generateICSContent(event);
  const blob = new Blob([content], { type: "text/calendar;charset=utf-8" });
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;

  // ファイル名のサニタイズ
  const safeTitle = event.title.replace(/[/\\?%*:|"<>]/g, '_');
  link.setAttribute("download", `${safeTitle}.ics`);

  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
/* v8 ignore stop */