"use client";
import { useState, type CSSProperties } from "react";
import type { LayoutElement } from "./layout";
import { safeLink, publicPath, type Site } from "./model";
import { Photo } from "./media";
import { submitLead } from "./leads";

export function LayoutView({ nodes, site, lang, preview = false }: {
  nodes: LayoutElement[]; site: Site; lang: "en" | "ur"; preview?: boolean;
}) {
  return <>{nodes.map((node) => <LayoutPart key={node.id} node={node} site={site} lang={lang} preview={preview} />)}</>;
}
function LayoutPart({ node: n, site, lang, preview }: {
  node: LayoutElement; site: Site; lang: "en" | "ur"; preview: boolean;
}) {
  const [open, setOpen] = useState(false);
  const text = n.text[lang];
  const style: CSSProperties = {
    background: n.background || undefined, color: n.color || undefined,
    padding: n.padding, marginBlock: n.margin, borderRadius: n.radius,
    width: n.width + "%", textAlign: n.align,
    boxShadow: n.effect === "shadow" ? "0 8px 24px #0002" : undefined,
  };
  const href = !safeLink(n.url) ? undefined : n.url === "whatsapp"
    ? "https://wa.me/" + site.settings.whatsapp.slice(1)
    : n.url === "phone" ? "tel:" + site.settings.telephone
    : n.url.startsWith("/") ? (lang === "ur" ? "/ur" : "") + publicPath(site, n.url.slice(1))
    : n.url || undefined;
  const image = site.media.find((m) => m.id === n.image);
  let content;
  switch (n.type) {
    case "Container":
      content = <div className="layout-columns" style={{ "--layout-columns": n.columns } as CSSProperties}>
        <LayoutView nodes={n.children} site={site} lang={lang} preview={preview} />
      </div>;
      break;
    case "Heading": content = <h2>{text}</h2>; break;
    case "Text": content = <p>{text}</p>; break;
    case "List": content = <ol>{text.split("\n").filter(Boolean).map((line, index) => <li key={index}>{line}</li>)}</ol>; break;
    case "FAQ": {
      const [question, ...answer] = text.split("\n");
      content = <details className="layout-faq"><summary>{question}</summary><p>{answer.join(" ")}</p></details>;
      break;
    }
    case "Image": content = image && <Photo id={image.id} alt={image.alt[lang]} />; break;
    case "Button": content = <a className="btn btn-dark" href={href}>{text}</a>; break;
    case "Navigation": content = <nav aria-label={lang === "ur" ? "مرکزی مینو" : "Main navigation"}>
      {site.menu.filter((m) => m.visible && safeLink(m.url)).map((m) => <a key={m.id} href={
        m.url === "whatsapp" ? "https://wa.me/" + site.settings.whatsapp.slice(1)
        : m.url === "phone" ? "tel:" + site.settings.telephone : m.url.startsWith("/")
          ? (lang === "ur" ? "/ur" : "") + publicPath(site, m.url.slice(1))
          : m.url.startsWith("#") ? (lang === "ur" ? "/ur" : "/") + m.url : m.url
      }>{m.title[lang]}</a>)}
    </nav>; break;
    case "Divider": content = <hr />; break;
    case "Popup":
      content = <><button type="button" onClick={() => setOpen(true)}>{text}</button>
        {open && <div className="layout-dialog" role="dialog" aria-modal="true" aria-label={text}>
          <div><button type="button" autoFocus onClick={() => setOpen(false)}>×</button>
            <LayoutContact site={site} lang={lang} preview={preview} delivery={n.delivery} /></div>
        </div>}</>;
      break;
    case "Form": content = <LayoutContact site={site} lang={lang} preview={preview} delivery={n.delivery} />; break;
  }
  return <div className={"layout-element layout-device-" + n.device} style={style} data-layout-id={n.id}>{content}</div>;
}
function LayoutContact({ site, lang, preview, delivery }: { site: Site; lang: "en" | "ur"; preview: boolean; delivery: LayoutElement["delivery"] }) {
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const ur = lang === "ur";
  return <form onSubmit={(event) => {
    event.preventDefault();
    if (preview) return;
    const data = new FormData(event.currentTarget);
    const name = String(data.get("name") || "").trim();
    const message = String(data.get("message") || "").trim();
    if (delivery === "inbox") {
      const form = event.currentTarget;
      setBusy(true);
      void submitLead(name, message).then(() => {
        form.reset();
        setStatus(ur ? "پیغام بھیج دیا گیا" : "Message sent.");
      }).catch(() => setStatus(ur ? "دوبارہ کوشش کریں" : "Could not send. Please try again."))
        .finally(() => setBusy(false));
      return;
    }
    window.open("https://wa.me/" + site.settings.whatsapp.slice(1) + "?text=" + encodeURIComponent(name + "\n" + message), "_blank", "noopener,noreferrer");
  }}>
    <label>{ur ? "نام" : "Name"}<input name="name" required maxLength={60} /></label>
    <label>{ur ? "پیغام" : "Message"}<textarea name="message" required maxLength={1000} /></label>
    {delivery === "inbox" && <label><input type="checkbox" required />
      {ur ? "میں اپنا پیغام مشاورت کے لیے محفوظ کرنے کی اجازت دیتا ہوں" : "I agree to store this message for consultation follow-up."}
    </label>}
    <button disabled={busy} type="submit">{delivery === "inbox" ? (ur ? "بھیجیں" : "Send message") : (ur ? "واٹس ایپ پر بھیجیں" : "Send via WhatsApp")}</button>
    <span role="status">{status}</span>
  </form>;
}
