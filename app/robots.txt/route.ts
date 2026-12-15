import { built, origin } from "@/cms/content";
export const dynamic = "force-static";
export function GET() {
  const c = built.settings;
  const host = c.canonical ? new URL(c.canonical).origin : origin;
  return new Response(
    "User-agent: *\nDisallow: /admin\n" +
      (c.sitemap && !c.noindex ? "Sitemap: " + host + "/sitemap.xml\n" : ""),
  );
}
