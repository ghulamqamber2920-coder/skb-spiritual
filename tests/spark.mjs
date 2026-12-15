import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync } from "node:fs";
import { chromium } from "playwright-core";
import { initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import { documents, publicPath } from "../cms/model.ts";
import data from "../cms/published.json" with { type: "json" };
assert.equal(process.env.FIRESTORE_EMULATOR_HOST, "127.0.0.1:8080");
assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST, "127.0.0.1:9099");
const app = initializeApp({ projectId: "demo-skb" });
const db = getFirestore(app);
const read = async (name) => (await db.doc(name).get()).data();
const password = "Emulator-Only-73!";
for (const uid of ["local-test-admin", "visitor"])
  await getAuth(app).createUser({ uid, email: uid + "@example.com", password });
const site = structuredClone(data.site);
for (const m of site.media) m.license = "private-license-marker";
for (const id of ["draft", "archive", "previous", "live"])
  await db
    .doc("skb/" + id)
    .set({
      json: JSON.stringify(id === "live" ? data.site : site),
      revision: data.revision,
    });
const api =
  "http://127.0.0.1:8080/v1/projects/demo-skb/databases/(default)/documents/";
const status = async (path, method = "GET", token = "") =>
  (
    await fetch(api + path, {
      method,
      headers: token ? { Authorization: "Bearer " + token } : {},
      body:
        method === "PATCH"
          ? '{"fields":{"revision":{"integerValue":"9"}}}'
          : undefined,
    })
  ).status;
const login = async (uid) =>
  (
    await (
      await fetch(
        "http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo-key",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email: uid + "@example.com",
            password,
            returnSecureToken: true,
          }),
        },
      )
    ).json()
  ).idToken;
const visitor = await login("visitor"),
  owner = await login("local-test-admin");
assert(visitor && owner);
for (const token of ["", visitor]) {
  for (const path of [
    "skb/draft",
    "skb/archive",
    "skb/previous",
    "skb/live",
    "skb",
    "published",
  ])
    assert.equal(await status(path, "GET", token), 403, path);
  for (const path of [
    "skb/draft",
    "published/site",
    "skb/live",
    "skb/archive",
    "skb/previous",
    "roles/visitor",
  ])
    assert.equal(await status(path, "PATCH", token), 403, path);
}
assert.equal(await status("skb/draft", "GET", owner), 200);
assert.equal(await status("skb/draft", "DELETE", owner), 403);
assert.equal(await status("published/site", "PATCH", owner), 403);
console.log(
  "PASS owner, anonymous and non-owner rules, deletion and invalid publication",
);
const baselineDraft = await read("skb/draft");
const privateAsset =
  "asset-11111111-1111-4111-8111-111111111111";
