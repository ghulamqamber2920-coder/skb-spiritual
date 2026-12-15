import type { Site, Pair } from "./model";

/** Apply an approved brand rename to editorial copy, not identifiers or URLs. */
export function renameBrand(site: Site, next: Pair): Site {
  const old = site.settings.brand;
  const clean = { en: next.en.trim(), ur: next.ur.trim() };
  if (!clean.en || !clean.ur) throw Error("Enter both English and Urdu brand names.");
  if (clean.en.length > 12000 || clean.ur.length > 12000) throw Error("Brand name is too long.");
  const protectedKeys = new Set([
    "id", "slug", "url", "canonical", "image", "og", "source", "license",
    "whatsapp", "telephone", "email", "verification", "analytics", "ads", "pixel",
  ]);
  function walk(value: unknown, language?: keyof Pair): unknown {
    if (Array.isArray(value)) return value.map((v) => walk(v, language));
    if (value && typeof value === "object") {
      return Object.fromEntries(Object.entries(value).map(([key, item]) => [
        key,
        protectedKeys.has(key) ? item : walk(item, key === "en" || key === "ur" ? key : language),
      ]));
    }
    if (typeof value !== "string" || !language || !old[language].trim()) return value;
    return value.split(old[language]).join(clean[language]);
  }
  const renamed = walk(site) as Site;
  return { ...renamed, settings: { ...renamed.settings, brand: clean } };
}
