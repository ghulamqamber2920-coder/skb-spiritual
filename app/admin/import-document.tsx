"use client";
import { useState } from "react";
import { importDocument } from "@/cms/import-layout";
import type { Item, Site } from "@/cms/model";

export function ImportDocument({ site, change }: { site: Site; change: (patch: Partial<Site>) => void }) {
  const [group, setGroup] = useState<"pages" | "articles">("pages");
  const [lang, setLang] = useState<"en" | "ur">("en");
  const [status, setStatus] = useState("");
  async function read(file: File) {
    try {
      if (file.size > 2_000_000) throw Error("Choose an HTML file under 2 MB.");
      const row: Item = importDocument(await file.text(), lang);
      change({ [group]: [...site[group], row] });
      setStatus("Imported as a hidden draft. Complete translations and add media before publishing.");
    } catch (error) { setStatus(error instanceof Error ? error.message : "Import failed."); }
  }
  return <section><h2>Import an authorized HTML page</h2>
    <label>Destination<select value={group} onChange={(e) => setGroup(e.target.value as typeof group)}>
      <option value="pages">Page</option><option value="articles">Blog article</option>
    </select></label>
    <label>Source language<select value={lang} onChange={(e) => setLang(e.target.value as typeof lang)}>
      <option value="en">English</option><option value="ur">Urdu</option>
    </select></label>
    <input type="file" accept=".html,.htm,text/html" onChange={(e) => {
      const file = e.target.files?.[0];
      if (file) void read(file);
      e.target.value = "";
    }} />
    <p role="status">{status}</p>
  </section>;
}