const hiddenDraft = structuredClone(site);
const hiddenGroup = hiddenDraft.articles.length ? "articles" : "pages";
const hiddenEntry = structuredClone(hiddenDraft[hiddenGroup][0]);
hiddenEntry.id = "phase3a-hidden-content";
hiddenEntry.slug = "phase3a-hidden-content";
hiddenEntry.visible = false;
hiddenEntry.title = {
  en: "phase3a-private-draft-marker",
  ur: "نجی مسودہ",
};
hiddenEntry.image = privateAsset;
hiddenDraft[hiddenGroup].push(hiddenEntry);
hiddenDraft.media.push({
  id: privateAsset,
  alt: { en: "Private test image", ur: "نجی آزمائشی تصویر" },
  credit: "private administrative marker",
  license: "private draft license",
  source: "https://example.invalid/private-image",
});
await db.doc("skb/draft").update({ json: JSON.stringify(hiddenDraft) });
await db.doc("skb/" + privateAsset).set({ bytes: Buffer.from([1, 2, 3]) });
const initialize = (expectFailure = false) => {
  try {
    return execFileSync(
      process.execPath,
      [
        "--experimental-strip-types",
        "scripts/initialize-publication-emulator.mjs",
      ],
      { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] },
    );
  } catch (error) {
    if (!expectFailure) throw error;
    return error.stderr.toString();
  }
};
const refuseProductionEnvironment = () => {
  try {
    execFileSync(
      process.execPath,
      [
        "--experimental-strip-types",
        "scripts/initialize-publication-emulator.mjs",
      ],
      {
        encoding: "utf8",
        env: {
          ...process.env,
          FIRESTORE_EMULATOR_HOST: "127.0.0.1:8080",
          FIREBASE_PROJECT_ID: "skb-spiritual",
          NEXT_PUBLIC_SKB_EMULATORS: "1",
        },
        stdio: ["ignore", "pipe", "pipe"],
      },
    );
  } catch (error) {
    return error.stderr.toString();
  }
  throw Error("Initializer unexpectedly accepted a production project ID.");
};
assert.match(refuseProductionEnvironment(), /emulator-only/);
assert.match(initialize(), /Created the public projection/);
const initialized = await read("published/site");
assert.equal(initialized.revision, data.revision);
assert.deepEqual(initialized.assets, []);
assert.deepEqual(Object.keys(initialized).sort(), ["assets", "json", "revision"]);
assert(!initialized.json.includes("phase3a-private-draft-marker"));
assert(!initialized.json.includes("private administrative marker"));
assert(!initialized.json.includes("private draft license"));
assert.equal(await status("published/site"), 200);
assert.equal(await status("skb/draft", "GET"), 403);
assert.equal(await status("skb/" + privateAsset, "GET"), 403);
for (const token of ["", visitor])
  assert.equal(await status("skb/" + privateAsset, "PATCH", token), 403);
assert.match(initialize(), /already exists; left unchanged/);
assert.deepEqual(await read("published/site"), initialized);
const conflictingProjection = {
  json: '{"marker":"do-not-overwrite"}',
  revision: data.revision,
  assets: [],
};
await db.doc("published/site").set(conflictingProjection);
assert.match(initialize(true), /refusing to overwrite/);
assert.deepEqual(await read("published/site"), conflictingProjection);
await db.doc("published/site").delete();
await db.doc("skb/draft").set(baselineDraft);
await db.doc("skb/" + privateAsset).delete();
console.log(
  "PASS approved-snapshot initialization, idempotency, no-overwrite and draft/media privacy",
);
const base = "http://127.0.0.1:5050";
const recoveryPaths = [
  "skb/live",
  "skb/draft",
  "skb/archive",
  "skb/previous",
];
const captureRecords = async () =>
  Object.fromEntries(
    await Promise.all(
      recoveryPaths.map(async (path) => [path, await read(path)]),
    ),
  );
const assertRecords = async (records) => {
  for (const [path, record] of Object.entries(records))
    assert.deepEqual(await read(path), record, path);
};
const restoreEmulatorSnapshot = async (snapshot) =>
  db.runTransaction(async (tx) => {
    for (const [path, record] of Object.entries(snapshot.records))
      tx.set(db.doc(path), record);
    if (snapshot.published === null)
      tx.delete(db.doc("published/site"));
    else tx.set(db.doc("published/site"), snapshot.published);
  });
const initialRecoverySnapshot = {
  records: await captureRecords(),
  published: null,
};
const publicationDraft = structuredClone(hiddenDraft);
await db.doc("skb/draft").set({
  ...initialRecoverySnapshot.records["skb/draft"],
  json: JSON.stringify(publicationDraft),
});
await db.doc("skb/" + privateAsset).set({ bytes: Buffer.from([1, 2, 3]) });
const atomicDraft = await read("skb/draft");
const emulatorDocumentRoot =
  "projects/demo-skb/databases/(default)/documents/";
