"use client";
import { useEffect, useState } from "react";
import type { LayoutElement } from "@/cms/layout";
import { Photo } from "@/cms/media";
import {
  colors,
  defaults,
  groups,
  Group,
  item,
  Media,
  Site,
  used,
  routes,
  incomplete,
  publicationIssue,
  publicPath,
  replaceImage,
} from "@/cms/model";
import { request } from "@/cms/repository";
import { authentication } from "@/cms/firebase";
import { reset } from "./login";
import { Both, Check, Color, Contrast, Field, Pick } from "./fields";
import { Entry } from "./entry";
import { LayoutEditor, LayoutSelection } from "./layout-editor";
import { Leads } from "./leads";
import { ImportDocument } from "./import-document";
import { Preview } from "./preview";
import { renameBrand } from "@/cms/brand";
import type { Pair, Item } from "@/cms/model";

const titles = {
  Dashboard: "Dashboard",
  Builder: "Visual layout builder",
  Leads: "Website leads",
  Import: "Import a page",
  sections: "Homepage editor",
  pages: "Page manager",
  services: "Services manager",
  Media: "Media library",
  Theme: "Appearance & theme",
  menu: "Navigation",
  footer: "Footer",
  articles: "Articles & blog",
  videos: "Videos",
  testimonials: "Testimonials",
  faqs: "FAQs",
  steps: "Consultation steps",
  highlights: "Highlights",
  SEO: "SEO manager",
  Languages: "Language manager",
  Contact: "Contact settings",
  social: "Social profiles",
  Ads: "Google Ads & analytics",
  Website: "Website settings",
  Profile: "Profile & security",
};
type Tab = keyof typeof titles;
type State = {
  site: Site;
  revision: number;
  publishedRevision: number;
  modified: string;
  published: string;
  previous: boolean;
  protectedIds: string[];
};
const fields = {
  Website: ["brand", "tagline", "footer", "copyright", "disclaimer"],
  SEO: [
    "seoTitle",
    "seoDescription",
    "canonical",
    "og",
    "noindex",
    "nofollow",
    "sitemap",
    "verification",
  ],
  Ads: ["analytics", "ads", "pixel"],
  Contact: [
    "whatsapp",
    "telephone",
    "greeting",
    "email",
    "location",
    "consult",
    "call",
    "floating",
    "bottom",
  ],
  Languages: ["language"],
} as const;
const labels: Record<string, string> = {
  green: "Primary",
  deep: "Secondary",
  ivory: "Main background",
  ink: "Body text",
  card: "Card background",
  buttonText: "Button text",
  og: "Open Graph image",
  analytics: "Google Analytics · G-…",
  ads: "Google Ads · AW-…",
  pixel: "Meta Pixel ID",
  verification: "Search Console verification",
  language: "Default language",
  floating: "Floating WhatsApp",
  bottom: "Mobile contact bar",
  consult: "Consultation label",
  call: "Call label",
  footer: "Footer description",
  canonical: "Homepage canonical URL · https://…",
  sitemap: "Generate sitemap",
};
const label = (k: string) =>
  labels[k] || k[0].toUpperCase() + k.slice(1).replace(/([A-Z])/g, " $1");
