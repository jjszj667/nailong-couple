export function safeReturnTo(raw: FormDataEntryValue | null | undefined, fallback: string): string {
  if (typeof raw !== "string" || !raw.startsWith("/") || raw.startsWith("//")) return fallback;
  if (/[\\\p{Cc}]/u.test(raw)) return fallback;

  // Reject encoded separators and dot segments before URL normalization.
  const path = raw.split(/[?#]/, 1)[0].replace(/%(?:25)+/gi, "%");
  if (/%(?:2f|5c|0[0-9a-f]|1[0-9a-f]|7f)/i.test(path)) return fallback;
  if (path.replace(/%2e/gi, ".").split("/").some(part => part === "." || part === "..")) return fallback;
  return raw;
}