const atomicCommit = await fetch(api.slice(0, -1) + ":commit", {
  method: "POST",
  headers: {
    Authorization: "Bearer " + owner,
    "Content-Type": "application/json",
  },
  body: JSON.stringify({
    writes: [
      {
        update: {
          name: emulatorDocumentRoot + "skb/draft",
          fields: {
            revision: { integerValue: String(atomicDraft.revision + 1) },
            json: { stringValue: atomicDraft.json },
            uid: { stringValue: "local-test-admin" },
            assets: { arrayValue: { values: [] } },
          },
        },
        updateMask: { fieldPaths: ["revision", "json", "uid", "assets"] },
        updateTransforms: [
          { fieldPath: "modified", setToServerValue: "REQUEST_TIME" },
        ],
        currentDocument: { exists: true },
      },
      {
        update: {
          name: emulatorDocumentRoot + "roles/blocked",
          fields: { marker: { stringValue: "denied" } },
        },
        currentDocument: { exists: false },
      },
    ],
  }),
});
assert.equal(atomicCommit.status, 403);
assert.deepEqual(await read("skb/draft"), atomicDraft);
assert.equal(await read("roles/blocked"), undefined);

const safetyBrowser = await chromium.launch({ channel: "chrome" });
try {
  const pages = await Promise.all([
    safetyBrowser.newPage(),
    safetyBrowser.newPage(),
  ]);
  for (const page of pages) {
    page.setDefaultTimeout(6500);
    page.on("dialog", (dialog) => dialog.accept());
    await page.route("**/*", (route) =>
      new URL(route.request().url()).hostname === "127.0.0.1"
        ? route.continue()
        : route.abort(),
    );
    await page.goto(base + "/admin");
    await page.waitForURL("**/admin/login");
    await page
      .getByLabel("Email", { exact: true })
      .fill("local-test-admin@example.com");
    await page.getByLabel("Password", { exact: true }).fill(password);
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await page.getByText("Ready", { exact: false }).first().waitFor();
  }
  const first = pages[0];
  const privateBeforeStale = await captureRecords();
  await db.doc("skb/draft").update({ revision: atomicDraft.revision + 1 });
  await first.getByRole("button", { name: "Publish", exact: true }).click();
  await first
    .locator(".notice")
    .filter({ hasText: "draft changed in another session" })
    .waitFor();
  assert.deepEqual(await read("skb/live"), privateBeforeStale["skb/live"]);
  assert.deepEqual(
    await read("skb/archive"),
    privateBeforeStale["skb/archive"],
  );
  assert.deepEqual(
    await read("skb/previous"),
    privateBeforeStale["skb/previous"],
  );
  assert.equal(await read("published/site"), undefined);
  await db.doc("skb/draft").set(privateBeforeStale["skb/draft"]);

  const divergentDraft = structuredClone(publicationDraft);
  divergentDraft.settings.seoTitle.en = "unapproved-draft-content";
  await db.doc("skb/draft").update({ json: JSON.stringify(divergentDraft) });
  await first.reload();
  await first.getByText("Ready", { exact: false }).first().waitFor();
  await first.getByRole("button", { name: "Publish", exact: true }).click();
  await first
    .locator(".notice")
    .filter({ hasText: "first publication must match the current live content" })
    .waitFor();
  assert.equal(await read("published/site"), undefined);
  await assertRecords({
    ...privateBeforeStale,
    "skb/draft": {
      ...privateBeforeStale["skb/draft"],
      json: JSON.stringify(divergentDraft),
    },
  });
  await db.doc("skb/draft").set(privateBeforeStale["skb/draft"]);
  for (const page of pages) {
    await page.reload();
    await page.getByText("Ready", { exact: false }).first().waitFor();
  }

  await Promise.all(
    pages.map((page) =>
      page.getByRole("button", { name: "Publish", exact: true }).click(),
    ),
  );
  await Promise.all(
    pages.map((page) =>
      page.waitForFunction(
        () => {
        const notice = document.querySelector(".notice")?.textContent ?? "";
          return Boolean(notice && !notice.includes("Working"));
        },
        undefined,
        { timeout: 20000 },
      ),
    ),
  );
  const outcomes = await Promise.all(
    pages.map((page) => page.locator(".notice").innerText()),
  );
  assert.equal(
    outcomes.filter((notice) => notice.includes("Published")).length,
    1,
    outcomes.join(" | "),
  );
  assert.equal(
    outcomes.filter((notice) => notice.includes("draft changed")).length,
    1,
    outcomes.join(" | "),
  );
  const publicProjection = await read("published/site");
  assert.equal(publicProjection.revision, data.revision + 1);
  assert.deepEqual(publicProjection.assets, []);
  assert.deepEqual(JSON.parse(publicProjection.json), data.site);
  assert(!publicProjection.json.includes("phase3a-private-draft-marker"));
  assert(!publicProjection.json.includes("private administrative marker"));
  assert(!publicProjection.json.includes("private draft license"));
  assert(!publicProjection.json.includes(privateAsset));
  assert.equal(await status("published/site"), 200);
  assert.equal(await status("skb/" + privateAsset), 403);
  for (const path of recoveryPaths)
    assert.equal((await read(path)).revision, data.revision + 1, path);

  const repeatedPublisher = pages[outcomes[0].includes("Published") ? 1 : 0];
  const stableAfterFirstPublish = await captureRecords();
  await repeatedPublisher
    .getByRole("button", { name: "Publish", exact: true })
    .click();
  await repeatedPublisher
    .locator(".notice")
    .filter({ hasText: "draft changed in another session" })
    .waitFor();
  await assertRecords(stableAfterFirstPublish);
  assert.deepEqual(await read("published/site"), publicProjection);

  const postPublicationSnapshot = {
    records: await captureRecords(),
    published: await read("published/site"),
  };
  const publisher = pages[outcomes[0].includes("Published") ? 0 : 1];
  await publisher.reload();
  await publisher.getByText("Ready", { exact: false }).first().waitFor();
  const archiveConflict = structuredClone(
    postPublicationSnapshot.records["skb/archive"],
  );
  const archiveContent = JSON.parse(archiveConflict.json);
  archiveContent.settings.seoTitle.en += " archive conflict";
  archiveConflict.json = JSON.stringify(archiveContent);
  await db.doc("skb/archive").set(archiveConflict);
  const beforeArchiveConflict = await captureRecords();
  await publisher.getByRole("button", { name: "Publish", exact: true }).click();
  await publisher
    .locator(".notice")
    .filter({ hasText: "archive conflicts with live content" })
    .waitFor();
  await assertRecords(beforeArchiveConflict);
  assert.deepEqual(await read("published/site"), postPublicationSnapshot.published);
  await db
    .doc("skb/archive")
    .set(postPublicationSnapshot.records["skb/archive"]);

  const conflictingContent = JSON.parse(publicProjection.json);
  conflictingContent.settings.seoTitle.en += " conflict";
  const conflicting = {
    ...publicProjection,
    json: JSON.stringify(conflictingContent),
  };
  await db.doc("published/site").set(conflicting);
  const beforeConflict = await captureRecords();
  await publisher.getByRole("button", { name: "Publish", exact: true }).click();
  await publisher
    .locator(".notice")
    .filter({ hasText: "published site conflicts with live content" })
    .waitFor();
  await assertRecords(beforeConflict);
  assert.deepEqual(await read("published/site"), conflicting);

  for (const path of recoveryPaths)
    await db.doc(path).update({ revision: 99 });
  await restoreEmulatorSnapshot(initialRecoverySnapshot);
  await assertRecords(initialRecoverySnapshot.records);
  assert.equal(await read("published/site"), undefined);

  for (const path of recoveryPaths)
    await db.doc(path).update({ revision: 99 });
  await db.doc("published/site").set(conflicting);
  await restoreEmulatorSnapshot(postPublicationSnapshot);
  await assertRecords(postPublicationSnapshot.records);
  assert.deepEqual(
    await read("published/site"),
    postPublicationSnapshot.published,
  );

  await restoreEmulatorSnapshot(initialRecoverySnapshot);
  await db.doc("skb/" + privateAsset).delete();
  await assertRecords(initialRecoverySnapshot.records);
  assert.equal(await read("published/site"), undefined);
} finally {
  await safetyBrowser.close();
}
console.log(
  "PASS first-publication validation, stale/concurrent/conflicting attempts, atomic rollback and full emulator recovery",
);
const browser = await chromium.launch({ channel: "chrome" });
const baseRoutes = [
  "/",
  ...documents(site).map((page) => publicPath(site, page.slug)),
];
const publicRoutes = baseRoutes.flatMap((path) => [
  path,
  path === "/" ? "/ur" : "/ur" + path,
]);
for (const path of publicRoutes) {
  const response = await fetch(base + path);
  assert.equal(response.status, 200, path);
  const html = await response.text();
  const language =
    path === "/ur" || path.startsWith("/ur/") ? "ur" : "en";
  assert(html.includes(`lang="${language}"`), path);
  assert(html.includes('rel="canonical"'), path);
}
console.log(
  "PASS",
  publicRoutes.length,
  "bilingual public routes through Hosting emulator",
);
const rootResponse = await fetch(base + "/");
assert.equal(rootResponse.status, 200);
assert.equal(rootResponse.headers.get("x-content-type-options"), "nosniff");
assert.equal(
  rootResponse.headers.get("referrer-policy"),
  "strict-origin-when-cross-origin",
);
assert.equal(rootResponse.headers.get("cache-control"), "no-cache");
assert.equal(rootResponse.headers.get("strict-transport-security"), null);
const adminResponse = await fetch(base + "/admin/login");
assert.equal(adminResponse.status, 200);
assert.equal(adminResponse.headers.get("cache-control"), "private,no-store");
assert.equal(adminResponse.headers.get("x-robots-tag"), "noindex, nofollow");
assert.equal(
  adminResponse.headers.get("content-security-policy"),
  "frame-ancestors 'none'",
);
assert.equal(adminResponse.headers.get("x-frame-options"), "DENY");
assert.equal(adminResponse.headers.get("referrer-policy"), "no-referrer");
const cssFile = readdirSync("out/_next/static/css").find((name) =>
  name.endsWith(".css"),
);
assert(cssFile);
const cssResponse = await fetch(base + "/_next/static/css/" + cssFile);
assert.equal(
  cssResponse.headers.get("cache-control"),
  "public,max-age=31536000,immutable",
);
const fallbackResponse = await fetch(
  base + "/ur/guides/phase3a-not-built",
);
assert.equal(fallbackResponse.status, 200);
assert.equal(
  await fallbackResponse.text(),
  readFileSync("out/fallback.html", "utf8"),
);
console.log("PASS Hosting fallback and security/cache headers");
const a = await browser.newPage({ viewport: { width: 1440, height: 960 } }),
  p = await browser.newPage();
