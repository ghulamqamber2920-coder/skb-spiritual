const project = "skb-spiritual";
const documents =
  "https://firestore.googleapis.com/v1/projects/" + project +
  "/databases/(default)/documents";
const workflow =
  "https://api.github.com/repos/ghulamqamber2920-coder/skb-spiritual/" +
  "actions/workflows/firebase-hosting-live.yml/dispatches";
const origins = new Set([
  "https://rohanischolar.org",
  "https://skb-spiritual.web.app",
  "https://skb-spiritual.firebaseapp.com",
]);

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin");
    if (!origins.has(origin)) return new Response(null, { status: 403 });
    const headers = {
      "Access-Control-Allow-Origin": origin,
      "Cache-Control": "no-store",
      Vary: "Origin",
    };
    const reply = (status) => new Response(null, { status, headers });

    const path = new URL(request.url).pathname;
    if (path !== "/publish" && path !== "/import") return reply(404);
    if (request.method === "OPTIONS") {
      headers["Access-Control-Allow-Methods"] = "POST";
      headers["Access-Control-Allow-Headers"] = "Authorization, Content-Type";
      return reply(204);
    }
    if (request.method !== "POST") return reply(405);
    const authorization = request.headers.get("Authorization");
    if (!authorization?.startsWith("Bearer ")) return reply(401);

    let stage = "body";
    try {
      const command = await request.json().catch(() => null);
      const revision = command?.revision;
      if (path === "/publish" && (!Number.isSafeInteger(revision) || revision < 1)) return reply(400);

      // Firestore applies the CMS owner rules to this Firebase ID token.
      // Request only the revision of the owner-only live document.
      stage = "firebase";
      const owner = await fetch(documents + "/skb/live?mask.fieldPaths=revision", {
        headers: { Authorization: authorization },
        redirect: "manual",
      });
      if (owner.status === 401 || owner.status === 403) return reply(owner.status);
      if (!owner.ok) { headers["X-SKB-Release-Error"] = "firebase-" + owner.status; return reply(502); }
      if (path === "/import") {
        await owner.body?.cancel();
        return await importArticle(command?.url, headers);
      }
      const { fields } = await owner.json();
      if (Number(fields?.revision?.integerValue) !== revision) return reply(409);
      const token = env.GITHUB_WORKFLOW_TOKEN?.trim();
      if (!token || !/^github_pat_[A-Za-z0-9_]+$/.test(token)) {
        headers["X-SKB-Release-Error"] = "github-credential-format";
        return reply(503);
      }
      stage = "github";

      const dispatch = await fetch(workflow, {
        method: "POST",
        headers: {
          Accept: "application/vnd.github+json",
          Authorization: "Bearer " + token,
          "Content-Type": "application/json",
          "User-Agent": "SKB-Hosting-Publisher",
        },
        body: JSON.stringify({ ref: "main", inputs: { revision: String(revision) } }),
        redirect: "manual",
      });
      if (!dispatch.ok) headers["X-SKB-Release-Error"] = "github-" + dispatch.status;
      return reply(dispatch.ok ? 202 : 502);
    } catch (error) {
      headers["X-SKB-Release-Error"] = stage + "-" + error.name;
      return reply(502);
    }
  },
};

async function importArticle(source, headers) {
  const respond = (body, status) => Response.json(body, { status, headers });
  if (typeof source !== "string" || source.length > 1000)
    return respond({ error: "Enter a valid guide URL." }, 400);
  const url = new URL(source);
  if (url.origin !== "https://istikharatoday.com" || url.username || url.password ||
      !/^\/guides\/[a-z0-9-]+\/?$/.test(url.pathname))
    return respond({ error: "This test supports Istikhara Today guide URLs." }, 400);
  const page = await fetch(url.origin + url.pathname, {
    redirect: "manual",
    signal: AbortSignal.timeout(10000),
    headers: { Accept: "text/html" },
  });
  if (!page.ok || !page.headers.get("content-type")?.includes("text/html") || !page.body) {
    await page.body?.cancel();
    return respond({ error: "The source did not return HTML. Try the HTML file import." }, 422);
  }
  const reader = page.body.getReader();
  const decoder = new TextDecoder();
  let size = 0;
  let html = "";
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 2_000_000) return respond({ error: "The source exceeds 2 MB." }, 413);
      html += decoder.decode(value, { stream: true });
    }
    return respond({ html: html + decoder.decode() }, 200);
  } finally {
    await reader.cancel();
  }
}
