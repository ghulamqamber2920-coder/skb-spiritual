"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { doc, onSnapshot } from "firebase/firestore";
import { database } from "./firebase";
import { built, builtRevision, metadata, resolve } from "./content";
import { project, schema } from "./model";
import Website from "./website";

function updateTag(
  selector: string,
  tag: string,
  attrs: Record<string, string>,
) {
  const el =
    document.head.querySelector(selector) ?? document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  if (!el.parentNode) document.head.append(el);
}

export default function PublicSite({
  path,
  year,
}: {
  path: string;
  year: number;
}) {
  const [view, set] = useState({
    site: built,
    path,
    query: "",
    ready: false,
    failed: false,
  });
  useEffect(() => {
    const url = new URL(location.href);
    function apply(site: typeof built, failed = false) {
      const query =
        url.searchParams.get("lang") ||
        (!url.pathname.startsWith("/ur/") && url.pathname !== "/ur"
          ? site.settings.language
          : "ur");
      set({ site, path: url.pathname, query, ready: true, failed });
    }
    return onSnapshot(
      doc(database(), "published", "site"),
      (snap) => {
        try {
          const d = snap.data();
          if (!d || d.revision < builtRevision) {
            apply(built);
            return;
          }
          apply(project(schema.parse(JSON.parse(d.json))));
        } catch {
          apply(built, true);
        }
      },
      () => apply(built, true),
    );
  }, []);
  const { site } = view;
  const { page, missing, language } = resolve(site, view.path, view.query);
  useEffect(() => {
    if (!view.ready) return;
    document.documentElement.lang = language;
    const m = metadata(site, page, language);
    document.title = missing ? "Page unavailable" : m.title;
    const meta = (name: string, content: string) =>
      updateTag('meta[name="' + name + '"]', "meta", { name, content });
    meta(
      "robots",
      (missing || !m.index ? "noindex" : "index") +
        ", " +
        (m.follow ? "follow" : "nofollow"),
    );
    if (missing) return;
    meta("description", m.description);
    if (site.settings.verification)
      meta("google-site-verification", site.settings.verification);
    updateTag("link[rel=canonical]", "link", {
      rel: "canonical",
      href: m.canonical,
    });
    for (const lang of ["en", "ur"] as const)
      updateTag('link[hreflang="' + lang + '"]', "link", {
        rel: "alternate",
        hreflang: lang,
        href: m[lang],
      });
    for (const [key, v] of Object.entries({
      title: m.title,
      description: m.description,
      url: m.canonical,
      image: m.image,
      locale: language === "ur" ? "ur_PK" : "en_US",
    })) {
      const property = "og:" + key,
        selector = 'meta[property="' + property + '"]';
      if (v) updateTag(selector, "meta", { property, content: v });
      else document.head.querySelector(selector)?.remove();
    }
  }, [site, page, language, missing, view.ready]);
  if (missing)
    return (
      <main style={{ padding: "12vh 8vw" }}>
        {!view.ready
          ? "Loading…"
          : view.failed
            ? "Unable to load this page."
            : language === "ur"
              ? "یہ صفحہ دستیاب نہیں ہے۔"
              : "This page is unavailable."}{" "}
        <Link href="/">Home</Link>
      </main>
    );
  return <Website site={site} page={page} year={year} language={language} />;
}
