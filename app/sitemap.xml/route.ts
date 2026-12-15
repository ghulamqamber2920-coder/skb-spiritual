import { built, paths, resolve, metadata } from "@/cms/content";
export const dynamic = "force-static";
export function GET() {
  const urls = built.settings.sitemap
    ? paths(built).flatMap((path) => {
        const { page, language } = resolve(built, path);
        const m = metadata(built, page, language);
        return m.index
          ? [
              "<url><loc>" +
                m.canonical.replaceAll("&", "&amp;") +
                "</loc></url>",
            ]
          : [];
      })
    : [];
  return new Response(
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
      urls.join("") +
      "</urlset>",
    { headers: { "Content-Type": "application/xml" } },
  );
}
