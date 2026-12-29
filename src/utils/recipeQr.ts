const PREFIXES = ['cooknote://recipe/', 'cooknote:recipe:'] as const;
const INVALID_ID_CHARACTER = /[^a-zA-Z0-9_-]/;

/** Only CookNote recipe IDs are accepted. Scanned text is never opened as a URL. */
export function parseRecipeQr(value: string | undefined): string | null {
  const prefix = PREFIXES.find(candidate => value?.startsWith(candidate));
  if (value === undefined || prefix === undefined) return null;
  const id = value.slice(prefix.length);
  return id.length > 0 && id.length <= 128 && !INVALID_ID_CHARACTER.test(id) ? id : null;
}
