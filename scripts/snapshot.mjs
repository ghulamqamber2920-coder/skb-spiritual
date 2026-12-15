import { writeFileSync, renameSync } from "node:fs";
import { schema, project } from "../cms/model.ts";
import assert from "node:assert/strict";
import current from "../cms/published.json" with { type: "json" };
const url =
  "https://firestore.googleapis.com/v1/projects/skb-spiritual/databases/(default)/documents/published/site";
const response = await fetch(url, { redirect: "error" });
if (!response.ok)
  throw Error("Public snapshot unavailable. HTTP " + response.status);
const { fields } = await response.json();
const revision = Number(fields.revision.integerValue);
assert(Number.isSafeInteger(revision) && revision >= current.revision);
const json = JSON.parse(fields.json.stringValue);
const site = project(schema.parse(json));
assert.deepEqual(json, site, "Public data failed projection validation");
writeFileSync("cms/published.json.tmp", JSON.stringify({ site, revision }));
renameSync("cms/published.json.tmp", "cms/published.json");
console.log("Local public snapshot refreshed at revision", revision);
