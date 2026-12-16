export type ImportIdentity = {
  sourceBrand?: string;
  sourceOwner?: string;
  siteName: string;
  ownerName: string;
  telephone: string;
  whatsapp: string;
};

export function cleanImportedText(text: string, identity: ImportIdentity): string {
  const terms = [
    [identity.sourceBrand, identity.siteName],
    [identity.sourceOwner, identity.ownerName],
  ].filter((entry): entry is [string, string] => Boolean(entry[0]?.trim() && entry[1]))
    .map(([from, to]) => [from.trim(), to] as const)
    .sort(([a], [b]) => b.length - a.length);
  if (terms.length) {
    const escape = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const pattern = new RegExp("(?<![\\p{L}\\p{N}])(?:" + terms.map(([from]) => escape(from)).join("|") + ")(?![\\p{L}\\p{N}])", "giu");
    text = text.replace(pattern, (match) => terms.find(([from]) => from.toLowerCase() === match.toLowerCase())?.[1] ?? match);
  }
  return text.replace(/(?<![\p{L}\p{N}])(?:\+\d|00\d|0\d|\(\d{2,4}\)|\d{3}[- .]\d{3}|\d{10,15})[\d ().-]*\d?(?![\p{L}\p{N}])/gu, (match, offset: number, whole: string) => {
    const number = match.trimEnd().replace(/[.-]+$/, "");
    const digits = number.replace(/\D/g, "");
    if (digits.length < 10 || digits.length > (number.startsWith("00") ? 17 : 15)) return match;
    const label = whole.slice(Math.max(0, offset - 30), offset);
    const whatsapp = /(?:whats\s*app|واٹس\s*ایپ)[\s:–-]*$/iu.test(label);
    return (whatsapp ? identity.whatsapp : identity.telephone) + match.slice(number.length);
  });
}
