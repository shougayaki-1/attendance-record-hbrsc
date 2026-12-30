/** Calendar validation from the Dots roster model. Reject normalized dates such as 2/30. */
export function validDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T00:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

/** Business instants must be unambiguous regardless of the host time zone. */
export function validInstant(value: string): boolean {
  return typeof value === 'string'
    && /^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})$/.test(value)
    && validDate(value.slice(0, 10)) && Number.isFinite(Date.parse(value));
}

/** Date-only filters are Japanese calendar days. Always supply an explicit
 * offset to the read adapter as well as to the page consistency checks. */
export function schedulePeriod(period: { from: string; until: string }) {
  const bound = (value: string) => validDate(value) ? value + 'T00:00:00+09:00' : value;
  const from = bound(period.from), until = bound(period.until);
  return validInstant(from) && validInstant(until) && Date.parse(from) < Date.parse(until)
    ? { from, until } : null;
}

export function academicYear(day: string) {
  return Number(day.slice(0, 4)) - (day.slice(5) < '04-01' ? 1 : 0);
}
