// Only public social previews. Never authenticate this export or read the draft.
import { mkdirSync, writeFileSync } from "node:fs";
import { documents, project, schema } from "../cms/model.ts";
import snapshot from "../cms/published.json" with { type: "json" };
import assert from "node:assert/strict";
import sharp from "sharp";
const site = project(schema.parse(snapshot.site));
const ids = new Set([
  site.settings.og,
  ...documents(site).map((p) => p.og || p.image),
]);
for (const id of ids) {
  if (!id.startsWith("asset-")) continue;
  assert(/^asset-[a-f0-9-]{36}$/.test(id));
  const url =
    "https://firestore.googleapis.com/v1/projects/skb-spiritual/databases/(default)/documents/skb/" +
    id;
  const res = await fetch(url, { redirect: "error" });
  if (!res.ok)
    throw Error(
      "Sharing image unavailable. Refresh the public snapshot before rebuilding.",
    );
  const bytes = Buffer.from(
    (await res.json()).fields.bytes.bytesValue,
    "base64",
  );
  assert(bytes.length <= 500000);
  const image = sharp(bytes, { limitInputPixels: 24000000 });
  assert.equal((await image.metadata()).format, "webp");
  mkdirSync("out/sharing", { recursive: true });
  writeFileSync(
    "out/sharing/" + id + ".webp",
    await image
      .resize({ width: 1200, withoutEnlargement: true })
      .webp()
      .toBuffer(),
  );
}
