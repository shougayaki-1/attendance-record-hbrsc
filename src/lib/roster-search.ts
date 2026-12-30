/** Shared normal name/group search normalization; never changes displayed or saved names. */
export function normalizeRosterText(value: string): string {
    return value.normalize("NFKC").trim().replace(/\s+/g, " ");
}
export function rosterSearchKey(value: string): string {
    return normalizeRosterText(value).toLocaleLowerCase("ja");
}
export function matchesRosterSearch(value: string, query: string): boolean {
    return rosterSearchKey(value).includes(rosterSearchKey(query));
}
