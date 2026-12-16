const trackingHosts = [
  "google-analytics.com", "googletagmanager.com", "doubleclick.net", "googleadservices.com",
  "connect.facebook.net", "analytics.tiktok.com",
];
const trackingParameters = /^(?:utm_.+|gclid|gclsrc|dclid|fbclid|msclkid|ttclid|gbraid|wbraid|_ga|_gl|mc_cid|mc_eid)$/i;
const trackingIds = /\b(?:GTM-[A-Z0-9]{4,}|G-[A-Z0-9]{4,}|GT-[A-Z0-9]{4,}|AW-\d{5,}|UA-\d+-\d+)\b/gi;

export function stripTrackingText(value: string): string {
  return value.replace(trackingIds, "").trim();
}

export function cleanImportedLink(value: string, source?: string): string {
  if (!value) return "";
  if (!source && !/^https?:\/\//i.test(value)) {
    return /^\/(?!\/)|^#/.test(value) ? value.split("?")[0] : "";
  }
  try {
    const url = new URL(value, source);
    if (url.protocol !== "https:" || url.username || url.password) return "";
    if (trackingHosts.some((host) => url.hostname === host || url.hostname.endsWith("." + host))) return "";
    if (/(^|\.)facebook\.com$/i.test(url.hostname) && /^\/(tr|tracking)(?:\/|$)/i.test(url.pathname)) return "";
    for (const key of [...url.searchParams.keys()]) {
      if (trackingParameters.test(key)) url.searchParams.delete(key);
    }
    return url.href;
  } catch {
    return "";
  }
}
