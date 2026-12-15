import type { Metadata } from "next";
import { built, metadata, resolve } from "./content";
import PublicSite from "./public-site";

export function pageMetadata(path: string): Metadata {
  const { page, language } = resolve(built, path);
  const m = metadata(built, page, language);
  return {
    title: m.title,
    description: m.description,
    alternates: { canonical: m.canonical, languages: { en: m.en, ur: m.ur } },
    robots: { index: m.index, follow: m.follow },
    verification: { google: built.settings.verification || undefined },
    openGraph: {
      title: m.title,
      description: m.description,
      url: m.canonical,
      locale: language === "ur" ? "ur_PK" : "en_US",
      images: m.image ? [{ url: m.image, alt: m.alt }] : [],
    },
  };
}
export function Public({ path }: { path: string }) {
  return <PublicSite path={path} year={new Date().getUTCFullYear()} />;
}
