import { unzip } from "fflate";

const MB = 1024 * 1024;
const extension = /\.(html?|css|png|jpe?g|webp|avif|gif|svg|ico|woff2?|ttf|otf)$/i;
const types: Record<string, string> = {
  png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp",
  avif: "image/avif", gif: "image/gif", svg: "image/svg+xml", ico: "image/x-icon",
  woff: "font/woff", woff2: "font/woff2", ttf: "font/ttf", otf: "font/otf",
};
const decoder = new TextDecoder();

export async function openArchivePreview(file: File) {
  if (file.size > 100 * MB) throw Error("Choose a ZIP under 100 MB.");
  let total = 0;
  const data = new Uint8Array(await file.arrayBuffer());
  const entries = await new Promise<Record<string, Uint8Array>>((resolve, reject) => {
    unzip(data, {
      filter(entry) {
        const name = entry.name;
        if (!extension.test(name) || name.startsWith("/") || /[\\\0]/.test(name) ||
            name.split("/").some((part) => ["..", "__MACOSX", "hts-cache"].includes(part))) return false;
        total += entry.originalSize;
        if (entry.originalSize > 24 * MB || total > 160 * MB) throw Error("The ZIP contains too many unpacked assets.");
        return true;
      },
    }, (error, result) => error ? reject(error) : resolve(result));
  });
  const files = Object.keys(entries);
  const index = files.find((name) => /(?:^|\/)[\w-]+(?:\.[\w-]+)+\/index\.html?$/i.test(name))
    ?? files.find((name) => /(?:^|\/)index\.html?$/i.test(name));
  if (!index) throw Error("No index.html was found in this ZIP.");
  const root = index.slice(0, index.lastIndexOf("/") + 1);
  const host = root.split("/").filter(Boolean).at(-1) || "";
  const pages = [index, ...files.filter((name) => name !== index && name.startsWith(root) && /\.html?$/i.test(name))];
  const objects = new Map<string, string>();

  function resolve(value: string, current: string) {
    if (!value || value.startsWith("#")) return;
    try {
      const url = new URL(value, "https://archive.invalid/" + current.split("/").map(encodeURIComponent).join("/"));
      if (!["https:", "http:"].includes(url.protocol) || url.username || url.password) return;
      if (url.hostname !== "archive.invalid" && url.hostname !== host) return;
      const path = decodeURIComponent(url.pathname).replace(/^\/+/, "");
      const rooted = root + path;
      return [path, rooted, rooted.replace(/\/?$/, "/index.html"), rooted + ".html"]
        .find((candidate) => Object.hasOwn(entries, candidate));
    } catch { return; }
  }

  function asset(value: string, current: string) {
    if (/^data:image\/(?:png|jpeg|webp|gif|avif);base64,[a-z0-9+/=]+$/i.test(value)) return value;
    const path = resolve(value, current);
    const type = path && types[path.split(".").at(-1)?.toLowerCase() || ""];
    if (!path || !type) return "";
    const cached = objects.get(path);
    if (cached) return cached;
    const url = URL.createObjectURL(new Blob([new Uint8Array(entries[path])], { type }));
    objects.set(path, url);
    return url;
  }

  function css(value: string, current: string, seen = new Set<string>()): string {
    const imports: string[] = [];
    const local = value.replace(/@import\s+(?:url\(\s*)?["']?([^"'\s;)]+)["']?\s*\)?([^;]*);/gi, (_, target: string, condition: string) => {
      const path = resolve(target, current);
      if (!path || !/\.css$/i.test(path) || seen.has(path) || seen.size >= 20) return "";
      seen.add(path);
      const stylesheet = css(decoder.decode(entries[path]), path, seen);
      const media = condition.trim();
      imports.push(media ? "@media " + media + "{" + stylesheet + "}" : stylesheet);
      return "\u0001" + (imports.length - 1) + "\u0002";
    }).replace(/url\(\s*(?:"([^"]*)"|'([^']*)'|([^)]*))\s*\)/gi, (_, a, b, c) =>
      'url("' + asset((a ?? b ?? c ?? "").trim(), current) + '")');
    return local.replace(/\u0001(\d+)\u0002/g, (_, number: string) => imports[Number(number)] || "");
  }

  function render(path: string) {
    const doc = new DOMParser().parseFromString(decoder.decode(entries[path]), "text/html");
    doc.querySelectorAll("[data-archive-page], [data-archive-anchor], [data-studio-selected], [data-archive-contact]").forEach((node) => {
      node.removeAttribute("data-archive-page");
      node.removeAttribute("data-archive-anchor");
      node.removeAttribute("data-studio-selected");
      node.removeAttribute("data-archive-contact");
    });
    doc.querySelectorAll("script,iframe,object,embed,template,noscript,base,meta,svg,frame,frameset").forEach((node) => node.remove());
    for (const link of doc.querySelectorAll("link")) {
      const stylePath = link.getAttribute("rel")?.toLowerCase() === "stylesheet" && resolve(link.getAttribute("href") || "", path);
      if (stylePath && /\.css$/i.test(stylePath)) {
        const style = doc.createElement("style");
        const media = link.getAttribute("media");
        if (media) style.media = media;
        style.textContent = css(decoder.decode(entries[stylePath]), stylePath);
        link.replaceWith(style);
      } else link.remove();
    }
    for (const style of doc.querySelectorAll("style")) {
      // Linked styles have already had their relative URLs resolved.
      if (!style.textContent?.includes("blob:")) style.textContent = css(style.textContent || "", path);
    }
    for (const element of doc.querySelectorAll("*")) {
      for (const attribute of [...element.attributes]) {
        const key = attribute.name;
        if (key.startsWith("on") || ["srcdoc", "ping", "action", "formaction", "target", "autofocus", "contenteditable"].includes(key))
          element.removeAttribute(key);
      }
      if (element.hasAttribute("style")) element.setAttribute("style", css(element.getAttribute("style") || "", path));
      for (const key of ["src", "poster", "background"]) {
        if (!element.hasAttribute(key)) continue;
        const url = asset(element.getAttribute(key) || "", path);
        if (url) element.setAttribute(key, url);
        else element.removeAttribute(key);
      }
      if (element.hasAttribute("srcset")) {
        const srcset = (element.getAttribute("srcset") || "").split(",").flatMap((candidate) => {
          const [value, descriptor] = candidate.trim().split(/\s+/);
          const url = asset(value, path);
          return url && (!descriptor || /^(?:\d+w|\d+(?:\.\d+)?x)$/.test(descriptor))
            ? [url + (descriptor ? " " + descriptor : "")] : [];
        }).join(", ");
        if (srcset) element.setAttribute("srcset", srcset);
        else element.removeAttribute("srcset");
      }
      if (element.hasAttribute("href")) {
        const href = element.getAttribute("href") || "";
        if (/^tel:/i.test(href)) element.setAttribute("data-archive-contact", "phone");
        else if (/^(?:https?:)?\/\/(?:wa\.me|(?:api|web)\.whatsapp\.com)(?:[/?]|$)|^whatsapp:\/\//i.test(href))
          element.setAttribute("data-archive-contact", "whatsapp");
        const target = resolve(href, path);
        if (target && pages.includes(target)) element.setAttribute("data-archive-page", target);
        if (href.startsWith("#")) element.setAttribute("data-archive-anchor", href.slice(1));
        element.removeAttribute("href");
        if (element.tagName === "A") element.setAttribute("href", "#");
      }
    }
    doc.querySelectorAll("img").forEach((image) => { image.loading = "eager"; });
    const policy = doc.createElement("meta");
    policy.httpEquiv = "Content-Security-Policy";
    policy.content = "default-src 'none'; img-src blob: data:; style-src 'unsafe-inline'; font-src blob:; form-action 'none'; base-uri 'none'";
    doc.head.prepend(policy);
    doc.querySelectorAll("style").forEach((style) => {
      style.textContent = (style.textContent || "").replace(/<\/style/gi, "<\\/style");
    });
    return "<!doctype html>" + doc.documentElement.outerHTML;
  }

  return { pages, root, render, dispose: () => objects.forEach((url) => URL.revokeObjectURL(url)) };
}
