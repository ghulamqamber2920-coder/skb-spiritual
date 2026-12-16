import { z } from "zod";
import { layout, studioLayout } from "./layout.ts";

const text = z.string().max(12000).default("");
export const pair = z.object({ en: text, ur: text }).prefault({});
export type Pair = z.infer<typeof pair>;
export const bi = (en: string, ur: string) => ({ en, ur });
const key = z
  .string()
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/)
  .max(100);
export const hex = /^#[0-9a-f]{6}$/i;
const color = z.string().regex(hex);
export const hrefPattern =
  /^(?:https:\/\/[^\s\\]+|\/[a-z0-9-]*|#[a-z0-9-]+|whatsapp|phone|)$/i;
export function safeLink(v: string) {
  if (!hrefPattern.test(v) || /[\s\\]/.test(v)) return false;
  if (/^https:/i.test(v)) {
    try {
      const u = new URL(v);
      return !u.username && !u.password && !!u.hostname;
    } catch {
      return false;
    }
  }
  return true;
}
const link = z
  .string()
  .max(1000)
  .refine(safeLink, "Use https://, /slug, #section, phone or whatsapp")
  .default("");
const image = key.or(z.literal("")).default("");
export const block = z.object({
  type: z
    .enum([
      "Paragraph",
      "Heading",
      "Subheading",
      "List",
      "Image",
      "Video",
      "Button",
      "Link",
    ])
    .default("Paragraph"),
  body: pair,
  image,
  url: link,
});
const seo = {
  seoTitle: pair,
  seoDescription: pair,
  canonical: z
    .string()
    .max(500)
    .regex(/^(https:\/\/[\w.-]+(:\d+)?(\/[\w/-]*)?)?$/)
    .refine(safeLink)
    .default(""),
  og: image,
  noindex: z.boolean().default(false),
};
export const item = z.object({
  id: key,
  title: pair,
  description: pair,
  label: pair,
  extra: pair,
  button: pair,
  url: link,
  image,
  visible: z.boolean().default(true),
  background: color.or(z.literal("")).default(""),
  foreground: color.or(z.literal("")).default(""),
  align: z.enum(["default", "left", "center", "right"]).default("default"),
  slug: image,
  category: pair,
  date: z.iso.date().or(z.literal("")).default(""),
  group: pair,
  blocks: z.array(block).max(100).default([]),
  layout: layout.optional(),
  presentation: z.enum(["prayer-guide", "imported-home"]).optional(),
  ...seo,
});
export type Item = z.infer<typeof item>;
export const media = z.object({
  id: key,
  alt: pair,
  credit: text,
  license: text,
  source: link,
});
export type Media = z.infer<typeof media>;
export const colors = {
  green: "#073e30",
  deep: "#052b21",
  gold: "#d8b66b",
  ivory: "#faf7ef",
  header: "#ffffff",
  footer: "#04271e",
  heading: "#073e30",
  ink: "#182c24",
  button: "#d8b66b",
  buttonText: "#052b21",
  border: "#e8dfcb",
  card: "#ffffff",
};
const theme = z.object({
  ...(Object.fromEntries(Object.keys(colors).map((k) => [k, color])) as Record<
    keyof typeof colors,
    typeof color
  >),
  display: z
    .enum([
      "Inter Variable",
      "Fraunces Variable",
      "Arial",
      "Georgia",
      "Tahoma",
      "system-ui",
    ])
    .default("Georgia"),
  font: z.enum([
    "Inter Variable",
    "Fraunces Variable",
    "Arial",
    "Georgia",
    "Tahoma",
    "system-ui",
  ]),
  radius: z.number().int().min(0).max(40),
  spacing: z.number().int().min(16).max(160),
});
export const defaults = {
  ...colors,
  display: "Fraunces Variable" as const,
  font: "Inter Variable" as const,
  radius: 16,
  spacing: 72,
};
const phone = z.string().regex(/^\+[1-9]\d{7,14}$/);
export const settings = z.object({
  ...seo,
  brand: pair,
  tagline: pair,
  consult: pair,
  call: pair,
  footer: pair,
  copyright: pair,
  disclaimer: pair,
  whatsapp: phone,
  telephone: phone,
  greeting: pair,
  email: z.email().or(z.literal("")),
  location: pair,
  floating: z.boolean(),
  bottom: z.boolean(),
  language: z.enum(["en", "ur"]),
  sitemap: z.boolean(),
  nofollow: z.boolean(),
  verification: z.string().regex(/^[\w-]{0,200}$/),
  analytics: z.string().regex(/^(G-[A-Z0-9]{4,20})?$/),
  ads: z.string().regex(/^(AW-\d{5,16})?$/),
  pixel: z.string().regex(/^(\d{5,22})?$/),
});
export const groups = [
  "sections",
  "services",
  "pages",
  "articles",
  "videos",
  "testimonials",
  "menu",
  "footer",
  "social",
  "faqs",
  "steps",
  "highlights",
] as const;
export type Group = (typeof groups)[number];
export const routes = ["pages", "services", "articles"] as const;
const rows = z.array(item).max(150);
export const schema = z.object({
  layoutVersion: z.number().int().optional(),
  studio: studioLayout,
  settings,
  theme,
  media: z.array(media).max(250),
  ...(Object.fromEntries(groups.map((k) => [k, rows])) as Record<
    Group,
    typeof rows
  >),
});
export type Site = z.infer<typeof schema>;
export const documents = (s: Site) => routes.flatMap((k) => s[k]);
export function layoutNodes(s: Site) {
  const flatten = (nodes: import("./layout.ts").LayoutElement[]): import("./layout.ts").LayoutElement[] =>
    nodes.flatMap((node) => [node, ...flatten(node.children)]);
  return [
    ...flatten(s.studio?.header ?? []),
    ...flatten(s.studio?.footer ?? []),
    ...(s.studio?.templates ?? []).flatMap((template) => flatten(template.nodes)),
    ...groups.flatMap((group) => s[group].flatMap((row) => flatten(row.layout ?? []))),
  ];
}
export function used(s: Site) {
  return new Set(
    [
      s.settings.og,
      ...layoutNodes(s).map((node) => node.image),
      ...groups.flatMap((k) =>
        s[k].flatMap((x) => [x.image, x.og, ...x.blocks.map((b) => b.image)]),
      ),
    ].filter(Boolean),
  );
}
export function project(s: Site) {
  const { studio, ...base } = s;
  const out: Site = { ...base, ...(studio && (studio.header !== undefined || studio.footer !== undefined)
    ? { studio: { ...(studio.header !== undefined ? { header: studio.header } : {}),
        ...(studio.footer !== undefined ? { footer: studio.footer } : {}) } } : {}) };
  for (const k of groups) out[k] = s[k].filter((x) => x.visible);
  const hidden = new Set([
    ...s.sections.filter((x) => !x.visible).map((x) => "#" + x.id),
    ...documents(s)
      .filter((x) => !x.visible && x.slug)
      .map((x) => "/" + x.slug),
  ]);
  for (const k of ["menu", "footer"] as const)
    out[k] = out[k].filter((x) => !hidden.has(x.url));
  const refs = used(out);
  out.media = s.media
    .filter((m) => refs.has(m.id))
    .map((m) => ({ ...m, license: "", source: "" }));
  return out;
}
export function incomplete(o: object) {
  return Object.entries(o)
    .filter(
      ([, v]) =>
        v &&
        typeof v === "object" &&
        "en" in v &&
        Boolean(v.en.trim()) !== Boolean(v.ur.trim()),
    )
    .map(([k]) => k);
}
export function problem(s: Site) {
  const seen = new Set([
    "admin",
    "api",
    "media",
    "ur",
    "fallback",
    "404",
    "index",
  ]);
  if (
    !s.settings.brand.en.trim() ||
    !s.settings.call.en.trim() ||
    !s.settings.consult.en.trim()
  )
    return "Complete brand and contact labels";
  if (!s.settings.seoTitle.en.trim() || !s.settings.seoDescription.en.trim())
    return "Complete global SEO";
  if (incomplete(s.settings).length)
    return "Missing settings translation: " + incomplete(s.settings).join(", ");
  const docs = documents(s);
  for (const x of docs) {
    if (!x.slug || seen.has(x.slug))
      return "Missing, reserved or duplicate slug: " + x.slug;
    seen.add(x.slug);
  }
  const destinations = new Set([
    "/",
    ...docs.map((x) => "/" + x.slug),
    ...s.sections.map((x) => "#" + x.id),
  ]);
  for (const k of groups)
    for (const x of s[k]) {
      const name = k + " / " + (x.title.en || x.id);
      if (!x.title.en.trim() || incomplete(x).length)
        return name + ": complete both languages " + incomplete(x).join(", ");
      if (
        (["footer", "menu", "social", "videos"].includes(k) || x.button.en) &&
        !x.url
      )
        return name + ": destination required";
      if (
        (k === "articles" || k === "pages") &&
        !x.description.en.trim() &&
        !x.blocks.length && !x.layout?.length
      )
        return name + ": add content";
      if (k === "services" && !x.image) return name + ": choose a photo";
      for (const b of x.blocks) {
        if (
          incomplete(b).length ||
          (b.type !== "Image" && !b.body.en.trim()) ||
          (b.type === "Image" && !b.image) ||
          (["Button", "Link", "Video"].includes(b.type) && !b.url)
        )
          return name + ": incomplete block";
      }
      for (const url of [x.url, ...x.blocks.map((b) => b.url)])
        if (/^[#/]/.test(url) && !destinations.has(url))
          return name + ": missing destination " + url;
    }
  for (const node of layoutNodes(s)) {
    if (incomplete({ text: node.text }).length) return "Complete layout translation: " + node.id;
    if (node.url && !safeLink(node.url)) return "Invalid layout link: " + node.id;
    if (node.type === "Image" && !node.image) return "Choose layout image: " + node.id;
    if (node.type === "Button" && !node.url) return "Choose layout button destination: " + node.id;
  }
  for (const id of used(s)) {
    const m = s.media.find((m) => m.id === id);
    if (!m?.alt.en.trim() || !m.alt.ur.trim() || !m.license.trim())
      return "Missing image, bilingual alt text or license: " + id;
  }
  return "";
}
export function publicationIssue(site: Site) {
  return problem({ ...project(site), media: site.media });
}
export function replaceImage(site: Site, from: string, to: string) {
  const draft = structuredClone(site);
  if (draft.settings.og === from) draft.settings.og = to;
  for (const node of layoutNodes(draft)) if (node.image === from) node.image = to;
  for (const k of groups)
    for (const x of draft[k]) {
      if (x.image === from) x.image = to;
      if (x.og === from) x.og = to;
      for (const b of x.blocks) if (b.image === from) b.image = to;
    }
  return draft;
}

export function publicPath(site: Pick<Site, "pages" | "articles">, slug: string) {
  return (
    (site.articles.some((x) => x.slug === slug) ||
    site.pages.some((x) => x.category.en && x.slug === slug)
      ? "/guides/"
      : "/") + slug
  );
}
