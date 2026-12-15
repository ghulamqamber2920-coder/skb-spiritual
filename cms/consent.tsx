"use client";
import { useState } from "react";
import type { Site } from "./model";
export function Consent({ s, ur }: { s: Site["settings"]; ur: boolean }) {
  const [decision, set] = useState("");
  if (!s.analytics && !s.ads && !s.pixel) return null;
  function accept() {
    set("yes");
    const ids = [s.analytics, s.ads].filter(Boolean);
    if (ids.length) {
      const w = window as Window & { dataLayer?: unknown[] };
      w.dataLayer ??= [];
      function tag(...args: unknown[]) {
        // Google tag identifies commands by the Arguments object, distinct from arrays.
        // eslint-disable-next-line prefer-rest-params
        if (args.length) w.dataLayer!.push(arguments);
      }
      tag("js", new Date());
      ids.forEach((id) => tag("config", id));
      const script = document.createElement("script");
      script.src = "https://www.googletagmanager.com/gtag/js?id=" + ids[0];
      document.head.append(script);
    }
    if (s.pixel)
      new Image().src =
        "https://www.facebook.com/tr?id=" + s.pixel + "&ev=PageView&noscript=1";
  }
  return decision ? null : (
    <aside className="consent">
      {ur
        ? "کیا آپ اعداد و شمار اور اشتہارات کے لیے گوگل یا میٹا کے ساتھ معلومات شیئر کرنا چاہتے ہیں؟"
        : "Allow analytics and advertising measurement by Google or Meta on this page?"}
      <button onClick={() => set("no")}>{ur ? "نہیں" : "Decline"}</button>
      <button onClick={accept}>{ur ? "اجازت دیں" : "Allow"}</button>
    </aside>
  );
}
