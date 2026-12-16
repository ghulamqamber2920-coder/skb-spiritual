import { test } from "node:test";
import assert from "node:assert/strict";
import data from "../cms/initial.json" with { type: "json" };
import {
  schema,
  defaults,
  project,
  publicationIssue,
  replaceImage,
  safeLink,
} from "../cms/model.ts";
const site = () => schema.parse({ ...data, theme: defaults });
test("Default bilingual site can be published", () => {
  const s = site();
  assert.equal(publicationIssue(s), "");
  assert.equal(project(s).services.length, 10);
  assert.equal(project(s).settings.noindex, true);
});
test("Hidden entries and unused media stay private", () => {
  const s = site();
  s.services[0].image = "private-test-image";
  s.media.push({ ...s.media[0], id: "private-test-image" });
  s.services[0].visible = false;
  s.sections.find((x) => x.id === "services").visible = false;
  assert(!project(s).media.some((m) => m.id === s.services[0].image));
  assert(!project(s).menu.some((x) => x.url === "#services"));
  assert(!project(s).footer.some((x) => x.url === "#services"));
  assert.equal(publicationIssue(s), "");
});
test("Draft replacement never mutates original", () => {
  const s = site(),
    id = s.services[0].image,
    other = s.services[1].image;
  s.settings.og = id;
  const next = replaceImage(s, id, other);
  assert.equal(s.services[0].image, id);
  assert.equal(next.services[0].image, other);
  assert.equal(next.settings.og, other);
});
test("Publication checks translation gaps, destinations and metadata", () => {
  const s = site();
  s.services[0].title.ur = "";
  assert.match(publicationIssue(s), /languages/);
  s.services[0].visible = false;
  s.menu[0].url = "/missing";
  assert.match(publicationIssue(s), /destination/);
  s.menu[0].url = "/";
  s.media.find((m) => m.id === s.sections.find((x) => x.image).image).license = "";
  assert.match(publicationIssue(s), /license/);
});
test("Reject unsafe navigation, invalid contact values and script injections", () => {
  for (const url of [
    "javascript:alert(1)",
    "//evil.test",
    "/\\evil.test",
    "data:text/html,abc",
  ])
    assert(!safeLink(url));
  for (const key of [
    "analytics",
    "pixel",
    "ads",
    "telephone",
    "email",
    "canonical",
  ]) {
    const s = site();
    s.settings[key] = "<script>";
    assert(!schema.safeParse(s).success);
  }
});
test("New homepage sections survive draft publication and hidden links disappear", () => {
  const s = site();
  assert.deepEqual(
    project(s).sections.map((x) => x.id),
    [
      "home",
      "dua",
      "intro",
      "steps",
      "basics",
      "services",
      "principles",
      "featured",
      "request",
      "articles",
      "faq",
      "contact",
      "message",
    ],
  );
  s.sections.find((x) => x.id === "request").title.ur = "";
  assert.match(publicationIssue(s), /languages/);
  s.sections.find((x) => x.id === "request").visible = false;
  s.pages.find((x) => x.slug === "guides").visible = false;
  assert(!project(s).menu.some((x) => x.url === "/guides"));
  assert.match(publicationIssue(s), /missing destination/);
});

test("Custom layouts survive publication and protect referenced media", async () => {
  const { element } = await import("../cms/layout.ts");
  const s = site();
  const image = s.media[0].id;
  const node = element.parse({ id: "test-image", type: "Image", image });
  s.studio = { header: [element.parse({ id: "test-container", type: "Container", children: [node] })] };
  assert.equal(schema.parse(s).studio.header[0].children[0].image, image);
  assert(project(s).media.some((m) => m.id === image));
  const next = replaceImage(s, image, "replacement");
  assert.equal(next.studio.header[0].children[0].image, "replacement");
  assert.equal(s.studio.header[0].children[0].image, image);
  s.studio.header.push(node);
  assert.equal(schema.safeParse(s).success, false);
});
