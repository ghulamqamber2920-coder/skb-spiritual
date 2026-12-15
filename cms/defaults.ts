import data from "./initial.json";
import { schema, defaults } from "./model";
export const initial = schema.parse({ ...data, theme: defaults });

import type { Site } from "./model";
// Upgrade editor drafts only. The server keeps returning the last approved live snapshot.
export function editorDraft(site: Site) {
  if (site.layoutVersion === 2) return site;
  const draft = structuredClone(site);
  const ids = new Set(draft.sections.map((x) => x.id));
  draft.sections = [
    ...initial.sections.map(
      (x) => draft.sections.find((a) => a.id === x.id) ?? x,
    ),
    ...draft.sections.filter(
      (a) => !initial.sections.some((x) => x.id === a.id),
    ),
  ];
  const slugs = new Set(
    [...site.pages, ...site.services, ...site.articles].map((x) => x.slug),
  );
  for (const k of ["pages", "articles", "services"] as const) {
    for (const x of initial[k])
      if (!slugs.has(x.slug) && !draft[k].some((a) => a.id === x.id)) {
        draft[k].push(x);
        slugs.add(x.slug);
      }
  }
  for (const k of ["menu", "footer"] as const) {
    draft[k] = [
      ...initial[k].filter((x) => slugs.has(x.url.slice(1)) || x.url === "/"),
      ...draft[k].filter(
        (a) =>
          !initial[k].some(
            (x) => x.url === a.url || (x.id === a.id && a.url === "#" + a.id),
          ),
      ),
    ];
  }
  if (ids.has("intro") && !ids.has("principles"))
    draft.sections = draft.sections.map((x) =>
      x.id === "intro" && x.title.en === "Our approach"
        ? initial.sections.find((a) => a.id === "intro")!
        : x,
    );
  for (const key of Object.keys(defaults) as (keyof typeof defaults)[]) {
    const legacy: Partial<Record<keyof typeof defaults, string | number>> = {
      font: "Arial",
      display: "Georgia",
      header: "#073e30",
      spacing: 96,
      radius: 10,
    };
    if (draft.theme[key] === legacy[key])
      Object.assign(draft.theme, { [key]: defaults[key] });
  }
  draft.layoutVersion = 2;
  return draft;
}
