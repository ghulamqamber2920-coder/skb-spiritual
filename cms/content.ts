import { schema, project, documents, publicPath, Site, Item } from "./model";
import source from "./published.json";

export const built = project(schema.parse(source.site));
export const builtRevision = source.revision;
export type Language = "en" | "ur";
export const origin = (
  process.env.NEXT_PUBLIC_SITE_ORIGIN || "https://skb-spiritual.web.app"
).replace(/\/$/, "");
export function address(path: string, lang: Language) {
  return lang === "ur" ? (path === "/" ? "/ur" : "/ur" + path) : path;
}
export function paths(s: Site) {
  const routes = ["/", ...documents(s).map((p) => publicPath(s, p.slug))];
  return routes.flatMap((path) => [path, address(path, "ur")]);
}
export function resolve(s: Site, path: string, query?: string | null) {
  const clean = path.replace(/\/+$/, "") || "/";
  const ur = clean === "/ur" || clean.startsWith("/ur/");
  const local = ur ? clean.slice(3) || "/" : clean;
  const page = documents(s).find(
    (x) => publicPath(s, x.slug) === local || "/" + x.slug === local,
  );
  const language: Language =
    query === "ur" || query === "en" ? query : ur ? "ur" : "en";
  return { page, language, missing: local !== "/" && !page };
}
export function metadata(s: Site, page: Item | undefined, l: Language) {
  const c = s.settings;
  const title = page?.seoTitle[l] || page?.title[l] || c.seoTitle[l];
  const description =
    page?.seoDescription[l] || page?.description[l] || c.seoDescription[l];
  const root = c.canonical ? new URL(c.canonical).origin : origin;
  const path = page ? publicPath(s, page.slug) : "/";
  const en = page?.canonical || (!page && c.canonical) || root + path;
  const ur = root + address(path, "ur");
  const canonical = l === "ur" ? ur : en;
  const id = page?.og || page?.image || c.og;
  const image = id
    ? root +
      (id.startsWith("asset-") ? "/sharing/" : "/services/") +
      id +
      ".webp"
    : undefined;
  return {
    title,
    description,
    canonical,
    en,
    ur,
    image,
    alt: s.media.find((m) => m.id === id)?.alt[l],
    index: !c.noindex && !page?.noindex,
    follow: !c.nofollow,
  };
}
