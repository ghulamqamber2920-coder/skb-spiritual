"use client";
import {
  doc,
  getDocFromServer,
  runTransaction,
  serverTimestamp,
  type DocumentData,
} from "firebase/firestore";
import { authentication, database } from "./firebase";
import { signOut } from "firebase/auth";
import { compress } from "./compress";
import { built } from "./content";
import {
  groups,
  schema,
  project,
  publicationIssue,
  used,
  type Site,
} from "./model";

const ref = (id: string) => doc(database(), "skb", id);
const read = (data?: DocumentData): Site =>
  data ? schema.parse(JSON.parse(data.json)) : structuredClone(built);
const modified = (v: DocumentData | undefined) =>
  v?.modified?.toDate?.().toISOString() ?? v?.modified ?? "";
const assetIds = (site: Site) =>
  [...used(site)].filter((id) => id.startsWith("asset-"));
function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (value && typeof value === "object") {
    return `{${Object.entries(value)
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([key, item]) => `${JSON.stringify(key)}:${canonical(item)}`)
      .join(",")}}`;
  }
  return JSON.stringify(value) ?? "null";
}
function sameAssets(value: unknown, expected: string[]): boolean {
  if (
    !Array.isArray(value) ||
    !value.every((id): id is string => typeof id === "string")
  )
    return false;
  return canonical([...value].sort()) === canonical([...expected].sort());
}
function publishedSiteMatches(
  published: DocumentData,
  live: DocumentData,
  liveSite: Site,
): boolean {
  if (
    typeof published.json !== "string" ||
    !Number.isSafeInteger(published.revision) ||
    !Array.isArray(published.assets) ||
    !Array.isArray(live.assets) ||
    !sameAssets(live.assets, assetIds(liveSite))
  )
    return false;

  const publishedSite = project(read(published));
  const expectedSite = project(liveSite);
  return (
    published.revision === live.revision &&
    canonical(publishedSite) === canonical(expectedSite) &&
    sameAssets(published.assets, assetIds(expectedSite))
  );
}
function archiveMatchesLive(
  archive: DocumentData,
  live: DocumentData,
  liveSite: Site,
): boolean {
  return (
    typeof archive.json === "string" &&
    Number.isSafeInteger(archive.revision) &&
    archive.revision === live.revision &&
    canonical(project(read(archive))) === canonical(project(liveSite)) &&
    (archive.assets === undefined ||
      sameAssets(archive.assets, assetIds(liveSite)))
  );
}
function encode(site: Site) {
  const json = JSON.stringify(site);
  if (new TextEncoder().encode(json).length > 850000)
    throw Error("Content exceeds 850 KB.");
  return { json, assets: assetIds(site) };
}
async function load() {
  const [draft, live, previous] = await Promise.all(
    ["draft", "live", "previous"].map(async (id) =>
      (await getDocFromServer(ref(id))).data(),
    ),
  );
  return {
    site: read(draft ?? live),
    revision: draft?.revision ?? 0,
    publishedRevision: live?.revision ?? 0,
    modified: modified(draft),
    published: modified(live),
    previous: !!previous,
    protectedIds: [...used(read(live)), ...used(read(previous))],
  };
}
export function request(op: "load"): ReturnType<typeof load>;
export function request(
  op: string,
  body?: string | File,
  revision?: number,
): Promise<{ id: string }>;
export async function request(op: string, body?: string | File, revision = 0) {
  if (op === "logout") {
    await signOut(authentication());
    return { id: "" };
  }
  if (op === "load") return load();
  const user = authentication().currentUser;
  if (!user) throw Error("Sign in again.");
  const upload =
    op === "upload" && body instanceof File ? await compress(body) : null;
  const id = upload
    ? "asset-" + crypto.randomUUID()
    : op.split("&id=")[1] || "";
  const input =
    typeof body === "string" ? schema.safeParse(JSON.parse(body)) : null;
  if (input && !input.success)
    throw Error(
      input.error.issues
        .slice(0, 3)
        .map((e) => e.path.join(".") + " " + e.message)
        .join(" · "),
    );
  if (
    !Number.isSafeInteger(revision) ||
    revision < 0 ||
    !Number.isSafeInteger(revision + 1)
  )
    throw Error("The draft revision is invalid.");
  await runTransaction(database(), async (tx) => {
    const draft = (await tx.get(ref("draft"))).data();
    if ((draft?.revision ?? 0) !== revision)
      throw Error(
        "The draft changed in another session. Reload before editing.",
      );
    const live =
      op === "publish" || !draft
        ? (await tx.get(ref("live"))).data()
        : undefined;
    const before = read(draft ?? live);
    const record = {
      revision: revision + 1,
      modified: serverTimestamp(),
      uid: user.uid,
    };
    let site = input?.data ?? structuredClone(before);
    if (
      site.media.map((m) => m.id).join() !==
      before.media.map((m) => m.id).join()
    )
      throw Error("Use the library to change the media list.");
    if (upload) {
      if (site.media.length >= 250) throw Error("Library full.");
      site.media.push({
        id,
        alt: { en: "", ur: "" },
        license: "",
        source: "",
        credit: "",
      });
      tx.set(ref(id), { bytes: upload });
    } else if (op.startsWith("delete&id=")) {
      const published = read((await tx.get(ref("live"))).data());
      const previous = read((await tx.get(ref("previous"))).data());
      if (
        !/^asset-[a-f0-9-]{36}$/.test(id) ||
        !site.media.some((m) => m.id === id) ||
        [site, published, previous].some((s) => used(s).has(id))
      )
        throw Error("This asset is protected.");
      site.media = site.media.filter((m) => m.id !== id);
      tx.delete(ref(id));
    } else if (op === "restore") {
      const old = (await tx.get(ref("previous"))).data();
      if (!old) throw Error("No earlier publication.");
      const prev = read(old);
      for (const k of groups)
        prev[k].push(
          ...site[k].filter(
            (x) => !x.visible && !prev[k].some((a) => a.id === x.id),
          ),
        );
      site = {
        ...prev,
        media: site.media.map(
          (m) => prev.media.find((p) => p.id === m.id) ?? m,
        ),
      };
    } else if (op === "publish" && input) {
      const issue = publicationIssue(site);
      if (issue) throw Error(issue);
      const liveRecord = live;
      if (
        !liveRecord ||
        !Number.isSafeInteger(liveRecord.revision) ||
        liveRecord.revision > revision
      )
        throw Error("The live revision is ahead of the draft.");
      const [archiveSnapshot, publishedSnapshot] = await Promise.all([
        tx.get(ref("archive")),
        tx.get(doc(database(), "published", "site")),
      ]);
      const archive = archiveSnapshot.data();
      const content = project(site);
      const refs = used(content);
      const publication = { revision: record.revision, ...encode(content) };
      const liveSite = read(liveRecord);
      const expectedLiveSite = project(liveSite);
      if (
        archive &&
        !archiveMatchesLive(archive, liveRecord, expectedLiveSite)
      )
        throw Error(
          "The archive conflicts with live content; refusing to publish.",
        );
      if (publishedSnapshot.exists()) {
        const currentPublication = publishedSnapshot.data();
        if (
          !currentPublication ||
          !publishedSiteMatches(
            currentPublication,
            liveRecord,
            expectedLiveSite,
          )
        )
          throw Error(
            "The published site conflicts with live content; refusing to overwrite it.",
          );
      } else if (canonical(content) !== canonical(expectedLiveSite)) {
        throw Error(
          "The first publication must match the current live content.",
        );
      }
      const old = archive ?? liveRecord;
      tx.set(ref("previous"), { ...record, ...encode(read(old)) });
      tx.set(ref("archive"), {
        ...record,
        ...encode({
          ...content,
          media: site.media.filter((m) => refs.has(m.id)),
        }),
      });
      tx.set(ref("live"), { ...record, ...publication });
      tx.set(doc(database(), "published", "site"), publication);
    } else if (op !== "save" || !input) throw Error("Invalid operation.");
    tx.set(ref("draft"), { ...record, ...encode(site) });
  }).catch(async (error) => {
    const currentDraft = (await getDocFromServer(ref("draft"))).data();
    if ((currentDraft?.revision ?? 0) !== revision)
      throw new Error(
        "The draft changed in another session. Reload before editing.",
        { cause: error },
      );
    throw error;
  });
  return { id };
}
