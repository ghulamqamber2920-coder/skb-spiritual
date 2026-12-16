"use client";
import { Both } from "./fields";
import type { Item } from "@/cms/model";

export function ImportDocumentPreview({ draft, group, update, add }: {
  draft: Item; group: "pages" | "articles"; update: (row: Item) => void; add: () => void;
}) {
  return <section>
    <Both name="Title" value={draft.title} set={(title) => update({ ...draft, title })} />
    <label>New address {group === "articles" ? "/guides/" : "/"}
      <input maxLength={100} value={draft.slug} onChange={(event) => update({ ...draft, slug: event.target.value })} />
    </label>
    {draft.layout?.map((element, index) => <Both key={element.id} name={element.type + " " + (index + 1)} value={element.text}
      set={(text) => update({ ...draft, layout: draft.layout?.map((row) => row.id === element.id ? { ...row, text } : row) })} />)}
    <button type="button" onClick={add}>Add hidden draft</button>
  </section>;
}
