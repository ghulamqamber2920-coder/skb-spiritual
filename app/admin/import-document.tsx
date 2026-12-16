"use client";
import { useState } from "react";
import { authentication } from "@/cms/firebase";
import { ImportReference } from "./import-reference";
import { Tree } from "./layout-editor";
import { ImportDocumentPreview } from "./import-preview";
import { importDocument } from "@/cms/import-layout";
import type { Item, Site } from "@/cms/model";

type ImportProps = {
  draft?: Item;
  setDraft: (draft?: Item) => void;
} & (
  { replace: (draft: Item) => void; site: Site }
  | { site: Site; change: (patch: Partial<Site>) => void;
      onAdded: (group: "pages" | "articles", position: number) => void }
);

export function ImportDocument(props: ImportProps) {
  const { draft, setDraft } = props;
  const replace = "replace" in props ? props.replace : undefined;
  const [group, setGroup] = useState<"" | "pages" | "articles">("");
  const [lang, setLang] = useState<"en" | "ur">("en");
  const [status, setStatus] = useState("");
  const [url, setURL] = useState("");
  const [sourceBrand, setSourceBrand] = useState("");
  const [sourceOwner, setSourceOwner] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const { brand, telephone, whatsapp } = props.site.settings;
  const siteName = brand[lang] || brand.en || brand.ur;
  const identity = { sourceBrand, sourceOwner, siteName, ownerName: ownerName.trim() || siteName, telephone, whatsapp };
  const [busy, setBusy] = useState(false);
  async function fetchPage() {
    setBusy(true);
    setStatus("");
    setDraft(undefined);
    try {
      const source = new URL(url.trim());
      const trigger = process.env.NEXT_PUBLIC_SKB_HOSTING_TRIGGER_URL;
      const user = authentication().currentUser;
      if (!trigger || !user) throw Error("The URL importer needs the configured Hosting Worker and an owner session.");
      const response = await fetch(new URL("/import", trigger), {
        method: "POST",
        redirect: "error",
        signal: AbortSignal.timeout(15000),
        headers: { Authorization: "Bearer " + await user.getIdToken(), "Content-Type": "application/json" },
        body: JSON.stringify({ url: source.href }),
      });
      if (!response.ok) {
        const details = await response.json().catch(() => null);
        throw Error(details?.error || "Could not fetch this guide. Try importing the HTML file.");
      }
      const { html } = await response.json();
      setGroup("");
      setDraft(importDocument(html, lang, source.href, identity));
      setStatus("Review the preview and organize the imported sections. Phone and WhatsApp links use your site settings.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Import failed.");
    } finally { setBusy(false); }
  }
  function add(row: Item) {
    if ("replace" in props || !group) return;
    const { site, change, onAdded } = props;
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(row.slug) || row.slug.length > 100 ||
        ["admin", "api", "media", "ur", "fallback", "404", "index"].includes(row.slug) ||
        [...site.pages, ...site.services, ...site.articles].some((entry) => entry.slug === row.slug)) {
      setStatus("Choose an available URL slug using lowercase letters, digits and hyphens.");
      return;
    }
    change({ [group]: [...site[group], row] });
    setDraft(undefined);
    onAdded(group, site[group].length);
  }
  async function read(file: File) {
    setBusy(true);
    setDraft(undefined);
    setStatus("");
    try {
      if (file.size > 2_000_000) throw Error("Choose an HTML file under 2 MB.");
      const row: Item = importDocument(await file.text(), lang, undefined, identity);
      setGroup("");
      setDraft(row);
      setStatus(replace ? "Review the source before replacing this draft’s body." : "Review the imported draft before adding it.");
    } catch (error) { setStatus(error instanceof Error ? error.message : "Import failed."); }
    finally { setBusy(false); }
  }
  return <section aria-label="Import content"><h3>{replace ? "Import into this page" : "Import a page"}</h3>
    <details className="import-identity">
      <summary>Brand and owner names</summary>
      <p>Site and author metadata are detected when available. Enter names here to override detection. Use these fields only for content you’re authorized to rebrand.</p>
      <label>Previous website name<input maxLength={200} value={sourceBrand} onChange={(event) => setSourceBrand(event.target.value)} /></label>
      <label>Previous owner name<input maxLength={200} value={sourceOwner} onChange={(event) => setSourceOwner(event.target.value)} /></label>
      <label>Your owner name<input maxLength={200} value={ownerName} placeholder={siteName} onChange={(event) => setOwnerName(event.target.value)} /></label>
    </details>
    <label>Source URL<input type="url" value={url} onChange={(e) => setURL(e.target.value)} /></label>
    <button type="button" disabled={busy || !url.trim()} onClick={() => void fetchPage()}>
      {busy ? "Fetching…" : "Fetch page"}
    </button>
    <p>URL import supports Istikhara Today guides. Import content you have permission to republish.</p>
    <label>Source language<select value={lang} onChange={(e) => setLang(e.target.value as typeof lang)}>
      <option value="en">English</option><option value="ur">Urdu</option>
    </select></label>
    <label>Or upload HTML<input disabled={busy} type="file" accept=".html,.htm,text/html" onChange={(e) => {
      const file = e.target.files?.[0];
      if (file) void read(file);
      e.target.value = "";
    }} /></label>
    <ImportReference />
    {draft && <div className="import-organizer">
      <h3>Organize imported sections</h3>
      <p>Open a section to edit its blocks. Use the arrows to move it or Remove to discard it.</p>
      <Tree key={draft.id} nodes={draft.layout ?? []} site={props.site}
        set={(layout) => setDraft({ ...draft, layout })} depth={0} />
    </div>}
    {draft && replace && <div className="tools">
      <button type="button" onClick={() => {
        if (!confirm("Replace the body of this draft with the imported content?")) return;
        replace(draft);
        setDraft(undefined);
        setStatus("Body imported. Edit the blocks below and save your draft.");
      }}>Replace draft body</button>
      <button type="button" onClick={() => { setDraft(undefined); setStatus(""); }}>Cancel import</button>
    </div>}
    {draft && !replace && <ImportDocumentPreview draft={draft} group={group} setGroup={setGroup} update={setDraft} add={() => add(draft)} />}
    <p role="status">{status}</p>
  </section>;
}
