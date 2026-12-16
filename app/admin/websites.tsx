"use client";

import { useState } from "react";
import { built } from "@/cms/content";
import { bi, groups, item, schema, type Site } from "@/cms/model";
import { newElement } from "@/cms/layout";
import { renameBrand } from "@/cms/brand";
import { SiteImport } from "./site-import";
import Studio from "./studio";

type DemoSite = { id: string; site: Site };

function load(key: string): DemoSite[] {
  const records: DemoSite[] = JSON.parse(localStorage.getItem(key) ?? "[]");
  return records.map(({ id, site }) => ({ id, site: schema.parse(site) }));
}

export default function Websites({ email, year, uid }: {
  email: string; year: number; uid: string;
}) {
  const key = "rohani-demo-sites:" + uid;
  const [showImport, setShowImport] = useState(false);
  const [screen, setScreen] = useState("production");
  const [sites, setSites] = useState<DemoSite[]>([]);
  const [name, setName] = useState("");
  const [urdu, setUrdu] = useState("");
  const [template, setTemplate] = useState("blank");
  const [error, setError] = useState("");

  function showWebsites() {
    window.scrollTo(0, 0);
    try { setSites(load(key)); setError(""); }
    catch { setError("Saved demo drafts could not be read in this browser."); }
    setScreen("websites");
  }
  function save(id: string, site: Site) {
    const records = load(key);
    const next = [...records.filter((row) => row.id !== id), { id, site: schema.parse(site) }];
    localStorage.setItem(key, JSON.stringify(next));
    setSites(next);
  }

  if (screen === "production") {
    return <Studio key={screen} email={email} year={year} onWebsites={showWebsites} />;
  }
  const active = sites.find((row) => row.id === screen);
  if (active) {
    return <Studio key={active.id} email={email} year={year} onWebsites={showWebsites}
      demo={{ site: active.site, save: (site) => save(active.id, site) }} />;
  }
  return <main className="studio websites-dashboard">
    <div className="workspace">
      <header>
        <h1>Websites</h1>
        <button type="button" className="publish" aria-expanded={showImport}
          onClick={() => setShowImport(!showImport)}>{showImport ? "Close importer" : "Import a website"}</button>
      </header>
      {showImport && <div className="editor website-card">
        <SiteImport onCreate={(site) => {
          const id = crypto.randomUUID();
          save(id, site);
          setShowImport(false);
          setScreen(id);
        }} />
      </div>}
      <div className="website-cards">
      <section className="editor website-card">
        <h2>Your websites</h2>
        <button type="button" onClick={() => setScreen("production")}>Open live website admin</button>
        {sites.map(({ id, site }) => (
          <p key={id}><button type="button" onClick={() => setScreen(id)}>
            Open {site.settings.brand.en} · Demo draft
          </button></p>
        ))}
      </section>
        <form className="editor website-card" onSubmit={(event) => {
          event.preventDefault();
          if (!name.trim() || !urdu.trim()) return;
          try {
            const brand = bi(name.trim(), urdu.trim());
            const base = renameBrand(built, brand);
            const site = template === "rohani" ? base : {
              ...base,
              ...Object.fromEntries(groups.map((group) => [group, []])),
              media: [],
              settings: { ...base.settings, og: "", tagline: bi("", ""), footer: bi("", ""), copyright: brand },
              sections: [item.parse({ id: "welcome", title: brand,
                layout: [{ ...newElement("Heading"), text: brand }] })],
            };
            const id = crypto.randomUUID();
            save(id, site);
            setScreen(id);
            setName("");
            setUrdu("");
          } catch (error) {
            setError(error instanceof Error ? error.message : "Could not create the demo.");
          }
        }}>
          <h2>New demo website</h2>
          <p>Demo drafts are saved in this browser. They have no public address.</p>
          <label>Website name<input required maxLength={100} value={name} onChange={(event) => setName(event.target.value)} /></label>
          <label>Urdu name<input required dir="rtl" maxLength={100} value={urdu} onChange={(event) => setUrdu(event.target.value)} /></label>
          <label>Template<select value={template} onChange={(event) => setTemplate(event.target.value)}>
            <option value="blank">Blank website</option>
            <option value="rohani">Rohani website copy</option>
          </select></label>
          <button type="submit">Create demo website</button>
        </form>
      </div>
      <p role="status">{error}</p>
    </div>
  </main>;
}
