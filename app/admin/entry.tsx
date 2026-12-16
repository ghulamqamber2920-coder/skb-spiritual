import { prayerPageDraft } from "@/cms/prayer-page-layout";
import { ImportDocument } from "./import-document";
import { Site, Group, Item, routes, block, incomplete } from "@/cms/model";
import { Field, Both, Check, Pick, Color, Contrast } from "./fields";
import { Tree } from "./layout-editor";
export function Entry({
  site,
  group: g,
  x,
  update,
  importDraft,
  setImportDraft,
}: {
  site: Site;
  group: Group;
  x: Item;
  update: (v: Partial<Item>) => void;
  importDraft?: Item;
  setImportDraft: (draft?: Item) => void;
}) {
  const doc = routes.some((k) => k === g),
    section = g === "sections",
    link = ["menu", "footer", "social"].includes(g);
  const fixedForm = section && ["message", "request"].includes(x.id);
  const pair = (
    k:
      | "title"
      | "description"
      | "button"
      | "category"
      | "label"
      | "extra"
      | "group"
      | "seoTitle"
      | "seoDescription",
    name: string,
  ) => <Both name={name} value={x[k]} set={(v) => update({ [k]: v })} />;
  const blocks = x.blocks;
  const change = (i: number, v: Partial<(typeof blocks)[number]>) =>
    update({ blocks: blocks.map((a, j) => (i === j ? { ...a, ...v } : a)) });
  function move(i: number, j: number) {
    const list = blocks.slice();
    list.splice(j, 0, ...list.splice(i, 1));
    update({ blocks: list });
  }
  return (
    <>
      <Check
        name={doc ? "Include in next publication" : "Visible"}
        value={x.visible}
        set={(visible) => update({ visible })}
      />
      {incomplete(x).length > 0 && (
        <p>Missing translations · {incomplete(x).join(", ")}</p>
      )}
      {section && pair("label", "Eyebrow")}
      {doc ? <section className="page-copy-fields">
        <h3>Heading and description</h3>
        {pair("title", "Page title")}
        {pair("extra", "Displayed heading · optional")}
        {pair("description", "Description")}
        <Field name="URL slug" value={x.slug} set={(slug) => update({ slug })} />
        {x.slug === "salat-al-istikhara" && <button type="button" onClick={() => setImportDraft(prayerPageDraft(x, site))}>
          Preview rebuilt Salat al-Istikhara layout
        </button>}
        <ImportDocument site={site} draft={importDraft} setDraft={setImportDraft}
          replace={(draft) => update({ layout: draft.layout, presentation: draft.presentation, blocks: [] })} />
      </section> : pair("title", link ? "Link text" : "Heading")}
      {fixedForm && (
        <p>
          These messages use the WhatsApp number in Contact settings. Preview
          never sends messages.
        </p>
      )}
      {section && x.id === "dua" && (
        <p>Appears beside the introduction, then below it on phones.</p>
      )}
      {section && x.id === "message" && <p>Displayed in the footer.</p>}
      {section && ["intro", "featured", "services"].includes(x.id) && (
        <p>
          Services manager controls the order, titles, photos and descriptions.
          The first four entries appear in the introductory links.
        </p>
      )}
      {!doc && !link && pair("description", g === "faqs" ? "Answer" : "Description")}
      {section &&
        ["about", "home", "basics", "dua"].includes(x.id) &&
        pair(
          "extra",
          x.id === "home"
            ? "Highlighted heading"
            : x.id === "dua"
              ? "Source"
              : "Second paragraph",
        )}
      {section && x.id === "home" && pair("category", "Subtitle")}
      {(doc || section || g === "videos" || g === "testimonials") && (
        <Pick site={site} value={x.image} set={(image) => update({ image })} />
      )}
      {section && (
        <>
          <div className="duo">
            <Color
              name="Background"
              value={x.background}
              set={(background) => update({ background })}
            />
            <Color
              name="Text"
              value={x.foreground}
              set={(foreground) => update({ foreground })}
            />
          </div>
          <Contrast
            a={x.foreground || site.theme.ink}
            b={x.background || site.theme.ivory}
          />
          <Field
            name="Alignment"
            value={x.align}
            options={["default", "left", "center", "right"]}
            set={(v) => update({ align: v as Item["align"] })}
          />
          {x.blocks.map((b, i) => (
            <Both
              key={i}
              name={
                (fixedForm
                  ? "Form label "
                  : x.id === "home"
                    ? "Trust statement "
                    : "Detail ") +
                (i + 1)
              }
              value={b.body}
              set={(body) => change(i, { body })}
            />
          ))}
        </>
      )}
      {(doc || section) && pair("button", "Button label")}
      {!fixedForm && (doc || section || link || g === "videos") && (
        <Field
          name="Destination · /slug, #section, https://, whatsapp or phone"
          value={x.url}
          set={(url) => update({ url })}
        />
      )}
      {["menu", "footer"].includes(g) &&
        pair(
          "group",
          g === "menu"
            ? "Dropdown name · blank for direct link"
            : "Footer column",
        )}
      {g === "pages" &&
        pair("category", "Guide category · leave blank for ordinary pages")}
      {["articles", "videos"].includes(g) && (
        <>
          {pair("category", "Category")}
          <Field
            name="Publication date"
            type="date"
            value={x.date}
            set={(date) => update({ date })}
          />
        </>
      )}
      {doc && x.layout !== undefined && <>
        <h3>Page content</h3>
        <p>Select a block below to edit its text, links or design.</p>
        <Tree key={x.id} nodes={x.layout} site={site} set={(layout) => update({ layout })} depth={0} />
      </>}
      {doc && (
        <>
          {x.layout === undefined && <><h3>Page content</h3>
          {blocks.map((b, i) => (
            <div key={i} className="block-edit">
              <div className="tools">
                <button disabled={!i} onClick={() => move(i, i - 1)}>
                  ↑
                </button>
                <button
                  disabled={i === blocks.length - 1}
                  onClick={() => move(i, i + 1)}
                >
                  ↓
                </button>
                <button
                  onClick={() =>
                    confirm("Remove this block?") &&
                    update({ blocks: blocks.filter((_, j) => j !== i) })
                  }
                >
                  Remove block
                </button>
              </div>
              <Field
                name="Block type"
                options={block.shape.type.removeDefault().options}
                value={b.type}
                set={(type) =>
                  change(i, { type: type as typeof b.type, image: "", url: "" })
                }
              />
              <Both
                name={
                  b.type === "List"
                    ? "One item per line"
                    : b.type === "Image"
                      ? "Caption"
                      : "Text"
                }
                value={b.body}
                set={(body) => change(i, { body })}
              />
              {b.type === "Image" && (
                <Pick
                  site={site}
                  value={b.image}
                  set={(image) => change(i, { image })}
                />
              )}
              {["Link", "Button", "Video"].includes(b.type) && (
                <Field
                  name="Destination · HTTPS MP4 for embedded video"
                  value={b.url}
                  set={(url) => change(i, { url })}
                />
              )}
            </div>
          ))}
          <button
            onClick={() => update({ blocks: [...blocks, block.parse({})] })}
          >
            + Add block
          </button>
          </>}
          <h3>Search & sharing</h3>
          {pair("seoTitle", "SEO title")}
          {pair("seoDescription", "SEO description")}
          <Field
            name="Canonical URL"
            value={x.canonical}
            set={(canonical) => update({ canonical })}
          />
          <Pick
            name="Open Graph image"
            site={site}
            value={x.og}
            set={(og) => update({ og })}
          />
          <Check
            name="Noindex"
            value={x.noindex}
            set={(noindex) => update({ noindex })}
          />
        </>
      )}
    </>
  );
}
