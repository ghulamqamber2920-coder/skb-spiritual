"use client";
import { createContext, useContext, useEffect, useRef, useState } from "react";
import { elementTypes, newElement, type LayoutElement, type ElementType } from "@/cms/layout";
import { bi, item, type Site, type Item, routes } from "@/cms/model";
import { Both, Pick } from "./fields";

type Target = { key: string; label: string; group?: typeof routes[number] | "sections"; row?: Item };
export function LayoutEditor({ site, change, previewTarget }: {
  site: Site; change: (patch: Partial<Site>) => void; previewTarget: (page?: Item) => void;
}) {
  const targets: Target[] = [
    { key: "header", label: "Header" }, { key: "footer", label: "Footer" },
    ...(["sections", ...routes] as const).flatMap((group) => site[group].map((row) => ({
      key: group + ":" + row.id, label: group + " · " + (row.title.en || row.id), group, row,
    }))),
  ];
  const [target, choose] = useState("header");
  const [templateName, nameTemplate] = useState("");
  const [templateId, selectTemplate] = useState("");
  const current = targets.find((t) => t.key === target) || targets[0];
  const nodes = current.row ? current.row.layout : site.studio?.[current.key as "header" | "footer"];
  function apply(next: LayoutElement[] | undefined) {
    if (current.row && current.group) {
      const group = current.group;
      change({ [group]: site[group].map((row) => row.id === current.row!.id ? { ...row, layout: next } : row) });
    } else {
      change({ studio: { ...site.studio, [current.key]: next } });
    }
  }
  function chooseTarget(key: string) {
    choose(key);
    const t = targets.find((entry) => entry.key === key);
    previewTarget(t?.group && t.group !== "sections" ? t.row : undefined);
  }
  return <section className="layout-editor">
    <h2>Visual layout builder</h2>
    <p>Edit a header, footer, homepage section or page. Changes remain in the draft until published.</p>
    <button type="button" onClick={() => {
      const id = "section-" + crypto.randomUUID();
      const row = item.parse({ id, title: bi("New section", "نیا سیکشن"), visible: false,
        layout: [{ ...newElement("Heading"), text: bi("New section", "نیا سیکشن") }] });
      change({ sections: [...site.sections, row] });
      choose("sections:" + id);
      previewTarget(undefined);
    }}>Add homepage section</button>
    <label>Layout<select value={current.key} onChange={(e) => chooseTarget(e.target.value)}>
      {targets.map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}
    </select></label>
    {!!site.studio?.templates?.length && <div>
      <label>Saved template<select value={templateId} onChange={(e) => selectTemplate(e.target.value)}>
        <option value="">Choose template</option>
        {site.studio.templates.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
      </select></label>
      <button type="button" disabled={!templateId} onClick={() => {
        const template = site.studio?.templates?.find((t) => t.id === templateId);
        if (template && confirm("Replace this layout with the template?")) apply(structuredClone(template.nodes));
      }}>Apply template</button>
      <button type="button" disabled={!templateId} onClick={() => {
        if (confirm("Delete this saved template?")) {
          change({ studio: { ...site.studio, templates: site.studio?.templates?.filter((t) => t.id !== templateId) } });
          selectTemplate("");
        }
      }}>Delete template</button>
    </div>}
    {nodes === undefined ? <>
      <p>This layout uses the existing website design. Custom layouts replace its built-in content.</p>
      <button type="button" onClick={() => apply([
        ...(current.row ? [
          { ...newElement("Heading"), text: current.row.title },
          { ...newElement("Text"), text: current.row.description },
        ] : current.key === "header" ? [{ ...newElement("Heading"), text: site.settings.brand }]
          : [{ ...newElement("Text"), text: site.settings.footer }]),
      ])}>Start custom layout</button>
    </> : <>
      <label>Template name<input value={templateName} onChange={(e) => nameTemplate(e.target.value)} /></label>
      <button type="button" disabled={!templateName.trim() || (site.studio?.templates?.length || 0) >= 30} onClick={() => {
        change({ studio: { ...site.studio, templates: [...(site.studio?.templates || []),
          { id: "template-" + crypto.randomUUID(), name: templateName.trim().slice(0, 100), nodes: structuredClone(nodes) }] } });
        nameTemplate("");
      }}>Save as template</button>
      <Tree nodes={nodes} site={site} set={apply} depth={0} />
      <button type="button" onClick={() => { if (confirm("Restore the built-in layout and remove this custom layout?")) apply(undefined); }}>Restore built-in layout</button>
    </>}
  </section>;
}
export const LayoutSelection = createContext<{
  id: string;
  select: (id: string) => void;
} | null>(null);

function contains(node: LayoutElement, id: string): boolean {
  return node.id === id || node.children.some((child) => contains(child, id));
}

export function Tree({ nodes, site, set, depth }: {
  nodes: LayoutElement[]; site: Site; set: (nodes: LayoutElement[]) => void; depth: number;
}) {
  const [localSelection, selectLocal] = useState("");
  const shared = useContext(LayoutSelection);
  const selected = shared?.id ?? localSelection;
  const select = shared?.select ?? selectLocal;
  const selectedField = useRef<HTMLFieldSetElement>(null);
  useEffect(() => {
    selectedField.current?.scrollIntoView({ block: "nearest", behavior: "instant" });
  }, [selected]);
  const [drag, setDrag] = useState("");
  const [type, setType] = useState<ElementType>("Text");
  const update = (i: number, patch: Partial<LayoutElement>) => set(nodes.map((n, j) => i === j ? { ...n, ...patch } : n));
  function move(from: number, to: number) {
    if (from < 0 || to < 0 || from >= nodes.length || to >= nodes.length) return;
    const next = [...nodes];
    next.splice(to, 0, ...next.splice(from, 1));
    set(next);
  }
  return <div className="layout-tree">
    {nodes.map((n, i) => {
      const expanded = n.id === selected || (!!shared && !!selected && contains(n, selected));
      return <fieldset key={n.id} ref={n.id === selected ? selectedField : undefined} draggable onDragStart={(e) => {
      e.stopPropagation(); setDrag(n.id);
    }} onDragEnd={(e) => { e.stopPropagation(); setDrag(""); }} onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => { e.preventDefault(); e.stopPropagation(); move(nodes.findIndex((x) => x.id === drag), i); setDrag(""); }}>
      <legend><button type="button" aria-expanded={expanded} onClick={() => select(expanded ? "" : n.id)}>
        {n.type === "Container" ? "Section" : n.type} · {n.text.en || n.text.ur || n.children[0]?.text.en || n.children[0]?.text.ur || i + 1}
      </button></legend>
      {expanded && <>
        <div className="tools">
          <button type="button" disabled={!i} onClick={() => move(i, i - 1)}>Up</button>
          <button type="button" disabled={i === nodes.length - 1} onClick={() => move(i, i + 1)}>Down</button>
          <button type="button" onClick={() => set(nodes.filter((_, j) => j !== i))}>Remove</button>
        </div>
        <Both name="Text" value={n.text} set={(text) => update(i, { text })} />
        {n.type === "Image" && <Pick site={site} value={n.image} set={(image) => update(i, { image })} />}
        {["Form", "Popup"].includes(n.type) && <label>Send submissions to
          <select value={n.delivery} onChange={(e) => update(i, { delivery: e.target.value as LayoutElement["delivery"] })}>
            <option value="whatsapp">WhatsApp</option><option value="inbox">Website leads inbox</option>
          </select>
        </label>}
        {n.type === "Button" && <>
          <label>Destination<input value={n.url} onChange={(e) => update(i, { url: e.target.value })} /></label>
          <div className="tools">
            <button type="button" aria-pressed={n.url === "phone"} onClick={() => update(i, { url: "phone" })}>Use site phone</button>
            <button type="button" aria-pressed={n.url === "whatsapp"} onClick={() => update(i, { url: "whatsapp" })}>Use site WhatsApp</button>
          </div>
          {n.url === "phone" && <small>{site.settings.telephone} · from Contact settings</small>}
          {n.url === "whatsapp" && <small>{site.settings.whatsapp} · from Contact settings</small>}
        </>}
        {(["background", "color"] as const).map((k) => <label key={k}>{k}
          <input value={n[k]} placeholder="#ffffff" onChange={(e) => update(i, { [k]: e.target.value })} />
        </label>)}
        {(["padding", "margin", "radius", "width", ...(n.type === "Container" ? ["columns"] as const : [])] as const).map((k) =>
          <label key={k}>{k}<input type="number" min={k === "width" ? 10 : k === "columns" ? 1 : 0}
            max={k === "width" ? 100 : k === "columns" ? 4 : k === "radius" ? 40 : 120}
            value={n[k]} onChange={(e) => update(i, { [k]: Number(e.target.value) })} /></label>)}
        <label>Alignment<select value={n.align} onChange={(e) => update(i, { align: e.target.value as LayoutElement["align"] })}>
          {["start", "center", "end"].map((v) => <option key={v}>{v}</option>)}
        </select></label>
        <label>Visibility<select value={n.device} onChange={(e) => update(i, { device: e.target.value as LayoutElement["device"] })}>
          {["all", "desktop", "mobile"].map((v) => <option key={v}>{v}</option>)}
        </select></label>
        <label>Effect<select value={n.effect} onChange={(e) => update(i, { effect: e.target.value as LayoutElement["effect"] })}>
          {["none", "shadow"].map((v) => <option key={v}>{v}</option>)}
        </select></label>
        {n.type === "Container" && depth < 5 && <Tree nodes={n.children} site={site} set={(children) => update(i, { children })} depth={depth + 1} />}
      </>}
    </fieldset>; })}
    <label>Element<select value={type} onChange={(e) => setType(e.target.value as ElementType)}>
      {elementTypes.map((v) => <option key={v}>{v}</option>)}
    </select></label>
    <button type="button" disabled={nodes.length >= 40} onClick={() => {
      const n = { ...newElement(type), text: bi(type === "Text" ? "New text" : type, "") };
      set([...nodes, n]); select(n.id);
    }}>Add element</button>
  </div>;
}
