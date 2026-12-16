"use client";

import { useState } from "react";
import { authentication } from "@/cms/firebase";
import { importWebsite, type ScanResult } from "@/cms/import-site";
import { bi, type Site } from "@/cms/model";

export function SiteImport({ onCreate }: { onCreate: (site: Site) => void }) {
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<ScanResult>();

  async function scan(data: FormData) {
    setBusy(true);
    setResult(undefined);
    try {
      const trigger = process.env.NEXT_PUBLIC_SKB_HOSTING_TRIGGER_URL;
      const user = authentication().currentUser;
      if (!trigger || !user) throw Error("The import Worker and an owner session are required.");
      const token = await user.getIdToken();
      const get = (key: string) => String(data.get(key) || "").trim();
      const source = new URL(get("source"));
      if (!["https://istikharatoday.com", "https://rohanischolar.org", "https://skb-spiritual.web.app"].includes(source.origin))
        throw Error("Choose a supported HTTPS source.");
      const scanResult = await importWebsite(source.href, bi(get("name"), get("urdu")), {
        telephone: get("phone"), whatsapp: get("whatsapp"),
      }, async (url) => {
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

  return <section>
    <h2>Import a website</h2>
    <p>Scan up to 20 English pages from Rohani Scholar Syed or Istikhara Today. Use sources you have permission to reuse. Review and edit the result in a browser-only demo.</p>
    <form onSubmit={(event) => {
      event.preventDefault();
      void scan(new FormData(event.currentTarget));
    }}>
      <fieldset disabled={busy}>
        <label>Website URL<input required type="url" name="source" /></label>
        <label>New website name<input required name="name" maxLength={100} /></label>
        <label>Urdu name<input required name="urdu" dir="rtl" maxLength={100} /></label>
        <label>Phone with country code<input required type="tel" name="phone" pattern="[+][1-9][0-9]{7,14}" /></label>
        <label>WhatsApp with country code<input required type="tel" name="whatsapp" pattern="[+][1-9][0-9]{7,14}" /></label>
        <button type="submit">{busy ? "Scanning…" : "Scan website"}</button>
      </fieldset>
    </form>
    <p role="status">{status}</p>
    {result && <>
      <details open><summary>{result.imported.length} imported</summary>
        <ul>{result.imported.map((url) => <li key={url}>{url}</li>)}</ul>
      </details>
      {!!result.skipped.length && <details><summary>{result.skipped.length} skipped</summary>
        <ul>{result.skipped.map((entry) => <li key={entry}>{entry}</li>)}</ul>
      </details>}
      {!!result.remaining && <p>{result.remaining} discovered addresses were beyond the scan limit.</p>}
      <button type="button" onClick={() => {
        try { onCreate(result.site); }
        catch (error) { setStatus(error instanceof Error ? error.message : "Could not save the demo."); }
      }}>Create editable demo</button>
    </>}
  </section>;
}
