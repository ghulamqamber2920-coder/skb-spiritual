"use client";
import { useRef, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, MessageCircle, Plus } from "lucide-react";
import type { Item, Pair } from "./model";
type Language = keyof Pair;
export function Questions({ rows, l }: { rows: Item[]; l: Language }) {
  return (
    <div className="questions">
      {rows.map((x) => (
        <details key={x.id}>
          <summary>
            {x.title[l]}
            <Plus size={18} />
          </summary>
          <p>{x.description[l]}</p>
        </details>
      ))}
    </div>
  );
}
export function Carousel({
  items,
  l,
  photo,
  href,
}: {
  items: Item[];
  l: Language;
  photo: (id: string) => ReactNode;
  href: (v: string) => string | undefined;
}) {
  const [pos, set] = useState(0),
    start = useRef(0);
  const n = items.length,
    ur = l === "ur";
  if (!n) return null;
  const index = pos % n,
    move = (step: number) => set((index + step + n) % n);
  return (
    <div
      className="carousel"
      aria-label={ur ? "نمایاں خدمات" : "Featured services"}
      onTouchStart={(e) => (start.current = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        const delta = start.current - e.changedTouches[0].clientX;
        if (Math.abs(delta) > 40) move(Math.sign(delta) * (ur ? -1 : 1));
      }}
    >
      <div className="slides" aria-live="polite">
        {(n === 1 ? [0] : [-1, 0, 1]).map((offset) => {
          const x = items[(index + n + offset) % n];
          return (
            <a
              key={offset}
              className="slide"
              tabIndex={offset ? -1 : 0}
              aria-hidden={!!offset}
              href={href("/" + x.slug)}
              onClick={(e) => {
                if (offset) {
                  e.preventDefault();
                  move(offset);
                }
              }}
            >
              {photo(x.image)}
              <div>
                <h3>{x.title[l]}</h3>
                <p>{x.description[l]}</p>
                <strong>{ur ? "مزید پڑھیں" : "Read more →"}</strong>
              </div>
            </a>
          );
        })}
      </div>
      {n > 1 && (
        <>
          <button aria-label="Previous service" onClick={() => move(-1)}>
            <ChevronLeft />
          </button>
          <button aria-label="Next service" onClick={() => move(1)}>
            <ChevronRight />
          </button>
          <div className="dots">
            {items.map((x, i) => (
              <button
                key={x.id}
                aria-label={x.title[l]}
                aria-pressed={index === i}
                onClick={() => set(i)}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
export function RequestForm({
  x,
  l,
  services,
  number,
  preview,
}: {
  x: Item;
  l: Language;
  services: Item[];
  number: string;
  preview: boolean;
}) {
  const ur = l === "ur",
    small = x.id === "message",
    t = (en: string, ar: string) => (ur ? ar : en);
  const fields = {
    name: t("Your name", "نام"),
    time: t("Preferred time (optional)", "مناسب وقت (اختیاری)"),
    place: t(small ? "Country" : "City & country", "شہر اور ملک"),
    topic: t("Consultation topic", "موضوع"),
    language: t("Preferred language", "زبان"),
    message: t("Your question", "آپ کا سوال"),
  };
  const fieldKeys = small
    ? (["name", "place", "message"] as const)
    : (["name", "time", "place", "topic", "language", "message"] as const);
  fieldKeys.forEach((key, i) => {
    fields[key] = x.blocks[i]?.body[l] || fields[key];
  });
  return (
    <form
      method="dialog"
      className={small ? "short-form" : "request-form"}
      onSubmit={(e) => {
        e.preventDefault();
        if (preview) return;
        const data = new FormData(e.currentTarget);
        const lines = Object.entries(fields)
          .map(([key, label]) => {
            const value = String(data.get(key) || "").trim();
            return value ? label + ": " + value : "";
          })
          .filter(Boolean);
        window.open(
          "https://wa.me/" +
            number.slice(1) +
            "?text=" +
            encodeURIComponent([x.title[l], ...lines].join("\n")),
          "_blank",
          "noopener,noreferrer",
        );
      }}
    >
      <label>
        {fields.name} *
        <input
          name="name"
          autoComplete="given-name"
          required
          pattern=".*\S.*"
          maxLength={60}
        />
      </label>
      {!small && (
        <label>
          {fields.time}
          <input name="time" maxLength={48} />
        </label>
      )}
      <label>
        {fields.place}
        <input name="place" maxLength={75} />
      </label>
      {!small && (
        <>
          <label>
            {fields.topic} *
            <select name="topic" required>
              {services.map((a) => (
                <option key={a.id}>{a.title[l]}</option>
              ))}
              <option>{t("Other", "دیگر")}</option>
            </select>
          </label>
          <label className="wide">
            {fields.language}
            <select name="language" defaultValue={ur ? "اردو" : "English"}>
              <option>English</option>
              <option>اردو</option>
            </select>
          </label>
        </>
      )}
      <label className="wide">
        {fields.message} *
        <textarea
          name="message"
          required
          maxLength={800}
          onInput={(e) =>
            e.currentTarget.setCustomValidity(
              e.currentTarget.value.trim()
                ? ""
                : t("Enter a question", "سوال لکھیں"),
            )
          }
          placeholder={t(
            "Briefly describe your decision. Omit sensitive details.",
            "اپنا معاملہ مختصر لکھیں۔ حساس معلومات نہ دیں۔",
          )}
        />
      </label>
      <div className="wide">
        <button className="pill whatsapp">
          <MessageCircle size={18} />
          {x.button[l] || "WhatsApp"}
        </button>
        <small>
          {small
            ? x.description[l]
            : t(
                "You choose whether to send the message in WhatsApp. This form is not stored here.",
                "واٹس ایپ میں پیغام بھیجنے کا فیصلہ آپ کریں۔ یہ فارم یہاں محفوظ نہیں ہوتا۔",
              )}
        </small>
      </div>
    </form>
  );
}
