import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
const { revision: builtRevision, site: built } = JSON.parse(
  readFileSync("cms/published.json", "utf8"),
);

const escape = (value) => value.replace(/[&<>"']/g, (character) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#x27;",
})[character]);

const live = process.argv[2] === "--live";
const origin = "https://skb-spiritual.web.app";

for (const [language, route, file] of [
  ["en", "/", "out/index.html"],
  ["ur", "/ur", "out/ur.html"],
]) {
  let html;
  if (live) {
    const response = await fetch(origin + route + "?hosting-check=" + builtRevision);
    assert(response.ok, route + " returned HTTP " + response.status);
    html = await response.text();
  } else {
    html = readFileSync(file, "utf8");
  }
  const brand = html.match(/<a\b[^>]*\bclass="brand"[^>]*>(?:(?!<\/a>)[\s\S])*?<strong>([^<]*)<\/strong>/)?.[1];
  assert.equal(brand, escape(built.settings.brand[language]), "Incorrect " + language + " name");
  assert.equal(
    html.match(/<title>([^<]*)<\/title>/)?.[1],
    escape(built.settings.seoTitle[language]),
    "Incorrect " + language + " title",
  );
}

if (live) {
  const marker = await fetch(origin + "/hosting-revision.json?revision=" + builtRevision);
  assert(marker.ok, "Live revision marker returned HTTP " + marker.status);
  assert.equal((await marker.json()).revision, builtRevision);
} else {
  writeFileSync("out/hosting-revision.json", JSON.stringify({ revision: builtRevision }));
}
console.log((live ? "Live" : "Static") + " English and Urdu homepages verified at revision", builtRevision);