for (const page of [a, p]) {
  page.setDefaultTimeout(6500);
  page.on("pageerror", (e) => console.error(e.message.slice(0, 180)));
  await page.route("**/*", (r) =>
    new URL(r.request().url()).hostname === "127.0.0.1"
      ? r.continue()
      : r.abort(),
  );
}
a.on("dialog", (d) => d.accept());
const button = (name) =>
  a.getByRole("button", { name, exact: true }).first().click();
const label = (name) => a.getByLabel(name, { exact: true }).first();
const seen = (text) => a.getByText(text, { exact: false }).first().waitFor();
try {
  for (const width of [1440, 390]) {
    await p.setViewportSize({ width, height: 850 });
    await p.goto(base);
    await p.locator("main[lang=en]").waitFor();
    assert(await p.locator('a[href^="tel:"]').count());
    assert(await p.locator('a[href*="wa.me"]').count());
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
    );
    await p.locator("a.language").first().click();
    await p.locator("main[lang=ur]").waitFor();
    await p.reload();
    await p.locator("main[dir=rtl]").waitFor();
  }
  for (const path of [
    "/guides/" + site.articles[0].slug,
    "/ur/" + site.services[0].slug,
  ]) {
    assert.equal((await p.goto(base + path)).status(), 200);
    await p.locator(".website h1").first().waitFor();
  }
  console.log(
    "PASS desktop/mobile navigation, Urdu refresh, contact links, guide and service",
  );
  await a.goto(base + "/admin");
  await a.waitForURL("**/admin/login");
  for (const uid of ["visitor", "local-test-admin"]) {
    await label("Email").fill(uid + "@example.com");
    await label("Password").fill(password);
    await button("Sign in");
    if (uid === "visitor") await seen("Unable to continue");
  }
  await seen("Ready");
  console.log("PASS login gate, rejected non-owner and dashboard");
  await button("Publish");
  await a.locator(".notice").filter({ hasText: "Published" }).waitFor();
  const initialProjection = await read("published/site");
  assert.equal(initialProjection.revision, data.revision + 1);
  assert.deepEqual(JSON.parse(initialProjection.json), data.site);
  await button("Media library");
  const upload = async () => {
    await a
      .locator("input[type=file]")
      .setInputFiles("public/services/marriage-gold-rings.webp");
    await seen("Uploaded ·");
    return JSON.parse((await read("skb/draft")).json).media.at(-1).id;
  };
  const unused = await upload();
  await button("Delete unused image");
  await seen("Deleted");
  assert.equal(await read("skb/" + unused), undefined);
  const id = await upload();
  assert.equal(await status("skb/" + id), 403);
  assert.equal(await status("skb/" + id, "GET", visitor), 403);
  const bytes = (await read("skb/" + id)).bytes;
  assert(bytes.length <= 500000 && bytes.toString("ascii", 8, 12) === "WEBP");
  await label("Alternative text en").fill("Test photograph");
  await label("Alternative text ur").fill("تصویر");
  await label("License").fill("private-license-marker");
  await button("Services manager");
  await a
    .locator("label")
    .filter({ hasText: /^Image/ })
    .locator("select")
    .first()
    .selectOption(id);
  const marker = "Sample service for local preview";
  await label("Heading en").fill(marker);
  await a.frameLocator("iframe").getByText(marker).first().waitFor();
  await button("Page manager");
  await button("+ Add");
  await label("Slug").fill("local-test-page");
  await label("Heading en").fill("Fresh local page");
  await label("Heading ur").fill("نیا صفحہ");
  await label("Description en").fill("Local page description");
  await label("Description ur").fill("نیا صفحہ");
  await label("Include in next publication").check();
  await button("Save draft");
  await seen("Draft saved");
  assert.deepEqual(await read("published/site"), initialProjection);
  assert.equal(await status("skb/" + id), 403);
  await p.goto(base + "/" + site.services[0].slug);
  await p.locator(".website h1").first().waitFor();
  assert(!(await p.textContent("body")).includes(marker));
  console.log("PASS upload, delete, replace, draft preview and privacy");
  await button("Publish");
  await a.locator(".notice").filter({ hasText: "Published" }).waitFor();
  const published = await read("published/site");
  assert(!published.json.includes("private-license-marker"));
  assert(published.assets.includes(id));
  assert.equal(await status("skb/" + id), 200);
  assert.equal(await status("skb/" + id, "DELETE", owner), 403);
  await p.getByText(marker).first().waitFor();
  await p.waitForFunction(() =>
    [...document.images].some(
      (i) => i.src.startsWith("blob:") && i.naturalWidth,
    ),
  );
  for (const path of ["/local-test-page", "/ur/local-test-page"]) {
    assert.equal((await p.goto(base + path)).status(), 200);
    await p.locator(".website h1").first().waitFor();
    await p.reload();
    await p.locator(".website h1").first().waitFor();
  }
  await button("Dashboard");
  await button("Restore previous publication to draft");
  await seen("Restored to draft");
  assert.equal(await status("skb/" + id), 200);
  await button("Publish");
  await a.locator(".notice").filter({ hasText: "Published" }).waitFor();
  assert.equal(await status("skb/" + id), 403);
  await p
    .getByText("یہ صفحہ دستیاب نہیں ہے۔", { exact: false })
    .first()
    .waitFor();
  console.log(
    "PASS new direct URLs, refresh, restore, unpublish, media revocation",
  );
  await button("Sign out");
  await a.waitForURL("**/admin/login");
  await a.goto(base + "/admin");
  await a.waitForURL("**/admin/login");
  console.log(
    "PASS atomic publishing, live updates, public image display, deletion protection, logout",
  );
} catch (e) {
  console.log(
    a.url(),
    (await a.locator("body").innerText()).slice(600, 1100),
    p.url(),
  );
  throw e;
} finally {
  await browser.close();
  await db.terminate();
}
