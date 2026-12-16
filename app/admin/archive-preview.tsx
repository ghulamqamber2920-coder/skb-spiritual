"use client";

import { useEffect, useRef, useState } from "react";
import { cleanImportedText, type ImportIdentity } from "@/cms/import-identity";
import { openArchivePreview } from "@/cms/archive-preview";

type Archive = Awaited<ReturnType<typeof openArchivePreview>>;

export function ArchivePreview() {
  const archive = useRef<Archive | undefined>(undefined);
  const iframe = useRef<HTMLIFrameElement>(null);
  const brand = useRef<ImportIdentity | undefined>(undefined);
  const edits = useRef(new Map<string, string>());
  const photos = useRef<string[]>([]);
  const [pages, setPages] = useState<string[]>([]);
  const [page, setPage] = useState("");
  const [source, setSource] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [selected, select] = useState<HTMLElement>();
  const [fullscreen, setFullscreen] = useState(false);
  const [editing, setEditing] = useState(true);

  useEffect(() => () => {
    archive.current?.dispose();
    photos.current.forEach((url) => URL.revokeObjectURL(url));
  }, []);

  function remember() {
    const doc = iframe.current?.contentDocument;
    if (!doc || !page) return;
    doc.querySelectorAll("[contenteditable], [data-studio-selected]").forEach((node) => {
      node.removeAttribute("contenteditable");
      node.removeAttribute("data-studio-selected");
    });
    edits.current.set(page, "<!doctype html>" + doc.documentElement.outerHTML);
  }

  function view(next: string) {
    if (next === page) return;
    remember();
    select(undefined);
    setSource(edits.current.get(next) ?? archive.current?.render(next) ?? "");
    setPage(next);
  }

  async function load(file: File) {
    setBusy(true);
    setStatus("Opening the ZIP…");
    try {
      const next = await openArchivePreview(file);
      let first: string;
      try { first = next.render(next.pages[0]); }
      catch (error) { next.dispose(); throw error; }
      archive.current?.dispose();
      photos.current.forEach((url) => URL.revokeObjectURL(url));
      photos.current = [];
      archive.current = next;
      edits.current.clear();
      select(undefined);
      setPages(next.pages);
      setPage(next.pages[0]);
      setSource(first);
      setStatus(next.pages.length + " archived pages available");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "The ZIP could not be opened.");
    } finally { setBusy(false); }
  }

  function applyIdentity(doc: Document, identity: ImportIdentity) {
    const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (node.parentElement?.closest("style,textarea")) continue;
      node.textContent = cleanImportedText(node.textContent || "", identity);
    }
    doc.querySelectorAll("[data-archive-contact]").forEach((node) => {
      const whatsapp = node.getAttribute("data-archive-contact") === "whatsapp";
      node.setAttribute("aria-label", whatsapp ? "WhatsApp " + identity.whatsapp : "Call " + identity.telephone);
    });
    doc.title = cleanImportedText(doc.title || "", identity);
  }

  function attach() {
    const doc = iframe.current?.contentDocument;
    if (!doc) return;
    if (brand.current && !edits.current.has(page)) applyIdentity(doc, brand.current);
    const marker = doc.createElement("style");
    marker.textContent = "[data-studio-selected]{outline:2px solid #b38d40;outline-offset:3px}";
    doc.head.append(marker);
    doc.addEventListener("submit", (event) => event.preventDefault(), true);
    doc.addEventListener("click", (event) => {
      const target = event.target as HTMLElement;
      if (!target.closest) return;
      const link = target.closest("a");
      if (link) event.preventDefault();
      if (doc.body.dataset.studioMode === "browse") {
        const next = link?.getAttribute("data-archive-page");
        if (next) view(next);
        const anchor = link?.getAttribute("data-archive-anchor");
        if (anchor) doc.getElementById(anchor)?.scrollIntoView();
        return;
      }
      const block = target.closest<HTMLElement>("img,h1,h2,h3,h4,h5,h6,p,li,a,button,summary,section");
      if (!block || block.isContentEditable) return;
      event.preventDefault();
      doc.querySelectorAll("[data-studio-selected]").forEach((node) => node.removeAttribute("data-studio-selected"));
      block.setAttribute("data-studio-selected", "");
      select(block);
      if (block.tagName === "IMG" || block.tagName === "SECTION" || block.querySelector("img")) return;
      block.contentEditable = "plaintext-only";
      block.focus();
      block.addEventListener("blur", () => block.removeAttribute("contenteditable"), { once: true });
    }, true);
    doc.body.dataset.studioMode = editing ? "edit" : "browse";
  }

  return <section className={fullscreen ? "archive-studio archive-studio-fullscreen" : "archive-studio"}>
    <h2>Preview original ZIP layout</h2>
    <p>Open the archived pages with their saved styles and assets. Edits stay in this preview session.</p>
    <label>Website ZIP<input type="file" accept=".zip,application/zip" disabled={busy} onChange={(event) => {
      const file = event.target.files?.[0];
      event.target.value = "";
      if (file) void load(file);
    }} /></label>
    <p role="status">{status}</p>
    {!!source && <>
      <details>
        <summary>Replace names and contact numbers in the preview</summary>
        <form onSubmit={(event) => {
          event.preventDefault();
          const fields = new FormData(event.currentTarget);
          const read = (name: string) => String(fields.get(name) || "").trim();
          const identity = {
            sourceBrand: read("old-brand"), sourceOwner: read("old-owner"), siteName: read("brand"),
            ownerName: read("owner") || read("brand"), telephone: read("phone"), whatsapp: read("whatsapp"),
          };
          brand.current = identity;
          const doc = iframe.current?.contentDocument;
          if (doc) applyIdentity(doc, identity);
          for (const [name, html] of edits.current) {
            const saved = new DOMParser().parseFromString(html, "text/html");
            applyIdentity(saved, identity);
            edits.current.set(name, "<!doctype html>" + saved.documentElement.outerHTML);
          }
          setStatus("Replacement names and numbers applied in the preview.");
        }}>
          <div className="site-import-fields">
            <label>Previous website name<input name="old-brand" /></label>
            <label>Previous owner name<input name="old-owner" /></label>
            <label>Your website name<input name="brand" required defaultValue="Rohani Scholar Syed" /></label>
            <label>Your owner name<input name="owner" /></label>
            <label>Your phone<input name="phone" required type="tel" pattern="[+][1-9][0-9]{7,14}" /></label>
            <label>Your WhatsApp<input name="whatsapp" required type="tel" pattern="[+][1-9][0-9]{7,14}" /></label>
          </div>
          <button type="submit">Apply to preview</button>
        </form>
      </details>
      <div className="tools archive-preview-tools">
        <button type="button" onClick={() => setFullscreen(!fullscreen)}>{fullscreen ? "Close full screen" : "Full screen"}</button>
        <label>Archived page<select value={page} onChange={(event) => view(event.target.value)}>
          {pages.map((name) => <option key={name} value={name}>{name.slice(archive.current?.root.length || 0)}</option>)}
        </select></label>
        <button type="button" aria-pressed={editing} onClick={() => {
          const doc = iframe.current?.contentDocument;
          if (doc?.body) doc.body.dataset.studioMode = editing ? "browse" : "edit";
          if (editing) {
            doc?.querySelectorAll("[contenteditable], [data-studio-selected]").forEach((node) => {
              node.removeAttribute("contenteditable");
              node.removeAttribute("data-studio-selected");
            });
            select(undefined);
          }
          setEditing(!editing);
        }}>{editing ? "Switch to browsing" : "Switch to editing"}</button>
        {selected?.tagName === "IMG" && <label>Replace photo<input type="file" accept="image/png,image/jpeg,image/webp,image/avif" onChange={(event) => {
          const file = event.target.files?.[0];
          if (!file || !/^image\/(png|jpeg|webp|avif)$/.test(file.type) || file.size > 12 * 1024 * 1024) return;
          const url = URL.createObjectURL(file);
          photos.current.push(url);
          selected.setAttribute("src", url);
        }} /></label>}
        {selected && <button type="button" onClick={() => {
          if (confirm("Remove this element from the preview?")) { selected.remove(); select(undefined); }
        }}>Remove selected</button>}
        {selected && <label>Background<input type="color" defaultValue="#ffffff" onChange={(event) => {
          selected.style.backgroundColor = event.target.value;
        }} /></label>}
      </div>
      <iframe ref={iframe} title="Original website archive preview" sandbox="allow-same-origin" srcDoc={source} onLoad={attach} />
    </>}
  </section>;
}