const when = (v: string) => (v ? new Date(v).toLocaleString() : "Not yet");
const hostingTrigger = process.env.NEXT_PUBLIC_SKB_HOSTING_TRIGGER_URL;
export default function Studio({
  email,
  year,
  demo,
  onWebsites,
}: {
  email: string;
  year: number;
  demo?: { site: Site; save: (site: Site) => void };
  onWebsites: () => void;
}) {
  const [stagedBody, setStagedBody] = useState<{ entryId: string; draft: Item }>();
  const [selectedBlock, setSelectedBlock] = useState("");
  const [importDraft, setImportDraft] = useState<Item>();
  const [builderPage, setBuilderPage] = useState<Item>();
  const [undo, setUndo] = useState<Site[]>([]);
  const [redo, setRedo] = useState<Site[]>([]);
  const [state, set] = useState<State | undefined>(demo ? { site: demo.site, revision: 0, publishedRevision: 0, modified: "", published: "", previous: false, protectedIds: [] } : undefined),
    [tab, select] = useState<Tab>("Dashboard"),
    [index, choose] = useState(0),
    [note, say] = useState(demo ? "Demo draft · saved in this browser" : "Loading…"),
    [dirty, mark] = useState(false),
    [busy, wait] = useState(false),
    [filter, search] = useState(""),
    [mode, filterBy] = useState("All"),
    [show, preview] = useState(true),
    [detail, view] = useState(true);
  const [hosting, setHosting] = useState<"idle" | "starting" | "queued" | "retry" | "live">("idle");
  const publishedRevision = state?.publishedRevision;
  useEffect(() => {
    if (!hostingTrigger || !publishedRevision || hosting === "starting" || hosting === "live") return;
    const abort = new AbortController();
    const started = Date.now();
    async function checkHosting() {
      try {
        const response = await fetch("/hosting-revision.json", {
          cache: "no-store",
          signal: abort.signal,
        });
        if (response.ok && (await response.json()).revision === publishedRevision) {
          if (!abort.signal.aborted) setHosting("live");
          return;
        }
      } catch {
        // A deployment or connection may be temporarily unavailable.
      }
      if (!abort.signal.aborted && (hosting === "idle" || Date.now() - started >= 10 * 60_000))
        setHosting("retry");
    }
    void checkHosting();
    const timer = window.setInterval(checkHosting, 15_000);
    return () => {
      abort.abort();
      window.clearInterval(timer);
    };
  }, [hosting, publishedRevision]);
  useEffect(() => {
    if (demo) return;
    request("load")
      .then((data) => {
        set(data);
        say("Ready");
      })
      .catch((e) => say(e.message));
  }, [demo]);
  useEffect(() => {
    if (!dirty) return;
    function warn(e: BeforeUnloadEvent) {
      e.preventDefault();
      e.returnValue = true;
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  function go(k: Tab) {
    setStagedBody(undefined);
    setSelectedBlock("");
    select(k);
    choose(0);
    search("");
    filterBy("All");
    view(true);
    // Keep the preview visible while switching between pages and content.
  }
  async function logout() {
    if (dirty && !confirm("Discard unsaved edits and sign out?")) return;
    try {
      await request("logout");
      mark(false);
      location.replace("/admin/login");
    } catch {
      say("Sign out failed. Retry.");
    }
  }
  if (!state)
    return (
      <main className="access">
        <div>
          <p>{note}</p>
          <button onClick={() => { if (!dirty || confirm("Leave without saving these changes?")) onWebsites(); }}>Websites</button>
            <button onClick={logout}>Sign out</button>
        </div>
      </main>
    );
  const { site, revision, modified, published, previous, protectedIds } = state;
  const c = site.settings,
    theme = site.theme;
  const group = groups.find((k) => k === tab);
  const rows = group ? site[group] : [],
    x = rows[index];
  const query = filter.trim().toLowerCase();
  const matches = rows.map((entry, position) => ({ entry, position })).filter(({ entry }) =>
    !query || [entry.title.en, entry.title.ur, entry.extra.en, entry.extra.ur,
      entry.slug, entry.id, entry.category.en, entry.category.ur, publicPath(site, entry.slug)]
      .some((value) => value.toLowerCase().includes(query)));
  const selected =
    group && routes.some((k) => k === group) && detail ? x : undefined;
  const stagedImport = x && stagedBody?.entryId === x.id ? stagedBody.draft : undefined;
  const pagePreview = selected && stagedImport
    ? { ...selected, layout: stagedImport.layout, presentation: stagedImport.presentation, blocks: [] }
    : selected;
  const refs = used(site);
  const issue = publicationIssue(site);
  const home = (tab === "Dashboard" || tab === "sections") ? site.sections.find((row) => row.id === "imported-home" && row.layout) : undefined;
  function editPreviewPage(patch: Partial<Item>) {
    if (home && patch.layout) {
      change({ sections: site.sections.map((row) => row.id === home.id ? { ...row, layout: patch.layout } : row) });
    } else if (tab === "Import" && importDraft) {
      setImportDraft({ ...importDraft, ...patch });
    } else if (stagedImport && x && patch.layout) {
      setStagedBody({ entryId: x.id, draft: { ...stagedImport, ...patch } });
    } else if (group && selected) {
      change({ [group]: rows.map((row) => row.id === selected.id ? { ...row, ...patch } : row) });
    }
  }
  function change(patch: Partial<Site>) {
    setUndo((history) => [...history.slice(-29), site]);
    setRedo([]);
    set({ ...state!, site: { ...site, ...patch } });
    mark(true);
    say("Unsaved changes");
  }
  function replay(direction: "undo" | "redo") {
    const back = direction === "undo";
    const history = back ? undo : redo;
    const next = history.at(-1);
    if (!next) return;
    (back ? setUndo : setRedo)(history.slice(0, -1));
    (back ? setRedo : setUndo)((items) => [...items, site]);
    set({ ...state!, site: next });
    mark(true);
    say(back ? "Undone" : "Redone");
  }
  function media(i: number, patch: Partial<Media>) {
    change({
      media: site.media.map((m, j) => (i === j ? { ...m, ...patch } : m)),
    });
  }
  async function startHosting(revision: number) {
    if (!hostingTrigger) return;
    setHosting("starting");
    try {
      const user = authentication().currentUser;
      if (!user) throw Error("Sign in again.");
      const token = await user.getIdToken();
      const response = await fetch(hostingTrigger, {
        method: "POST",
        headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
        body: JSON.stringify({ revision }),
        redirect: "error",
        signal: AbortSignal.timeout(15_000),
      });
      if (response.status !== 202) throw Error("Hosting build was not queued.");
      setHosting("queued");
    } catch {
      setHosting("retry");
    }
  }
  async function run(op: string, file?: File) {
    if (demo) {
      if (op !== "save") { say("This action is available for the live site."); return; }
      try {
        demo.save(site);
        mark(false);
        say("Demo draft saved in this browser");
      } catch (error) {
        say(error instanceof Error ? error.message : "Could not save the demo draft.");
      }
      return;
    }
    if (
      op === "publish" &&
      (issue ||
        !confirm("Publish all visible content and settings to the live site?"))
    ) {
      if (issue) say(issue);
      return;
    }
    if (
      op === "restore" &&
      !confirm("Replace the draft with the previous publication?")
    )
      return;
    if (
      op.startsWith("delete") &&
      !confirm("Permanently delete this unused photo?")
    )
      return;
    wait(true);
    say("Working…");
    try {
      let rev = revision;
      if ((file || op.startsWith("delete")) && dirty) {
        await request("save", JSON.stringify(site), rev++);
        set({ ...state!, revision: rev });
        mark(false);
      }
      const result = await request(
        op,
        file ||
          (["publish", "save"].includes(op) ? JSON.stringify(site) : undefined),
        rev,
      );
      if (op === "publish") {
        mark(false);
        say("Published");
        set((current) => current && { ...current, publishedRevision: rev + 1 });
        void startHosting(rev + 1);
      }
      const data: State = await request("load");
      set(data);
      setUndo([]);
      setRedo([]);
      mark(false);
      if (file) {
        search("");
        filterBy("All");
        choose(data.site.media.findIndex((m) => m.id === result.id));
      }
      say(
        op === "publish"
          ? "Published"
          : file
            ? "Uploaded · add alt text and licensing"
            : op === "restore"
              ? "Restored to draft"
              : op === "save"
                ? "Draft saved"
                : "Deleted",
      );
    } catch (e) {
      say(e instanceof Error ? e.message : "Request failed");
    } finally {
      wait(false);
    }
  }
  function move(from: number, to: number) {
    if (
      !group ||
      from < 0 ||
      from >= rows.length ||
      to < 0 ||
      to >= rows.length
    )
      return;
    const sorted = rows.slice();
    sorted.splice(to, 0, ...sorted.splice(from, 1));
    change({ [group]: sorted });
    choose(to);
  }
  function setting(k: keyof Site["settings"]) {
    const value = c[k],
      name = label(k);
    const props = {
      name,
      set: (v: unknown) => change({ settings: { ...c, [k]: v } }),
    };
    if (typeof value === "object")
      return <Both {...props} key={k} value={value} />;
    if (typeof value === "boolean")
      return <Check {...props} key={k} value={value} />;
    if (k === "og")
      return <Pick {...props} key={k} site={site} value={value} />;
    return (
      <Field
        {...props}
        key={k}
        value={value}
        options={k === "language" ? ["en", "ur"] : undefined}
      />
    );
  }
  return (
    <LayoutSelection.Provider value={{ id: selectedBlock, select: setSelectedBlock }}>
    <main className="studio">
      <aside className="simple-sidebar">
        <strong>✦ SKB Admin</strong>
        <p className="sidebar-caption">Manage your website</p>
        <nav aria-label="Admin navigation">
          {([
            ["Overview", ["Dashboard", "Website", "Contact"]],
            ["Website content", ["sections", "pages", "services", "articles", "Media", "Import"]],
            ["Design", ["Builder", "Theme", "menu", "footer"]],
            ["More content", ["videos", "testimonials", "faqs", "steps", "highlights"]],
            ["Marketing & account", ["Leads", "SEO", "Languages", "social", "Ads", "Profile"]],
          ] as [string, Tab[]][]).map(([heading, tabs]) => (
            <details key={heading} open={tabs.includes(tab) || heading === "Overview"}>
              <summary>{heading}</summary>
              {tabs.map((k) => (
                <button key={k} aria-current={tab === k ? "page" : undefined}
                  aria-pressed={tab === k} onClick={() => go(k)}>
                  {titles[k]}
                </button>
              ))}
            </details>
          ))}
        </nav>
        <select aria-label="Manage" value={tab} onChange={(e) => go(e.target.value as Tab)}>
          {Object.entries(titles).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </aside>
      <div className="workspace">
        <header>
          <div>
            <small>SKB WEBSITE MANAGER</small>
            <h1>{titles[tab]}</h1>
          </div>
          <div className="tools">
            <button disabled={busy || !undo.length} onClick={() => replay("undo")}>Undo</button>
            <button disabled={busy || !redo.length} onClick={() => replay("redo")}>Redo</button>
            <button onClick={() => preview(!show)}>
              {show ? "Hide live preview" : "Show live preview"}
            </button>
            <button disabled={busy} onClick={() => run("save")}>
              Save changes
            </button>
            <button
              className="publish"
              disabled={!!demo || busy}
              onClick={() => run("publish")}
            >
              Publish website
            </button>
            <button onClick={() => { if (!dirty || confirm("Leave without saving these changes?")) onWebsites(); }}>Websites</button>
            <button onClick={logout}>Sign out</button>
          </div>
        </header>
        <div className="notice" role="status">
          {note} · Draft {revision} · {when(modified)}
        </div>
        {hostingTrigger && hosting !== "idle" && (
          <div className="notice" role="status">
            {hosting === "live"
              ? "Website live"
              : hosting === "retry"
                ? "Hosting is still on an earlier revision."
                : "Updating the hosted website…"}
            {hosting === "retry" && publishedRevision && (
              <button disabled={busy} onClick={() => startHosting(publishedRevision)}>
                Retry Hosting update
              </button>
            )}
          </div>
        )}
        <div className={show ? "panes live-editor-layout" : "single"}>
          <fieldset disabled={busy} className="editor">
            {tab === "Leads" && (demo ? <p>Lead collection is unavailable for browser-only demos.</p> : <Leads />)}
            {tab === "Import" && <ImportDocument site={site} change={change} draft={importDraft} setDraft={(draft) => { setImportDraft(draft); if (draft) preview(true); }} onAdded={(destination, position) => { go(destination); choose(position); }} />}
            {tab === "Builder" && <LayoutEditor site={site} change={change} previewTarget={setBuilderPage} />}
            {tab === "Dashboard" && (
              <div className="quick-start">
                <h2>What would you like to update?</h2>
                <p>Choose a section below. Save your changes, then publish when ready.</p>
                <div className="quick-actions">
                  <button type="button" onClick={() => { setBuilderPage(undefined); go("Builder"); }}>Visual layout builder</button>
                  <button type="button" onClick={() => go("Website")}>Business name & details</button>
                  <button type="button" onClick={() => go("sections")}>Homepage</button>
                  <button type="button" onClick={() => go("services")}>Services & child pages</button>
                  <button type="button" onClick={() => go("articles")}>Blog articles</button>
                  <button type="button" onClick={() => go("pages")}>All pages</button>
                  <button type="button" onClick={() => go("Media")}>Photo library</button>
                  <button type="button" onClick={() => go("Contact")}>WhatsApp & contact</button>
                  <button type="button" onClick={() => go("Theme")}>Colors & appearance</button>
                </div>
              </div>
            )}
            {tab === "Dashboard" && (
              <>
                <small>LAST PUBLICATION</small>
                <h2>{when(published)}</h2>
                <p>{issue || "Visible entries pass the publication checks."}</p>
                <div className="duo">
                  {(
                    [
                      "sections",
                      "services",
                      "pages",
                      "articles",
                      "videos",
                      "testimonials",
                    ] as Group[]
                  ).map((k) => (
                    <button key={k} onClick={() => go(k)}>
                      {titles[k]} · {site[k].filter((v) => v.visible).length}/
                      {site[k].length}
                    </button>
                  ))}
                </div>
                <button disabled={!previous} onClick={() => run("restore")}>
                  Restore previous publication to draft
                </button>
                <p>
                  Save privately as often as needed. Publish applies all visible
                  entries together. Hidden entries stay in the draft.{" "}
                  {hostingTrigger
                    ? "Publishing also starts a Hosting update for static pages and search metadata."
                    : "Rebuild and redeploy to refresh static pages, search metadata and social images."}
                </p>
                <a href="/" target="_blank" rel="noopener">
                  Visit public site ↗
                </a>
              </>
            )}
            {group && (
              <section className="content-manager">
                <div className="page-finder">
                  <label htmlFor="entry-search">Find a {tab === "articles" ? "blog article" : tab === "services" ? "service or child page" : "page or section"}</label>
                  <input id="entry-search" type="search" value={filter} onChange={e => search(e.target.value)} placeholder="Search by title, URL or category…" />
                  <small>{matches.length} of {rows.length} entries · Select one to edit</small>
                </div>
                <div className="entries" aria-label="Matching entries" tabIndex={0}>
                  {!matches.length && <p>No matches in {titles[tab]}.</p>}
                  {matches.map(({ entry: a, position: i }) => (
                    <div
                      draggable
                      onDragStart={(e) =>
                        e.dataTransfer.setData("text/plain", String(i))
                      }
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={(e) => {
                        e.preventDefault();
                        const n = Number(e.dataTransfer.getData("text/plain"));
                        if (Number.isInteger(n)) move(n, i);
                      }}
                      key={a.id}
                    >
                      <button
                        aria-pressed={index === i}
                        onClick={() => { setStagedBody(undefined); setSelectedBlock(""); choose(i); view(true); }}
                      >
                        <span className="entry-title">{a.title.en || a.title.ur || a.id}</span>
                        {(a.slug || !a.visible) && <small>{a.slug && publicPath(site, a.slug)}{!a.visible && (a.slug ? " · Hidden draft" : "Hidden draft")}</small>}
                      </button>
                      <button
                        aria-label="Move up"
                        disabled={!i}
                        onClick={() => move(i, i - 1)}
                      >
                        ↑
                      </button>
                      <button
                        aria-label="Move down"
                        disabled={i === rows.length - 1}
                        onClick={() => move(i, i + 1)}
                      >
                        ↓
                      </button>
                    </div>
                  ))}
                </div>
                <div className="tools content-manager-actions">
                  {group !== "sections" && (
                    <>
                      <button
                        onClick={() => {
                          const id = crypto.randomUUID();
                          change({
                            [group]: [
                              ...rows,
                              item.parse({ id, visible: false }),
                            ],
                          });
                          choose(rows.length);
                        }}
                      >
                        + Add
                      </button>
                      {x && (
                        <button
                          onClick={() => {
                            if (confirm("Remove this entry from the draft?")) {
                              change({
                                [group]: rows.filter((_, i) => i !== index),
                              });
                              choose(0);
                            }
                          }}
                        >
                          Remove
                        </button>
                      )}
                    </>
                  )}
                  {routes.some((k) => k === group) && x && (
                    <button onClick={() => view(!detail)}>
                      {detail ? "Preview homepage" : "Preview page"}
                    </button>
                  )}
                </div>
                {x && (
                  <div className="selected-page-info">
                    <strong>Editing: {x.title.en || x.id}</strong>
                    <span>{x.visible ? "Included in publication" : "Hidden draft"} {x.slug ? " · " + publicPath(site, x.slug) : ""}</span>
                  </div>
                )}
                {x && (
                  <Entry
                    key={group + ":" + x.id}
                    importDraft={stagedImport}
                    setImportDraft={(draft) => {
                      setStagedBody(draft ? { entryId: x.id, draft } : undefined);
                      if (draft) { view(true); preview(true); }
                    }}
                    site={site}
                    group={group}
                    x={x}
                    update={(patch) =>
                      change({
                        [group]: rows.map((r, i) =>
                          i === index ? { ...r, ...patch } : r,
                        ),
                      })
                    }
                  />
                )}
              </section>
            )}
            {tab === "Media" && demo && <p>Demo sites can use template images. Live uploads are unavailable in demos.</p>}
            {tab === "Media" && !demo && (
              <>
                <label>
                  Upload · JPEG, PNG or WebP up to 8 MB
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      e.target.value = "";
                      if (f) {
                        if (
                          f.size > 8388608 ||
                          !["image/png", "image/jpeg", "image/webp"].includes(
                            f.type,
                          )
                        )
                          say("Choose a JPEG, PNG or WebP up to 8 MB");
                        else run("upload", f);
                      }
                    }}
                  />
                </label>
                <p>
                  Uploading or deleting saves your draft. Select an image in any
                  editor to replace the current one.
                </p>
                <Field name="Search photos" value={filter} set={search} />
                <Field
                  name="Filter"
                  options={["All", "Used", "Unused", "Uploads"]}
                  value={mode}
                  set={filterBy}
                />
                {site.media.map((m, i) => {
                  const locked = refs.has(m.id) || protectedIds.includes(m.id),
                    upload = m.id.startsWith("asset-");
                  if (
                    !JSON.stringify(m)
                      .toLowerCase()
                      .includes(filter.toLowerCase()) ||
                    (mode === "Used" && !locked) ||
                    (mode === "Unused" && locked) ||
                    (mode === "Uploads" && !upload)
                  )
                    return null;
                  return (
                    <div className="asset" key={m.id}>
                      <button
                        aria-pressed={index === i}
                        onClick={() => choose(i)}
                      >
                        <Photo
                          width={320}
                          height={180}
                          id={m.id}
                          alt={m.alt.en}
                        />
                        {m.alt.en || m.id} · {locked ? "Referenced" : "Unused"}
                      </button>
                      {index === i && (
                        <>
                          <Both
                            name="Alternative text"
                            value={m.alt}
                            set={(alt) => media(i, { alt })}
                          />
                          {(["license", "source", "credit"] as const).map(
                            (k) => (
                              <Field
                                key={k}
                                name={label(k)}
                                value={m[k]}
                                set={(v) => media(i, { [k]: v })}
                              />
                            ),
                          )}
                          {refs.has(m.id) && (
                            <label>
                              Replace everywhere in this draft
                              <select
                                value=""
                                onChange={(e) => {
                                  if (
                                    e.target.value &&
                                    confirm(
                                      "Replace all draft references to this photo?",
                                    )
                                  )
                                    change(
                                      replaceImage(site, m.id, e.target.value),
                                    );
                                }}
                              >
                                <option value="">Choose replacement</option>
                                {site.media
                                  .filter((a) => a.id !== m.id)
                                  .map((a) => (
                                    <option key={a.id} value={a.id}>
                                      {a.alt.en || a.id}
                                    </option>
                                  ))}
                              </select>
                            </label>
                          )}
                          {upload && (
                            <button
                              disabled={locked}
                              onClick={() => run("delete&id=" + m.id)}
                            >
                              Delete unused image
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  );
                })}
              </>
            )}
            {tab === "Theme" && (
              <>
                <button
                  onClick={() =>
                    confirm("Reset all theme values?") &&
                    change({ theme: defaults })
                  }
                >
                  Reset to defaults
                </button>
                <div className="duo">
                  {(Object.keys(colors) as (keyof typeof colors)[]).map((k) => (
                    <Color
                      key={k}
                      name={label(k)}
                      value={theme[k]}
                      set={(v) => change({ theme: { ...theme, [k]: v } })}
                    />
                  ))}
                </div>
                <p>Body, headings, buttons and cards</p>
                <div className="duo">
                  <Contrast a={theme.ink} b={theme.ivory} />
                  <Contrast a={theme.heading} b={theme.ivory} />
                  <Contrast a={theme.buttonText} b={theme.button} />
                  <Contrast a={theme.ink} b={theme.card} />
                </div>
                <Field
                  name="Heading font"
                  options={[
                    "Inter Variable",
                    "Fraunces Variable",
                    "Arial",
                    "Georgia",
                    "Tahoma",
                    "system-ui",
                  ]}
                  value={theme.display}
                  set={(v) =>
                    change({
                      theme: { ...theme, display: v as typeof theme.display },
                    })
                  }
                />
                <Field
                  name="Body font"
                  options={[
                    "Inter Variable",
                    "Fraunces Variable",
                    "Arial",
                    "Georgia",
                    "Tahoma",
                    "system-ui",
                  ]}
                  value={theme.font}
                  set={(v) =>
                    change({
                      theme: { ...theme, font: v as typeof theme.font },
                    })
                  }
                />
                {(["radius", "spacing"] as const).map((k) => (
                  <Field
                    key={k}
                    name={label(k) + " (px)"}
                    type="number"
                    value={String(theme[k])}
                    set={(v) => change({ theme: { ...theme, [k]: Number(v) } })}
                  />
                ))}
              </>
            )}
            {tab === "Website" && (
              <BrandRename
                key={JSON.stringify(c.brand)}
                current={c.brand}
                onApply={(next) => {
                  if (!confirm("Update the business name across all website text, pages, SEO and templates in the draft? Review the preview before publishing.")) return;
                  try {
                    change(renameBrand(site, next));
                    say("Brand updated across the draft. Review and publish to go live.");
                  } catch (error) {
                    say(error instanceof Error ? error.message : "Invalid brand name");
                  }
                }}
              />
            )}
            {tab in fields && fields[tab as keyof typeof fields].filter((k) => k !== "brand").map(setting)}
            {tab === "SEO" && (
              <p>
                Individual SEO fields are in each page, article and service. Set
                your HTTPS homepage URL before indexing.
              </p>
            )}
            {tab === "Languages" && (
              <>
                {groups.map((k) => (
                  <button key={k} onClick={() => go(k)}>
                    {titles[k]} ·{" "}
                    {
                      site[k].filter(
                        (a) =>
                          a.title.en &&
                          a.title.ur &&
                          !incomplete(a).length &&
                          a.blocks.every((b) => !incomplete(b).length),
                      ).length
                    }
                    /{site[k].length} translated
                  </button>
                ))}
                <p>{incomplete(c).join(", ")}</p>
              </>
            )}
            {tab === "Ads" && (
              <p>
                Only validated IDs are accepted. Visitor consent is required on
                each page. Preview never loads trackers.
              </p>
            )}
            {tab === "Profile" && (
              <>
                <h2>{email}</h2>
                <p>
                  This tab stays signed in for up to one hour. Firestore rules
                  control owner access.
                </p>
                <button
                  onClick={() =>
                    reset(email)
                      .then(() => say("Check your email"))
                      .catch(() => say("Reset failed"))
                  }
                >
                  Send password reset
                </button>
              </>
            )}
          </fieldset>
          {show && (
            <section className="live-preview-pane" aria-label="Live draft website preview">
              <Preview homepageLayout={home?.layout} onEditLayout={(layout: LayoutElement[]) => editPreviewPage({ layout })} onEditPage={tab === "Import" || (tab !== "Builder" && selected) ? editPreviewPage : undefined} selectedBlock={selectedBlock} onSelectBlock={((tab === "Import" && importDraft?.layout) || (tab !== "Builder" && pagePreview?.layout) || home?.layout) ? setSelectedBlock : undefined} site={site} page={tab === "Import" ? importDraft : tab === "Builder" ? [...site.pages, ...site.services, ...site.articles].find((row) => row.id === builderPage?.id) : pagePreview} year={year} />
            </section>
          )}
        </div>
      </div>
    </main>
    </LayoutSelection.Provider>
  );
}

function BrandRename({ current, onApply }: { current: Pair; onApply: (next: Pair) => void }) {
  const [next, setNext] = useState<Pair>(current);

  const changed = next.en.trim() !== current.en || next.ur.trim() !== current.ur;
  return (
    <section aria-label="Global business name">
      <h2>Global business name</h2>
      <p>Change the name once in both languages. Apply replaces existing occurrences in draft page content, navigation, footer, SEO and consultation text. URLs and identifiers remain unchanged. Review the preview, save, then publish.</p>
      <Both name="Business name" value={next} set={setNext} />
      <button type="button" disabled={!changed || !next.en.trim() || !next.ur.trim()} onClick={() => onApply(next)}>Apply name across website draft</button>
    </section>
  );
}
