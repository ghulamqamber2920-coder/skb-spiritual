"use client";

import { useState } from "react";
import { ArchivePreview } from "./archive-preview";
import { authentication } from "@/cms/firebase";
import { importWebsite, type ScanResult } from "@/cms/import-site";
import { bi, colors, schema, type Site } from "@/cms/model";

export function SiteImport({ onCreate }: { onCreate: (site: Site) => void }) {
  const [status, setStatus] = useState("");
  const [mode, setMode] = useState<"original" | "zip" | "url">("original");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<ScanResult>();

  async function scan(data: FormData) {
    setBusy(true);
    setResult(undefined);
    try {
      const get = (key: string) => String(data.get(key) || "").trim();
      const brand = bi(get("name"), get("urdu"));
      const contacts = { telephone: get("phone"), whatsapp: get("whatsapp") };
      if (mode === "zip") {
        const archive = data.get("archive");
        if (!(archive instanceof File) || !archive.size) throw Error("Choose a website ZIP.");
        setStatus("Reading the website archive…");
        const { readWebsiteArchive } = await import("@/cms/import-archive");
        const { pages, omitted, origin } = await readWebsiteArchive(archive);
        const destination = await importWebsite(origin, brand, contacts, async (url) => {
          const path = new URL(url).pathname.replace(/\/$/, "") || "/";
          const html = pages.get(path);
          if (!html) throw Error("This page was not found in the ZIP.");
          return html;
        }, setStatus, {
          paths: [...pages.keys()], sourceBrand: get("old-brand"), sourceOwner: get("old-owner"), ownerName: get("owner"),
        });
        if (omitted) destination.skipped.push(omitted + " HTML files exceeded the archive limits.");
        setResult(destination);
        setStatus("ZIP read successfully. Review the pages and choose your colors before opening the demo.");
        return;
      }
      const trigger = process.env.NEXT_PUBLIC_SKB_HOSTING_TRIGGER_URL;
      const user = authentication().currentUser;
      if (!trigger || !user) throw Error("The import Worker and an owner session are required.");
      const token = await user.getIdToken();
      const source = new URL(get("source"));
      if (!["https://istikharatoday.com", "https://rohanischolar.org", "https://skb-spiritual.web.app"].includes(source.origin))
        throw Error("Choose a supported HTTPS source.");
      const scanResult = await importWebsite(source.href, brand, contacts, async (url) => {
        const response = await fetch(new URL("/site-page", trigger), {
          method: "POST", redirect: "error", signal: AbortSignal.timeout(15000),
          headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
          body: JSON.stringify({ url }),
        });
        const payload = await response.json().catch(() => null);
        if (!response.ok || typeof payload?.html !== "string")
          throw Error(payload?.error || "The import service returned " + response.status + ".");
        return payload.html;
      }, setStatus);
      setResult(scanResult);
      setStatus("Scan complete. Review the results before creating your demo.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "The scan failed.");
    } finally { setBusy(false); }
  }

  return <section className="site-import-flow">
    <h2>Import a website</h2>
    <p>Create a private draft from a website you have permission to reuse.</p>
    <p className="import-cleanup-note">Source scripts, SEO tags, trackers and site copyright footers are excluded. Set your own SEO and tracking IDs in the demo’s settings.</p>
    <div className="tools" role="group" aria-label="Import source">
      <button type="button" disabled={busy} aria-pressed={mode === "original"} onClick={() => { setMode("original"); setResult(undefined); setStatus(""); }}>Preview original ZIP layout</button>
      <button type="button" disabled={busy} aria-pressed={mode === "zip"} onClick={() => { setMode("zip"); setResult(undefined); setStatus(""); }}>Rebuild ZIP as Studio blocks</button>
      <button type="button" disabled={busy} aria-pressed={mode === "url"} onClick={() => { setMode("url"); setResult(undefined); setStatus(""); }}>Scan URL</button>
    </div>
    {mode === "original" ? <ArchivePreview /> : <>
    <form onSubmit={(event) => {
      event.preventDefault();
      void scan(new FormData(event.currentTarget));
    }}>
      <fieldset disabled={busy}>
        <legend>1. Contact details and branding</legend>
        <div className="site-import-fields">
          <label>Your phone<input required type="tel" name="phone" placeholder="+923001234567" pattern="[+][1-9][0-9]{7,14}" /></label>
          <label>Your WhatsApp<input required type="tel" name="whatsapp" placeholder="+923001234567" pattern="[+][1-9][0-9]{7,14}" /></label>
          <label>New website name<input required name="name" defaultValue="Rohani Scholar Syed" maxLength={100} /></label>
          <label>Urdu name<input required name="urdu" defaultValue="روحانی سکالر سید" dir="rtl" maxLength={100} /></label>
          {mode === "zip" && <>
            <label>Previous website name (optional)<input name="old-brand" maxLength={200} /></label>
            <label>Previous owner name (optional)<input name="old-owner" maxLength={200} /></label>
            <label>Your owner name (optional)<input name="owner" maxLength={200} /></label>
          </>}
        </div>
      </fieldset>
      <fieldset disabled={busy}>
        <legend>2. Website source</legend>
        {mode === "zip"
          ? <label>HTTrack website ZIP<input required type="file" accept=".zip,application/zip" name="archive" /></label>
          : <label>Supported website URL<input required type="url" name="source" /></label>}
        <small>Imports up to 20 pages into an editable demo. ZIP import reads HTML and rebuilds the layout using Studio components.</small>
        <button type="submit" className="publish">{busy ? "Importing…" : mode === "zip" ? "Read website ZIP" : "Scan website"}</button>
      </fieldset>
    </form>
    <p role="status">{status}</p>
    {result && <>
      <fieldset>
        <legend>3. Colors, fonts and review</legend>
        <div className="site-import-fields site-import-colors">
          {(Object.keys(colors) as (keyof typeof colors)[]).map((key) => (
            <label key={key}>{({ green: "Primary", deep: "Deep accent", gold: "Highlight", ivory: "Page background", ink: "Body text", buttonText: "Button text" } as Partial<Record<keyof typeof colors, string>>)[key] || key}
              <input type="color" value={result.site.theme[key]} onChange={(event) => {
                const value = event.target.value;
                setResult((current) => current && { ...current, site: {
                  ...current.site, theme: { ...current.site.theme, [key]: value },
                } });
              }} />
            </label>
          ))}
          {(["display", "font"] as const).map((key) => <label key={key}>
            {key === "display" ? "Heading font" : "Body font"}
            <select value={result.site.theme[key]} onChange={(event) => {
              const value = event.target.value as Site["theme"][typeof key];
              setResult((current) => current && { ...current, site: {
                ...current.site, theme: { ...current.site.theme, [key]: value },
              } });
            }}>
              {["Inter Variable", "Fraunces Variable", "Arial", "Georgia", "Tahoma", "system-ui"].map((font) => <option key={font}>{font}</option>)}
            </select>
          </label>)}
        </div>
      </fieldset>
      <details open><summary>{result.imported.length} imported</summary>
        <ul>{result.imported.map((url) => <li key={url}>{url}</li>)}</ul>
      </details>
      {!!result.skipped.length && <details><summary>{result.skipped.length} skipped</summary>
        <ul>{result.skipped.map((entry) => <li key={entry}>{entry}</li>)}</ul>
      </details>}
      {!!result.remaining && <p>{result.remaining} discovered addresses were beyond the scan limit.</p>}
      <button type="button" onClick={() => {
        try { onCreate(schema.parse(result.site)); }
        catch (error) { setStatus(error instanceof Error ? error.message : "Could not save the demo."); }
      }}>Create editable demo</button>
    </>}
    </>}
  </section>;
}
