"use client";
import { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { layout, newElement, type LayoutElement } from "@/cms/layout";
import { Both, Pick } from "./fields";
import Website from "@/cms/website";
import { Site, Item, project, routes } from "@/cms/model";
function editNodes(nodes: LayoutElement[], id: string, edit: (node: LayoutElement) => LayoutElement[]): LayoutElement[] {
  return nodes.flatMap((node) => node.id === id ? edit(node) :
    node.children.length ? [{ ...node, children: editNodes(node.children, id, edit) }] : [node]);
}

function moveBlock(nodes: LayoutElement[], id: string, direction: -1 | 1): LayoutElement[] {
  const index = nodes.findIndex((node) => node.id === id);
  if (index < 0) return nodes.map((node) => node.children.length
    ? { ...node, children: moveBlock(node.children, id, direction) } : node);
  const next = index + direction;
  if (next < 0 || next >= nodes.length) return nodes;
  const reordered = [...nodes];
  [reordered[index], reordered[next]] = [reordered[next], reordered[index]];
  return reordered;
}

function findBlock(nodes: LayoutElement[], id: string): LayoutElement | undefined {
  for (const node of nodes) {
    if (node.id === id) return node;
    const match = findBlock(node.children, id);
    if (match) return match;
  }
}

export function Preview({
  site,
  page,
  year,
  selectedBlock,
  onSelectBlock,
  onEditLayout,
  onEditPage,
  homepageLayout,
}: {
  site: Site;
  page?: Item;
  year: number;
  selectedBlock?: string;
  onSelectBlock?: (id: string) => void;
  onEditLayout?: (nodes: LayoutElement[]) => void;
  onEditPage?: (patch: Partial<Item>) => void;
  homepageLayout?: LayoutElement[];
}) {
  const [lang, language] = useState(site.settings.language);
  const [width, size] = useState(1280);
  const [fullscreen, expand] = useState(false);
  const [scale, zoom] = useState(1);
  const [body, mount] = useState<HTMLElement>();
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = box.current;
    if (!node) return;
    const update = () => zoom(Math.min(1, node.clientWidth / width));
    update();
    const observer = new ResizeObserver(update);
    observer.observe(node);
    return () => observer.disconnect();
  }, [width, fullscreen]);
  useEffect(() => {
    if (!fullscreen) return;
    const key = (event: KeyboardEvent) => {
      if (event.key === "Escape") expand(false);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [fullscreen]);
  const group = page && routes.find((key) => site[key].some((row) => row.id === page.id));
  const visibleSite = page && group
    ? { ...site, [group]: site[group].map((row) => row.id === page.id ? { ...page, visible: true } : row) }
    : site;
  const nodes = page?.layout ?? homepageLayout;
  const active = nodes && selectedBlock ? findBlock(nodes, selectedBlock) : undefined;
  const [basics, showBasics] = useState(false);
  const [editError, setEditError] = useState("");
  function apply(edit: (node: LayoutElement) => LayoutElement[]) {
    if (!nodes || !active || !onEditLayout) return false;
    const updated = layout.safeParse(editNodes(nodes, active.id, edit));
    if (!updated.success) {
      setEditError("This change exceeds the page layout limits.");
      return false;
    }
    setEditError("");
    onEditLayout(updated.data);
    return true;
  }
  return (
    <div className={fullscreen ? "preview preview-fullscreen" : "preview"}>
      <div className="preview-heading">
        <div><strong>Live draft preview</strong><small>{site.settings.brand[lang] || site.settings.brand.en} · {page ? page.title[lang] || page.title.en || "Untitled page" : lang === "ur" ? "مرکزی صفحہ" : "Homepage"}</small></div>
        <button type="button" onClick={() => expand(!fullscreen)}>
          {fullscreen ? "Close full screen" : "Full screen"}
        </button>
      </div>
      <details className="preview-view-settings">
        <summary>Preview settings</summary>
        <div className="preview-settings-fields">
          <label>Screen size<select value={width} onChange={(event) => size(Number(event.target.value))}>
            <option value={1280}>Desktop</option><option value={820}>Tablet</option><option value={390}>Mobile</option>
          </select></label>
          <label>Language<select value={lang} onChange={(event) => language(event.target.value === "ur" ? "ur" : "en")}>
            <option value="en">English</option><option value="ur">Urdu</option>
          </select></label>
        </div>
      </details>
      <div className="preview-browser-label">Draft preview · {onSelectBlock && "Click a block to edit · "}{width === 1280 ? "Desktop" : width === 820 ? "Tablet" : "Mobile"}</div>
      {page && onEditPage && <div className="preview-page-fields">
        <button type="button" aria-expanded={basics} onClick={() => showBasics(!basics)}>Heading, description &amp; featured photo</button>
        {basics && <section className="preview-block-editor" aria-label="Edit page details">
          <Both name="Page title" value={page.title} set={(title) => onEditPage({ title })} />
          <Both name="Displayed heading" value={page.extra} set={(extra) => onEditPage({ extra })} />
          <Both name="Description" value={page.description} set={(description) => onEditPage({ description })} />
          {page.layout === undefined && <Pick site={site} name="Featured photo" value={page.image} set={(image) => onEditPage({ image })} />}
        </section>}
      </div>}
      {active && onEditLayout && <section className="preview-block-editor" aria-label="Edit selected block">
        <div className="tools">
          <strong>{active.type === "Container" ? "Edit section" : "Edit " + active.type.toLowerCase()}</strong>
          <button type="button" onClick={() => { if (nodes) onEditLayout(moveBlock(nodes, active.id, -1)); }}>Move up</button>
          <button type="button" onClick={() => { if (nodes) onEditLayout(moveBlock(nodes, active.id, 1)); }}>Move down</button>
          <button type="button" onClick={() => {
            if (confirm("Remove this block from the draft?") && apply(() => [])) onSelectBlock?.("");
          }}>Remove</button>
          <button type="button" onClick={() => { setEditError(""); onSelectBlock?.(""); }}>Done</button>
        </div>
        {["Heading", "Text", "Button", "Popup", "List", "FAQ"].includes(active.type) &&
          <Both name="Block text" value={active.text} set={(text) => apply((node) => [{ ...node, text }])} />}
        {active.type === "Image" ? <Pick site={site} name="Replace photo" value={active.image}
          set={(image) => apply((node) => [{ ...node, image }])} />
          : <Pick site={site} name="Add photo from media library" value="" set={(image) => {
            if (!image) return;
            const photo = { ...newElement("Image"), image };
            if (apply((node) => node.type === "Container"
              ? [{ ...node, children: [...node.children, photo] }]
              : [node, photo])) onSelectBlock?.(photo.id);
          }} />}
        <label>Block background
          <input type="color" value={active.background || site.theme.ivory}
            onChange={(event) => apply((node) => [{ ...node, background: event.target.value }])} />
        </label>
        {editError && <p role="alert">{editError}</p>}
      </section>}
      <div ref={box} className="viewport" data-device={width}>
        <iframe
          title="Draft preview"
          srcDoc="<!doctype html><html><head></head><body></body></html>"
          style={{
            width,
            height: (fullscreen ? 850 : 720) / scale,
            transform: "scale(" + scale + ")",
            transformOrigin: "top left",
            maxWidth: "none",
          }}
          onLoad={(e) => {
            const doc = e.currentTarget.contentDocument;
            if (!doc) return;
            document
              .querySelectorAll('style,link[rel="stylesheet"]')
              .forEach((n) => doc.head.append(n.cloneNode(true)));
            doc.addEventListener("click", (event) => {
              if ((event.target as HTMLElement).closest("a"))
                event.preventDefault();
            });
            mount(doc.body);
          }}
        />
        {body &&
          createPortal(
            <div className={onSelectBlock ? "layout-preview-editor" : undefined}
              onClickCapture={(event) => {
                const target = event.target as HTMLElement;
                if (onEditPage && target.closest?.("[data-preview-page-copy]")) {
                  showBasics(true);
                  onSelectBlock?.("");
                  return;
                }
                if (!onSelectBlock) return;
                const id = (event.target as HTMLElement).closest?.("[data-layout-id]")?.getAttribute("data-layout-id");
                if (!id || target.isContentEditable) return;
                event.preventDefault();
                event.stopPropagation();
                onSelectBlock(id);
                setEditError("");
                const node = nodes && findBlock(nodes, id);
                const copy = target.closest<HTMLElement>("h2, p, a");
                if (!node || !copy || !onEditLayout || !["Heading", "Text", "Button"].includes(node.type)) return;
                if (copy.isContentEditable) return;
                const previous = copy.textContent ?? "";
                copy.contentEditable = "plaintext-only";
                copy.focus();
                copy.addEventListener("blur", () => {
                  const value = (copy.innerText || copy.textContent || "").slice(0, 12000);
                  copy.contentEditable = "false";
                  if (copy.textContent !== previous || copy.childElementCount) copy.textContent = previous;
                  if (value !== previous && nodes)
                    onEditLayout(editNodes(nodes, id, (block) => [{ ...block, text: { ...block.text, [lang]: value } }]));
                }, { once: true });
              }}>
              {selectedBlock && onSelectBlock && /^[a-z0-9-]+$/.test(selectedBlock) && <style>{
                `.layout-preview-editor [data-layout-id="${selectedBlock}"] { outline: 3px solid #bc984a; outline-offset: -3px; }`
              }</style>}
            <Website
              site={{ ...project(visibleSite), media: site.media }}
              language={lang}
              page={page}
              year={year}
              preview
            />
            </div>,
            body,
          )}
      </div>
    </div>
  );
}
