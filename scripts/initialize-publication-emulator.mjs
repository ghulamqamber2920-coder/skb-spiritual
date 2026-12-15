import assert from "node:assert/strict";
import { isDeepStrictEqual } from "node:util";
import { initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { project, schema, used } from "../cms/model.ts";
import approved from "../cms/published.json" with { type: "json" };

if (
  process.env.FIRESTORE_EMULATOR_HOST !== "127.0.0.1:8080" ||
  process.env.NEXT_PUBLIC_SKB_EMULATORS !== "1" ||
  process.env.FIREBASE_PROJECT_ID !== "demo-skb"
)
  throw Error("Approved-snapshot initialization is emulator-only.");

const site = project(schema.parse(approved.site));
assert.deepEqual(site, approved.site, "Approved snapshot must be public only.");
const assetIds = [...used(site)]
  .filter((id) => id.startsWith("asset-"))
  .sort();
assert.deepEqual(
  assetIds,
  site.media
    .filter((media) => media.id.startsWith("asset-"))
    .map((media) => media.id)
    .sort(),
  "Every published asset reference must have public media metadata.",
);

const app = initializeApp({ projectId: "demo-skb" }, "approved-snapshot-init");
const db = getFirestore(app);
try {
  const live = await db.doc("skb/live").get();
  assert(live.exists, "The emulator live record is required.");
  assert.equal(
    live.get("revision"),
    approved.revision,
    "Live revision must match the approved snapshot.",
  );
  assert.deepEqual(
    project(schema.parse(JSON.parse(live.get("json")))),
    site,
    "Projected live content must match the approved snapshot.",
  );

  const payload = {
    json: JSON.stringify(site),
    revision: approved.revision,
    assets: assetIds,
  };
  const state = await db.runTransaction(async (transaction) => {
    const ref = db.doc("published/site");
    const existing = await transaction.get(ref);
    if (existing.exists) {
      if (isDeepStrictEqual(existing.data(), payload)) return "unchanged";
      throw Error(
        "published/site exists with different content; refusing to overwrite.",
      );
    }
    transaction.create(ref, payload);
    return "created";
  });
  console.log(
    state === "created"
      ? "Created the public projection from the approved snapshot."
      : "The matching public projection already exists; left unchanged.",
  );
} finally {
  await app.delete();
}
