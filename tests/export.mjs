import { readFileSync, readdirSync, existsSync } from "node:fs";
import {
  schema,
  project,
  groups,
  documents,
  publicPath,
} from "../cms/model.ts";
import snapshot from "../cms/published.json" with { type: "json" };
import assert from "node:assert/strict";
const site = project(schema.parse(snapshot.site));
assert.deepEqual(site, snapshot.site, "Snapshot must be public only");
const read = (f) => readFileSync(f, "utf8");
const routes = ["", ...documents(site).map((p) => publicPath(site, p.slug))];
for (const path of routes)
  for (const prefix of ["", "/ur"]) {
    const html = read("out" + (prefix + path || "/index") + ".html");
    assert(
      html.includes('lang="' + (prefix ? "ur" : "en") + '"') &&
        html.includes('rel="canonical"'),
      path,
    );
  }
for (const name of ["admin", "admin/login", "fallback"])
  assert(existsSync("out/" + name + ".html"));
assert(read("out/admin.html").includes("Checking access"));
assert(read("out/admin/login.html").includes("Administrator sign in"));
assert(!read("out/sitemap.xml").includes("/admin"));
if (site.settings.noindex) assert(!read("out/sitemap.xml").includes("<loc>"));
const markers = new Set([
  "BEGIN PRIVATE KEY",
  "BEGIN RSA PRIVATE KEY",
  "@skb-spiritual.iam.gserviceaccount.com",
  "private-license-marker",
  "local-test-admin",
  "FIREBASE_PRIVATE_KEY",
  "firebase-admin/app",
  process.env.FIREBASE_CLIENT_EMAIL,
  process.env.SKB_ADMIN_UIDS,
  process.env.FIREBASE_PRIVATE_KEY,
]);
const checkpoint = ".local-checkpoints/pre-spark/firestore.json";
if (existsSync(checkpoint)) {
  const docs = JSON.parse(read(checkpoint));
  const draft = JSON.parse(docs.draft.json);
  const publicText = JSON.stringify(site);
  for (const g of groups)
    for (const x of draft[g])
      if (!x.visible)
        for (const v of [
          x.id,
          x.title.en,
          x.title.ur,
          x.description.en,
          x.description.ur,
        ])
          if (
            v?.length > 7 &&
            !groups.includes(v.toLowerCase()) &&
            !publicText.includes(v)
          )
            markers.add(v);
  for (const m of draft.media)
    for (const v of [m.license, m.source, m.id])
      if (v && !publicText.includes(v)) markers.add(v);
  for (const d of Object.values(docs)) markers.add(d.uid);
}
const files = readdirSync("out", {
  recursive: true,
  withFileTypes: true,
}).filter((f) => f.isFile());
let keySeen = false;
for (const f of files) {
  const bytes = readFileSync(f.parentPath + "/" + f.name);
  assert(!/\.map$|\.env|^firestore\.json|^skb-spiritual-.*json/.test(f.name));
  for (const marker of markers)
    if (marker && bytes.includes(marker))
      throw Error("Private marker in " + f.name);
  if (
    process.env.FIREBASE_WEB_API_KEY &&
    bytes.includes(process.env.FIREBASE_WEB_API_KEY)
  )
    keySeen = true;
}
assert(
  keySeen && process.env.NEXT_PUBLIC_SKB_EMULATORS !== "1",
  "Missing production Web key or emulator flag enabled",
);
console.log(
  "PASS",
  routes.length * 2,
  "public routes and",
  files.length,
  "files scanned for private markers",
);
