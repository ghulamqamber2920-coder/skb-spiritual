"use client";
import { Both } from "./fields";
import { publicPath, type Item } from "@/cms/model";

type Placement = "" | "pages" | "articles";

export function ImportDocumentPreview({ draft, group, setGroup, update, add }: {
  draft: Item; group: Placement; setGroup: (group: Placement) => void; update: (row: Item) => void; add: () => void;
}) {
  const destination = group && publicPath({
    pages: group === "pages" ? [draft] : [],
    articles: group === "articles" ? [draft] : [],
  }, draft.slug);
  return <section>
    <h3>Placement and URL</h3>
    <label>Where should this go?
      <select required value={group} onChange={(event) => setGroup(event.target.value as Placement)}>
        <option value="">Choose a destination</option>
        <option value="articles">Blog article · Articles &amp; blog</option>
        <option value="pages">Standalone page · Page manager</option>
      </select>
    </label>
    {group === "articles" && <p>Uses /guides/ and appears in the Guides listing after publication.</p>}
    {group === "pages" && <p>Uses a top-level address. Add a navigation link separately if you want it in the menu.</p>}
    <Both name="Title" value={draft.title} set={(title) => update({ ...draft, title })} />
    <label>URL slug (editable)
      <input maxLength={100} value={draft.slug} onChange={(event) => update({ ...draft, slug: event.target.value })} />
    </label>
    <p aria-live="polite">{destination && draft.slug ? "Published address: https://rohanischolar.org" + destination : "Choose a destination and enter a slug to preview the address."}</p>
    {draft.layout?.map((element, index) => <Both key={element.id} name={element.type + " " + (index + 1)} value={element.text}
      set={(text) => update({ ...draft, layout: draft.layout?.map((row) => row.id === element.id ? { ...row, text } : row) })} />)}
    <button type="button" disabled={!group || !draft.slug.trim()} onClick={add}>Add hidden draft</button>
  </section>;
}
