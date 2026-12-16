import { unzip } from "fflate";

const MB = 1024 * 1024;
const maxPages = 300;

/** Read HTML in memory. No archive paths are written to disk. */
export async function readWebsiteArchive(file: File) {
  if (file.size > 100 * MB) throw Error("Choose a ZIP under 100 MB.");
  const buffer = new Uint8Array(await file.arrayBuffer());
  let total = 0;
  let count = 0;
  let omitted = 0;
  const entries = await new Promise<Record<string, Uint8Array>>((resolve, reject) => {
    unzip(buffer, {
      filter(entry) {
        const name = entry.name.replaceAll("\\", "/");
        if (!/\.html?$/i.test(name) || /(?:^|\/)(?:__MACOSX|hts-cache)(?:\/|$)/i.test(name) ||
            name.startsWith("/") || name.split("/").includes("..")) return false;
        if (entry.originalSize > 2 * MB || total + entry.originalSize > 12 * MB || count >= maxPages) {
          omitted++;
          return false;
        }
        total += entry.originalSize;
        count++;
        return true;
      },
    }, (error, result) => error ? reject(error) : resolve(result));
  });
  const files = Object.entries(entries);
  if (!files.length) throw Error("No HTML pages were found inside this ZIP.");
  const decoder = new TextDecoder();
  const pages = new Map<string, string>();
  const mirrored = files.find(([name]) =>
    /(?:^|\/)[a-z0-9-]+(?:\.[a-z0-9-]+)+\/index\.html?$/i.test(name));
  const root = mirrored?.[0].replace(/index\.html?$/i, "")
    ?? (files.find(([name]) => /^index\.html?$/i.test(name)) ? "" :
        files.find(([name]) => /^[^/]+\/index\.html?$/i.test(name))?.[0].replace(/index\.html?$/i, "") ?? "");
  for (const [name, bytes] of files) {
    if (!name.startsWith(root)) continue;
    const path = "/" + name.slice(root.length).replace(/(?:^|\/)index\.html?$/i, "/")
      .replace(/\.html?$/i, "").replace(/^\/+|\/+$/g, "");
    if (pages.has(path)) continue;
    pages.set(path, decoder.decode(bytes));
  }
  if (!pages.has("/")) throw Error("The ZIP needs a homepage named index.html inside the mirrored website folder.");
  const host = root.split("/").filter(Boolean).at(-1) || "";
  const origin = /^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(host) ? "https://" + host : "https://archive.invalid";
  return { pages, omitted, origin };
}
