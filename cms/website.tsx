"use client";
import { CSSProperties, useState } from "react";
import { Photo } from "./media";
import { address } from "./content";
import {
  ArrowRight,
  BookOpen,
  BriefcaseBusiness,
  Check,
  ChevronDown,
  CirclePlay,
  HeartHandshake,
  Languages,
  Menu,
  MessageCircle,
  MoonStar,
  Phone,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import { Item, Site, Pair, safeLink, publicPath } from "./model";
import { RequestForm, Questions, Carousel } from "./widgets";
import { Consent } from "./consent";
import { LayoutView } from "./layout-view";

const icons = [
  BookOpen,
  HeartHandshake,
  MoonStar,
  Sparkles,
  Users,
  BriefcaseBusiness,
];
function grouped(items: Item[], l: keyof Pair) {
  const map = new Map<string, Item[]>();
  for (const x of items) {
    const name = x.group[l] || x.id;
    map.set(name, [...(map.get(name) || []), x]);
  }
  return Array.from(map.values());
}
export default function Website({
  site: s,
  page,
  language: l,
  preview = false,
  year,
}: {
  site: Site;
  page?: Item;
  language: keyof Pair;
  preview?: boolean;
  year: number;
}) {
  const [menu, toggle] = useState(false);
  const [bar, showBar] = useState(true);
  const ur = l === "ur",
    c = s.settings,
    t = (p: Pair) => p[l],
    theme = s.theme;
  const wa =
    "https://wa.me/" +
    c.whatsapp.slice(1) +
    "?text=" +
    encodeURIComponent(t(c.greeting));
  const phone = "tel:" + c.telephone;
  const local = (path: string, lang = l) =>
    address(path, lang) +
    (lang === "en" && c.language === "ur" ? "?lang=en" : "");
  const href = (v: string) =>
    !v || !safeLink(v)
      ? undefined
      : v === "phone"
        ? phone
        : v === "whatsapp"
          ? wa
          : v.startsWith("#")
            ? (page ? local("/") : "") + v
            : v.startsWith("/")
              ? local(publicPath(s, v.slice(1)))
              : v;
  const vars = Object.fromEntries(
    Object.entries(theme).map(([k, v]) => [
      "--" + k,
      typeof v === "number" ? v + "px" : v,
    ]),
  ) as CSSProperties;
  function photo(id: string, cls = "feature-photo") {
    const m = s.media.find((m) => m.id === id);
    return m ? <Photo key={id} id={id} className={cls} alt={t(m.alt)} /> : null;
  }
  function action(x: Item, cls = "btn btn-dark") {
    return (
      t(x.button) && (
        <a className={cls} href={href(x.url)}>
          {x.url === "whatsapp" && cls.includes("gold") && (
            <MessageCircle size={18} />
          )}
          {t(x.button)}
          {!cls.includes("gold") && <ArrowRight size={16} />}
        </a>
      )
    );
  }
  const links = (items: Item[]) =>
    items.map((x) => (
      <a key={x.id} href={href(x.url)} onClick={() => toggle(false)}>
        {t(x.title)}
      </a>
    ));
  const text = (en: string, u: string) => (ur ? u : en);
  const get = (id: string) => s.sections.find((x) => x.id === id);
  const btn = (x: Item) => action(x, "pill solid");
  const number = <bdi>{c.telephone}</bdi>;
  const phoneLink = (
    <a className="pill dial" href={phone}>
      <Phone size={18} />
      {t(c.call)} {number}
    </a>
  );
  const contact = (x: Item) => (
    <div className="actions">
      {action(x, "pill whatsapp gold")}
      {phoneLink}
    </div>
  );
  const form = (x: Item) => (
    <RequestForm
      x={x}
      number={c.whatsapp}
      services={s.services}
      l={l}
      preview={preview}
    />
  );
  const icon = (i: number) => {
    const Icon = icons[i % icons.length];
    return (
      <i>
        <Icon size={23} />
      </i>
    );
  };
  const title = (x: Item) => (
    <div className="section-heading">
      {t(x.label) && <small>{t(x.label)}</small>}
      <h2>{t(x.title)}</h2>
      {t(x.description) && <p>{t(x.description)}</p>}
      {photo(x.image)}
    </div>
  );
  const cards = (items: Item[]) => (
    <div className="guide-grid">
      {items.map((a) => (
        <a key={a.id} href={href(a.slug ? "/" + a.slug : a.url)}>
          {photo(a.image, "card-photo")}
          <small>
            {!a.slug && <CirclePlay size={18} />} {t(a.category)} {a.date}
          </small>
          <h3>{t(a.title)}</h3>
          <p>{t(a.description)}</p>
          <strong>{text("Read more →", "مزید پڑھیں")}</strong>
        </a>
      ))}
    </div>
  );
  const steps = (items: Item[], mode: string) => (
    <div className="trio">
      {items.map((a, i) => (
        <div key={a.id}>
          {mode === "steps" ? (
            <b>{i + 1}</b>
          ) : mode === "principles" ? (
            icon(i)
          ) : (
            photo(a.image)
          )}
          <h3>{t(a.title)}</h3>
          <p>{t(a.description)}</p>
        </div>
      ))}
    </div>
  );
  function styles(x: Item) {
    return {
      background: x.background || undefined,
      color: x.foreground || undefined,
      textAlign: x.align === "default" ? undefined : x.align,
    } as CSSProperties;
  }
  function section(x: Item) {
    if (x.layout !== undefined) return (
      <section key={x.id} id={x.id} className={x.presentation === "imported-home" ? "imported-home" : undefined} style={styles(x)}>
        <div className="container"><LayoutView nodes={x.layout} site={s} lang={l} preview={preview} /></div>
      </section>
    );
    const id = x.id,
      dua = get("dua");
    let content;
    switch (id) {
      case "dua":
      case "message":
        return null;
      case "home":
        content = (
          <div className="hero-layout">
            <div className="introduction">
              <small>{t(x.label)}</small>
              <h1>
                {t(x.title)} {t(x.extra)}
              </h1>
              <strong>{t(x.category)}</strong>
              <p>{t(x.description)}</p>
              {contact(x)}
              <ul>
                {x.blocks.map((b, i) => (
                  <li key={i}>
                    <Check size={16} />
                    {t(b.body)}
                  </li>
                ))}
              </ul>
            </div>
            <div>
              {photo(x.image, "hero-photo")}
              {dua && (
                <aside className="dua" id="dua" style={styles(dua)}>
                  {photo(dua.image)}
                  <div lang="ar" dir="rtl">
                    {t(dua.label)}
                  </div>
                  <h2 lang="ar" dir="rtl">
                    {t(dua.title)}
                  </h2>
                  <p>{t(dua.description)}</p>
                  <cite>{t(dua.extra)}</cite>
                  {btn(dua)}
                </aside>
              )}
            </div>
          </div>
        );
        break;
      case "intro":
        content = (
          <>
            {(t(x.label) ||
              t(x.description) ||
              x.image ||
              ((x.title.en !== "Explore services" ||
                x.title.ur !== "خدمات دیکھیں") &&
                x.title.en !== "Our approach")) &&
              title(x)}
            <div className="quick" aria-label={t(x.title)}>
              {s.services.slice(0, 4).map((a, i) => (
                <a key={a.id} href={href("/" + a.slug)}>
                  {icon(i)}
                  <h3>{t(a.title)}</h3>
                  <p>{t(a.description)}</p>
                  <strong>
                    {text("Read more", "مزید پڑھیں")} <ArrowRight size={16} />
                  </strong>
                </a>
              ))}
            </div>
            {btn(x)}
          </>
        );
        break;
      case "steps":
      case "principles":
      case "testimonials":
        content = (
          <>
            {title(x)}
            {steps(id === "principles" ? s.highlights : s[id], id)}
            {btn(x)}
          </>
        );
        break;
      case "basics":
      case "about":
        content = (
          <div className="basics">
            <div>
              {title(x)}
              <p>{t(x.extra)}</p>
              {btn(x)}
            </div>
            {x.blocks.length > 0 && (
              <ul>
                {x.blocks.map((b, i) => (
                  <li key={i}>
                    <Check size={17} />
                    {t(b.body)}
                  </li>
                ))}
              </ul>
            )}
          </div>
        );
        break;
      case "services":
        content = (
          <>
            <h2 className="rule">{t(x.title)}</h2>
            <div className="directory">
              {photo(x.image || s.services[0]?.image, "poster")}
              <div>
                <h3>{t(x.label)}</h3>
                <p>{t(x.description)}</p>
                <div className="directory-links">
                  {s.services.map((a, i) => (
                    <a href={href("/" + a.slug)} key={a.id}>
                      {icon(i)}
                      <span>{t(a.title)}</span>
                      <ArrowRight size={15} />
                    </a>
                  ))}
                </div>
                {btn(x)}
              </div>
            </div>
            <div className="prompts">
              {x.blocks.map((b, i) => (
                <div key={i}>
                  <p lang="ur" dir="rtl">
                    {b.body.ur}
                  </p>
                  <p lang="en">{b.body.en}</p>
                </div>
              ))}
            </div>
          </>
        );
        break;
      case "featured":
        content = (
          <>
            <small>{t(x.label)}</small>
            <h2 className="rule">{t(x.title)}</h2>
            {photo(x.image)}
            {t(x.description) && <p>{t(x.description)}</p>}
            <Carousel items={s.services} l={l} photo={photo} href={href} />
            {btn(x)}
          </>
        );
        break;
      case "request":
        content = (
          <>
            {title(x)}
            {form(x)}
          </>
        );
        break;
      case "articles":
        content = (
          <>
            {title(x)}
            {cards([...s.articles.slice(0, 3), ...s.videos])}
            {btn(x)}
          </>
        );
        break;
      case "faq":
        content = (
          <div className="faq-content">
            <small>{t(x.label)}</small>
            <h2>{t(x.title)}</h2>
            {photo(x.image)}
            <Questions rows={s.faqs.slice(0, 6)} l={l} />
            <p>
              {t(x.description)} <a href={href(x.url)}>{t(x.button)}</a>
            </p>
          </div>
        );
        break;
      case "contact":
        content = (
          <div className="consult">
            <div>
              {title(x)}
              {c.email && <a href={"mailto:" + c.email}>{c.email}</a>}{" "}
              {t(c.location)}
            </div>
            {contact(x)}
          </div>
        );
        break;
      default:
        return null;
    }
    return (
      <section
        key={id}
        id={id}
        style={styles(x)}
        data-tint={!!x.foreground}
        data-align={x.align}
      >
        <div className="container">{content}</div>
      </section>
    );
  }
  const msg = get("message"),
    request = get("request");
  const side = (
    <aside className="side">
      <div>
        <h3>{text("Have a question?", "کوئی سوال ہے؟")}</h3>
        <p>{t(c.footer)}</p>
        <a href={wa} className="pill whatsapp">
          WhatsApp
        </a>
        {phoneLink}
      </div>
      {[s.articles, s.services].map(
        (list, i) =>
          list.length > 0 && (
            <div key={i}>
              <h3>
                {i ? text("Services", "خدمات") : text("Guides", "مضامین")}
              </h3>
              {list.map((a) => (
                <a href={href("/" + a.slug)} key={a.id}>
                  {t(a.title)}
                </a>
              ))}
            </div>
          ),
      )}
    </aside>
  );
  const categoryPage =
    page && page.category.en && s.pages.some((a) => a.id === page.id);
  const isGuide =
    page && (categoryPage || s.articles.some((a) => a.id === page.id));
  const library = page?.id === "guides" || categoryPage;
  const headerRGB = [1, 3, 5].map((i) =>
    parseInt(theme.header.slice(i, i + 2), 16),
  );
  const darkHeader =
    headerRGB[0] * 0.299 + headerRGB[1] * 0.587 + headerRGB[2] * 0.114 < 140;
  return (
    <main className="website" style={vars} lang={l} dir={ur ? "rtl" : "ltr"}>
      {s.studio?.header !== undefined ? <header><LayoutView nodes={s.studio.header} site={s} lang={l} preview={preview} /></header> : <>
      {bar && (
        <div className="announce">
          <div className="container">
            <span>
              {t(c.tagline)}{" "}
              <a href={wa}>
                {text("Message on WhatsApp", "واٹس ایپ پر پیغام")}
              </a>
            </span>
            <button aria-label="Dismiss" onClick={() => showBar(false)}>
              <X size={17} />
            </button>
          </div>
        </div>
      )}
      <header className="site-header" data-dark={darkHeader}>
        <div className="container">
          <a className="brand" href={href("/")}>
            <MoonStar />
            <strong>{t(c.brand)}</strong>
          </a>
          <nav
            className={menu ? "open" : ""}
            aria-label="Main navigation"
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                toggle(false);
                e.currentTarget
                  .querySelectorAll("details")
                  .forEach((a) => (a.open = false));
              }
            }}
          >
            {grouped(s.menu, l).map((g) =>
              t(g[0].group) ? (
                <details
                  key={g[0].id}
                  onMouseEnter={(e) => {
                    if (
                      e.currentTarget.ownerDocument.defaultView!.matchMedia(
                        "(hover:hover) and (min-width:881px)",
                      ).matches
                    )
                      e.currentTarget.open = true;
                  }}
                  onMouseLeave={(e) => {
                    if (
                      e.currentTarget.ownerDocument.defaultView!.matchMedia(
                        "(hover:hover) and (min-width:881px)",
                      ).matches
                    )
                      e.currentTarget.open = false;
                  }}
                >
                  <summary
                    onClick={(e) => {
                      if (
                        e.detail &&
                        e.currentTarget.ownerDocument.defaultView!.matchMedia(
                          "(hover:hover) and (min-width:881px)",
                        ).matches
                      ) {
                        e.preventDefault();
                        e.currentTarget.parentElement!.setAttribute("open", "");
                      }
                    }}
                  >
                    {t(g[0].group)}
                    <ChevronDown size={18} />
                  </summary>
                  <div className="dropdown">
                    {g.map((x, i) => {
                      const entry = [
                        ...s.services,
                        ...s.articles,
                        ...s.pages,
                      ].find((a) => "/" + a.slug === x.url);
                      return (
                        <a
                          key={x.id}
                          href={href(x.url)}
                          onClick={() => toggle(false)}
                        >
                          {icon(i)}
                          <span>
                            {t(x.title)}
                            {entry && <small>{t(entry.description)}</small>}
                          </span>
                        </a>
                      );
                    })}
                  </div>
                </details>
              ) : (
                links(g)
              ),
            )}
          </nav>
          <a
            className="language"
            href={local(
              page ? publicPath(s, page.slug) : "/",
              ur ? "en" : "ur",
            )}
          >
            <Languages size={16} />
            {ur ? "EN" : "اردو"}
          </a>
          <a className="header-action whatsapp" href={wa}>
            {t(c.consult)}
          </a>
          <button
            className="menu-toggle"
            aria-expanded={menu}
            aria-label="Menu"
            onClick={() => toggle(!menu)}
          >
            {menu ? <X /> : <Menu />}
          </button>
        </div>
      </header>
      </>}
      {page ? (
        <>
          <div className={page.presentation === "prayer-guide" && page.layout ? "page-title prayer-guide-hero" : "page-title"}>
            <div className="container">
              <a href={href("/")}>{text("Home", "ہوم")}</a> /{" "}
              {isGuide && s.pages.some((a) => a.slug === "guides") && (
                <>
                  <a href={href("/guides")}>{text("Guides", "مضامین")}</a>{" "}
                  /{" "}
                </>
              )}
              {t(page.category) || t(page.title)}
              <h1 data-preview-page-copy={preview ? "heading" : undefined}>{t(page.extra) || t(page.title)}</h1>
              <small>{page.date}</small>
              <div dir={ur ? "ltr" : "rtl"}>
                {ur ? page.title.en : page.title.ur}
              </div>
            </div>
          </div>
          <div className={"container interior " + (page.presentation === "prayer-guide" && page.layout ? "library prayer-guide-layout" : library ? "library" : "")}>
            <article
              className={
                "reading " +
                (isGuide
                  ? "article-detail"
                  : s.services.some((x) => x.id === page.id)
                    ? "service-detail"
                    : "")
              }
            >
              {page.layout !== undefined ? <>
                {t(page.description) && <p data-preview-page-copy={preview ? "description" : undefined}>{t(page.description)}</p>}
                <LayoutView nodes={page.presentation === "prayer-guide" ? page.layout.slice(0, 1) : page.layout} site={s} lang={l} preview={preview} />
              </> : <>
              {photo(page.image)}
              <p data-preview-page-copy={preview ? "description" : undefined}>{t(page.description)}</p>
              {page.blocks.map((b, i) => {
                const body = t(b.body);
                switch (b.type) {
                  case "Heading":
                    return <h2 key={i}>{body}</h2>;
                  case "Subheading":
                    return <h3 key={i}>{body}</h3>;
                  case "Paragraph":
                    return <p key={i}>{body}</p>;
                  case "List":
                    return (
                      <ul key={i}>
                        {body.split("\n").map((line, j) => (
                          <li key={j}>{line}</li>
                        ))}
                      </ul>
                    );
                  case "Image":
                    return (
                      <figure key={i}>
                        {photo(b.image)}
                        <figcaption>{body}</figcaption>
                      </figure>
                    );
                  case "Video":
                    return /^https:\/\/.+\.mp4$/i.test(b.url) ? (
                      <video
                        key={i}
                        controls
                        preload="none"
                        src={b.url}
                        aria-label={body}
                      />
                    ) : (
                      <a key={i} href={href(b.url)}>
                        ▶ {body}
                      </a>
                    );
                  default:
                    return (
                      <a
                        key={i}
                        className={b.type === "Button" ? "btn btn-dark" : ""}
                        href={href(b.url)}
                      >
                        {body}
                      </a>
                    );
                }
              })}
              {action(page)}
              </>}
              {page.id === "guides" &&
                Array.from(new Set(s.articles.map((x) => t(x.category)))).map(
                  (k) => (
                    <div key={k}>
                      <h2>{k}</h2>
                      {cards(s.articles.filter((x) => t(x.category) === k))}
                    </div>
                  ),
                )}
              {categoryPage &&
                cards(
                  s.articles.filter((a) => a.category.en === page.category.en),
                )}
              {page.id === "faq" && <Questions rows={s.faqs} l={l} />}
              {page.id === "how-it-works" && steps(s.steps, "steps")}
              {page.id === "contact" && (
                <p>
                  <a href={phone}>{number}</a> · <a href={wa}>WhatsApp</a>{" "}
                  {c.email} {t(c.location)}
                </p>
              )}
              {request && ["contact", "online-istikhara"].includes(page.id) && (
                <div className="embedded">
                  <h2>{t(request.title)}</h2>
                  {form(request)}
                </div>
              )}
            </article>
            {!library && !(page.presentation === "prayer-guide" && page.layout) && side}
          </div>
          {page.presentation === "prayer-guide" && !!page.layout?.slice(1).length && <div className="prayer-guide-contact">
            <div className="container"><LayoutView nodes={page.layout.slice(1)} site={s} lang={l} preview={preview} /></div>
          </div>}
        </>
      ) : (
        s.sections.map(section)
      )}
      {s.studio?.footer !== undefined ? <footer><LayoutView nodes={s.studio.footer} site={s} lang={l} preview={preview} /></footer> : <footer>
        <div className="container columns">
          <div>
            <MoonStar size={42} />
            <h3>{t(c.brand)}</h3>
            <p>{t(c.footer)}</p>
            <h4>{text("Contact", "رابطہ")}</h4>
            <a href={phone}>{number}</a>
            <a href={wa}>
              WhatsApp · <bdi>{c.whatsapp}</bdi>
            </a>
            {c.email && <a href={"mailto:" + c.email}>{c.email}</a>}
            {t(c.location)}
            {links(s.social)}
          </div>
          {grouped(
            s.footer.map((x) =>
              x.group.en
                ? x
                : { ...x, group: { en: "Explore", ur: "مزید دیکھیں" } },
            ),
            l,
          ).map((g) => (
            <div key={g[0].id}>
              <h4>{t(g[0].group)}</h4>
              {links(g)}
            </div>
          ))}
          {msg && (
            <div style={styles(msg)} id="message">
              <small>{t(msg.label)}</small>
              <h4>{t(msg.title)}</h4>
              {photo(msg.image)}
              {form(msg)}
            </div>
          )}
        </div>
        {s.media.some((m) => m.credit) && (
          <details className="container">
            <summary>{ur ? "تصاویر کے حقوق" : "Image credits"}</summary>
            {s.media
              .filter((m) => m.credit)
              .map((m) => (
                <p key={m.id}>
                  {t(m.alt)} — {m.credit}
                </p>
              ))}
          </details>
        )}
        <div className="container footer-bottom">
          <span>
            © {year} {t(c.copyright)}
          </span>
          <span>{t(c.disclaimer)}</span>
        </div>
      </footer>}
      {(c.floating || c.bottom) && (
        <div
          className={
            "contact-dock " +
            (c.floating ? "desktop " : "") +
            (c.bottom ? "mobile" : "")
          }
        >
          <a href={wa} className="pill whatsapp">
            <MessageCircle size={18} />
            WhatsApp
          </a>
          <a className="pill solid" href={phone}>
            <Phone size={17} />
            {t(c.call)}
          </a>
        </div>
      )}
      {!preview && <Consent s={c} ur={ur} />}
    </main>
  );
}
