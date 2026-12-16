"use client";
import { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import Website from "@/cms/website";
import { Site, Item, project, routes } from "@/cms/model";
export function Preview({
  site,
  page,
  year,
  selectedBlock,
  onSelectBlock,
}: {
  site: Site;
  page?: Item;
  year: number;
  selectedBlock?: string;
  onSelectBlock?: (id: string) => void;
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
  return (
    <div className={fullscreen ? "preview preview-fullscreen" : "preview"}>
      <div className="preview-heading">
        <div><strong>Live draft preview</strong><small>{site.settings.brand[lang] || site.settings.brand.en} · {page ? page.title[lang] || page.title.en || "Untitled page" : lang === "ur" ? "مرکزی صفحہ" : "Homepage"}</small></div>
        <button type="button" onClick={() => expand(!fullscreen)}>
          {fullscreen ? "Close full screen" : "Full screen"}
        </button>
      </div>
      <div className="tools preview-device-tools" role="group" aria-label="Preview screen size">
        {[1280, 820, 390].map((v, i) => (
          <button key={v} aria-pressed={width === v} onClick={() => size(v)}>
            {["Web", "Tablet", "Mobile"][i]}
          </button>
        ))}
        <button onClick={() => language(lang === "en" ? "ur" : "en")}>
          {lang === "en" ? "اردو" : "English"}
        </button>
      </div>
      <div className="preview-browser-label">Draft preview · {onSelectBlock && "Click a block to edit · "}{width === 1280 ? "Desktop" : width === 820 ? "Tablet" : "Mobile"}</div>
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
                if (!onSelectBlock) return;
                const id = (event.target as HTMLElement).closest?.("[data-layout-id]")?.getAttribute("data-layout-id");
                if (!id) return;
                event.preventDefault();
                event.stopPropagation();
                onSelectBlock(id);
                expand(false);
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
