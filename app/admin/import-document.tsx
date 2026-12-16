"use client";
import { useState } from "react";
import { authentication } from "@/cms/firebase";
import { ImportDocumentPreview } from "./import-preview";
import { importDocument } from "@/cms/import-layout";
import type { Item, Site } from "@/cms/model";

type ImportProps = {
  draft?: Item;
  setDraft: (draft?: Item) => void;
} & (
  { replace: (draft: Item) => void }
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
      setDraft(importDocument(html, lang, source.href));
      setStatus("Review the imported text and links. Add any missing images in the visual builder.");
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
      const row: Item = importDocument(await file.text(), lang);
      setGroup("");
      setDraft(row);
      setStatus(replace ? "Review the source before replacing this draft’s body." : "Review the imported draft before adding it.");
    } catch (error) { setStatus(error instanceof Error ? error.message : "Import failed."); }
    finally { setBusy(false); }
  }
  return <section aria-label="Import content"><h3>{replace ? "Import into this page" : "Import a page"}</h3>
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
    {draft && replace && <div className="tools">
      <p>Ready to import: {draft.title[lang]} · {draft.layout?.length ?? 0} blocks</p>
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
