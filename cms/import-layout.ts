import { newElement, type LayoutElement } from "./layout";
import { bi, item, safeLink, type Item } from "./model";

/** Import editorial content from an owner-provided HTML file. */
export function importDocument(html: string, language: "en" | "ur"): Item {
  const doc = new DOMParser().parseFromString(html, "text/html");
  const title = (doc.querySelector("h1")?.textContent || doc.title || "Imported page").trim().slice(0, 200);
  doc.querySelectorAll("script,style,iframe,form,nav,header,footer,noscript,template").forEach((node) => node.remove());
  const root = doc.querySelector("main, article") || doc.body;
  const local = (text: string) => language === "en" ? bi(text, "") : bi("", text);
  const nodes: LayoutElement[] = [];
  for (const el of Array.from(root.querySelectorAll("h2,h3,p,li,a[href]")).slice(0, 100)) {
    if (el.closest("li") && el.tagName !== "LI") continue;
    const text = (el.textContent || "").trim().slice(0, 12000);
    if (!text) continue;
    const url = el.getAttribute("href") || "";
    const link = el.tagName === "A" && !!url && safeLink(url);
    nodes.push({ ...newElement(link ? "Button" : /^H[23]$/.test(el.tagName) ? "Heading" : "Text"),
      text: local(text), url: link ? url : "" });
    if (nodes.length >= 40) break;
  }
  if (!nodes.length) throw Error("No readable content found.");
  const id = "import-" + crypto.randomUUID();
  return item.parse({ id, slug: id, title: local(title), visible: false, layout: nodes });
}
