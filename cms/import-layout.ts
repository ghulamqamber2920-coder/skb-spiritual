import { cleanImportedLink, stripTrackingText } from "./import-privacy";
import { cleanImportedText, type ImportIdentity } from "./import-identity";
import { newElement, type LayoutElement } from "./layout";
import { bi, item, safeLink, type Item } from "./model";

function contactTarget(raw: string): "phone" | "whatsapp" | undefined {
  if (/^tel:/i.test(raw)) return "phone";
  if (/^whatsapp:\/\/send(?:[/?]|$)/i.test(raw)) return "whatsapp";
  try {
    const url = new URL(raw.startsWith("//") ? "https:" + raw : raw);
    if (!["https:", "http:"].includes(url.protocol) || url.username || url.password) return;
    if (["wa.me", "api.whatsapp.com", "web.whatsapp.com", "www.whatsapp.com", "whatsapp.com"].includes(url.hostname)
        && (url.hostname === "wa.me" || /^\/send\/?$/.test(url.pathname))) return "whatsapp";
  } catch { return; }
}

/** Import editorial content from an owner-provided HTML file. */
export function importDocument(html: string, language: "en" | "ur", source?: string, identity?: ImportIdentity): Item {
  const doc = document.createElement("template");
  doc.innerHTML = html;
  const content = doc.content;
  const metadata = (selector: string) => content.querySelector(selector)?.getAttribute("content")?.trim();
  const sourceIdentity = identity && {
    ...identity,
    sourceBrand: identity.sourceBrand?.trim() || metadata('meta[property="og:site_name"], meta[name="application-name"]'),
    sourceOwner: identity.sourceOwner?.trim() ||
      (source && new URL(source).hostname === "istikharatoday.com" && /Scholar Haider Shah/i.test(html)
        ? "Scholar Haider Shah" : metadata('meta[name="author"]')),
  };
  const clean = (value: string) => {
    const text = stripTrackingText(value);
    return sourceIdentity ? cleanImportedText(text, sourceIdentity) : text;
  };
  content.querySelectorAll([
    "head", "meta", "link", "title", "script", "style", "iframe", "embed", "object",
    "form", "nav", "header", "footer", "aside", "noscript", "template",
    "[role=banner]", "[role=contentinfo]", ".site-footer", ".site-header",
    ".site-copyright", ".footer-copyright", "#copyright",
  ].join(",")).forEach((node) => node.remove());
  const root = content.querySelector("main") || content.querySelector("article") || content;
  const fallbackTitle = source && new URL(source).pathname.split("/").filter(Boolean).at(-1)?.replace(/-/g, " ");
  const title = (root.querySelector("h1")?.textContent?.trim() || fallbackTitle || "Imported page").slice(0, 200);
  const local = (text: string) => language === "en" ? bi(text, "") : bi("", text);
  const nodes: LayoutElement[] = [];
  let section: LayoutElement | undefined;
  let grid: LayoutElement | undefined;
  const importedCards = new Set<Element>();
  const contacts = new Set<"phone" | "whatsapp">();
  const editableText = (value: string) => local(clean(value.trim()).slice(0, 12000));
  function add(node: LayoutElement, heading: boolean) {
    grid = undefined;
    if (!section || heading || section.children.length >= 40) {
      section = { ...newElement("Container"), padding: 18, margin: 12, radius: 12 };
      nodes.push(section);
    }
    section.children.push(node);
  }
  for (const el of Array.from(root.querySelectorAll("h1,h2,h3,p,li,a[href]")).slice(0, 40)) {
    if (nodes.length >= 40) break;
    const parentLink = el.closest("a[href]");
    if (parentLink && importedCards.has(parentLink)) continue;
    if (el.closest("li") && el.tagName !== "LI" && !contactTarget(el.getAttribute("href") || "")) continue;
    const raw = el.getAttribute("href")?.trim() || "";
    const contact = contactTarget(raw);
    if (contact && contacts.has(contact)) continue;
    if (contact) contacts.add(contact);
    if (el.tagName === "H1" && (!source || new URL(source).pathname !== "/")) continue;
    const label = contact ? "" : [...el.childNodes].map((child) => {
      if (!(child instanceof Element)) return child.textContent || "";
      if (child.matches("a[href]")) return contactTarget(child.getAttribute("href") || "") ? "" : child.textContent || "";
      const copy = child.cloneNode(true) as Element;
      copy.querySelectorAll("a[href]").forEach((anchor) => {
        if (contactTarget(anchor.getAttribute("href") || "")) anchor.remove();
      });
      return copy.textContent || "";
    }).join("").trim().slice(0, 12000);
    if ((!label && !contact) || /^(?:©|copyright\b|all rights reserved[.!]?$)/i.test(label)) continue;
    const url = contact || cleanImportedLink(raw, source);
    const link = el.tagName === "A" && !!url && safeLink(url);
    const cardHeading = link && !contact && el.querySelector("p,[class*=description],[class*=excerpt]") && el.querySelector("h2,h3,h4,h5,h6,[class*=title],strong");
    if (cardHeading) {
      importedCards.add(el);
      if (!grid || grid.children.length >= 40) {
        grid = { ...newElement("Container"), columns: 3, margin: 12 };
        nodes.push(grid);
        section = undefined;
      }
      const cardTitle = cardHeading.textContent?.trim() || label;
      const details = Array.from(el.querySelectorAll("p,small,time,[class*=description],[class*=excerpt],[class*=category],[class*=badge],[class*=read-time]"))
        .filter((element) => !element.contains(cardHeading))
        .map((element) => element.textContent?.trim() ?? "")
        .filter((value, index, values) => value && value !== cardTitle && values.indexOf(value) === index)
        .slice(0, 3);
      grid.children.push({
        ...newElement("Container"), padding: 16, radius: 12, effect: "shadow",
        children: [
          { ...newElement("Heading"), text: editableText(cardTitle) },
          ...details.map((value) => ({ ...newElement("Text"), text: editableText(value) })),
          { ...newElement("Button"), text: local(language === "ur" ? "مزید پڑھیں" : "Read guide"), url },
        ],
      });
      continue;
    }
    const heading = /^H[123]$/.test(el.tagName);
    const node = newElement(link ? "Button" : heading ? "Heading" : "Text");
    const text = contact === "phone" ? (language === "ur" ? "کال کریں" : "Call us")
      : contact === "whatsapp" ? (language === "ur" ? "واٹس ایپ کریں" : "Message on WhatsApp") : label;
    add({ ...node, text: local(clean(text).slice(0, 12000)), url: link ? url : "" }, heading);
  }
  if (!nodes.length) throw Error("No readable content found.");
  const id = "import-" + crypto.randomUUID();
  return item.parse({ id, slug: source ? new URL(source).pathname.split("/").filter(Boolean).at(-1)?.slice(0, 40) || id : id, title: local(clean(title).slice(0, 200)), visible: false, layout: nodes });
}
