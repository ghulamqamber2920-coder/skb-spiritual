import { built } from "./content";
import { importDocument } from "./import-layout";
import { bi, groups, item, layoutNodes, schema, type Site } from "./model";

export type ScanResult = { site: Site; imported: string[]; skipped: string[]; remaining: number };
const limit = 20;

export async function importWebsite(
  source: string,
  brand: Site["settings"]["brand"],
  contacts: { telephone: string; whatsapp: string },
  fetchPage: (url: string) => Promise<string>,
  progress: (message: string) => void,
  options?: { paths: string[]; sourceBrand?: string; sourceOwner?: string; ownerName?: string },
): Promise<ScanResult> {
  const origin = new URL(source).origin;
  const queue = [origin + "/"];
  const known = new Set(queue);
  const imported: string[] = [];
  const skipped: string[] = [];
  const localRoutes = new Map<string, string>();
  const slugs = new Set(["admin", "api", "media", "ur", "fallback", "404", "index"]);
  const site = schema.parse({
    ...built,
    ...Object.fromEntries(groups.map((group) => [group, []])),
    studio: undefined,
    media: [],
    settings: {
      ...built.settings, ...contacts, brand, language: "en", og: "", canonical: "",
      email: "", location: bi("", ""), tagline: bi("", ""), footer: bi("", ""),
      copyright: brand, sitemap: false, nofollow: true, verification: "", analytics: "", ads: "", pixel: "",
      seoTitle: brand, seoDescription: brand, noindex: true,
    },
  });
  function discover(value: string, base: string) {
    if (known.size >= 300) return;
    try {
      const url = new URL(value, base);
      if (url.origin !== origin || url.username || url.password ||
          !/^\/(?:[a-z0-9-]+\/)*[a-z0-9-]*$/i.test(url.pathname) ||
          /^\/(admin|api|ur|media|fallback)(\/|$)/i.test(url.pathname)) return;
      url.search = "";
      url.hash = "";
      const key = url.href.replace(/\/$/, "") || url.href;
      if (known.has(key) || url.pathname === "/") return;
      known.add(key);
      queue.push(url.href);
    } catch { /* Ignore malformed source links. */ }
  }
  progress("Looking for the sitemap…");
  try {
    if (options) {
      options.paths.forEach((path) => discover(path, origin));
    } else {
    const xml = await fetchPage(origin + "/sitemap.xml");
    const doc = new DOMParser().parseFromString(xml, "application/xml");
    doc.querySelectorAll("url > loc").forEach((node) => discover(node.textContent || "", origin));
    }
  } catch { /* Continue with internal links. */ }

  for (let index = 0; index < queue.length && index < limit; index++) {
    const url = queue[index];
    progress("Scanning page " + (index + 1) + " of up to " + limit + "…");
    try {
      const html = await fetchPage(url);
      const template = document.createElement("template");
      template.innerHTML = html;
      template.content.querySelectorAll("a[href]").forEach((anchor) => discover(anchor.getAttribute("href") || "", url));
      const row = importDocument(html, "en", url, { ...contacts, siteName: brand.en, ownerName: options?.ownerName || brand.en,
        sourceBrand: options?.sourceBrand, sourceOwner: options?.sourceOwner });
      const path = new URL(url).pathname;
      if (/^(?:page not found|404\b|not found$)/i.test(row.title.en.trim()))
        throw Error("The archive contains an error page here.");
      if (path === "/") {
        localRoutes.set("/", "/");
        site.sections.push(item.parse({ id: "imported-home", title: brand,
          layout: row.layout, presentation: "imported-home" }));
      } else {
        const group = /^\/(guides|blog)\/.+/i.test(path) ? "articles"
          : /^\/services\/.+/i.test(path) ? "services" : "pages";
        const base = row.slug.toLowerCase().slice(0, 90).replace(/-+$/, "");
        let slug = base;
        for (let suffix = 2; slugs.has(slug); suffix++) slug = base + "-" + suffix;
        slugs.add(slug);
        localRoutes.set(path.replace(/\/$/, ""), "/" + slug);
        site[group].push(item.parse({ ...row, slug, visible: true }));

      }
      imported.push(url);
    } catch (error) {
      skipped.push(url + " · " + (error instanceof Error ? error.message : "Import failed"));
    }
  }
  if (!imported.length) throw Error("No pages could be imported. " + (skipped[0] ?? ""));
  const menu = [
    ["home", "Home", "ہوم", "/"],
    ["about", "About", "تعارف", "/about"],
    ["guides", "Guides", "مضامین", "/guides"],
    ["services", "Services", "خدمات", "/services"],
    ["faq", "FAQs", "عام سوالات", "/faq"],
    ["contact", "Contact", "رابطہ", "/contact"],
  ];
  for (const [id, en, ur, path] of menu) {
    const url = localRoutes.get(path);
    if (url) site.menu.push(item.parse({ id: "import-menu-" + id, title: bi(en, ur), url }));
  }
  for (const node of layoutNodes(site)) {
    if (!node.url.startsWith("https://")) continue;
    const url = new URL(node.url);
    const target = localRoutes.get(url.pathname.replace(/\/$/, "") || "/");
    if (url.origin === origin && target && !url.search && !url.hash) node.url = target;
  }
  return { site: schema.parse(site), imported, skipped, remaining: Math.max(0, queue.length - limit) };
}
