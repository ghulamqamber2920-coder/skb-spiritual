import { newElement, type LayoutElement } from "./layout";
import { bi, type Item, type Site } from "./model";

export function prayerPageDraft(page: Item, site: Site): Item {
  const block = (type: LayoutElement["type"], en: string, ur: string, url = "") =>
    ({ ...newElement(type), text: bi(en, ur), url });
  const section = (children: LayoutElement[], columns = 1) =>
    ({ ...newElement("Container"), children, columns, padding: 16, radius: 12 });
  const heading = (en: string, ur: string) => block("Heading", en, ur);
  const text = (en: string, ur: string) => block("Text", en, ur);
  const button = (en: string, ur: string, url: string) => block("Button", en, ur, url);
  const image = site.media.find((asset) => asset.id === "istikhara-prayer-beads");
  const articleCards = site.articles.filter((article) => article.visible && article.slug).slice(0, 3);
  const relatedLinks = (entries: Site["articles"]) => entries.filter((entry) => entry.visible && entry.slug).slice(0, 5)
    .map((entry) => ({ ...newElement("Button"), text: entry.title, url: "/" + entry.slug }));
  return {
    ...page,
    presentation: "prayer-guide",
    blocks: [],
    layout: [
      section([
        section([
          ...(image ? [{ ...newElement("Image"), image: image.id }] : []),
          text("Use this guide to prepare for the prayer, follow the steps, and think through your decision afterward.", "نماز کی تیاری، طریقہ اور اس کے بعد فیصلہ کرنے کے لیے اس رہنمائی سے مدد لیں۔"),
          heading("When to pray Istikhara", "استخارہ کب کریں"),
          text("When you face a permissible choice, ask Allah for what is best and consider the information and advice available to you.", "جب کوئی جائز فیصلہ درپیش ہو تو اللہ سے بھلائی مانگیں اور دستیاب معلومات اور مشورے پر غور کریں۔"),
          heading("How to prepare", "تیاری کیسے کریں"),
          text("Make your intention clear and choose a time when voluntary prayer is permitted.", "اپنی نیت واضح کریں اور ایسا وقت منتخب کریں جب نفل نماز کی اجازت ہو۔"),
          heading("Prayer and supplication", "نماز اور دعا"),
          text("Pray two voluntary rak‘ahs and ask Allah to make what is good easy for you.", "دو رکعت نفل پڑھیں اور اللہ سے دعا کریں کہ آپ کے لیے بھلائی آسان فرما دے۔"),
          block("List", "Make your intention for voluntary prayer.\nPray two rak‘ahs.\nAsk Allah for what is best in the decision you face.", "نفل نماز کی نیت کریں۔\nدو رکعت ادا کریں۔\nاپنے فیصلے کے لیے اللہ سے بھلائی مانگیں۔"),
          heading("After the prayer", "نماز کے بعد"),
          text("Continue taking practical steps. You can seek advice and move forward as the situation becomes clearer.", "عملی اقدامات جاری رکھیں۔ مشورہ لیں اور جب صورت حال واضح ہو تو آگے بڑھیں۔"),
          heading("Common questions", "عام سوالات"),
          block("FAQ", "Do I need to see a dream?\nA dream is not required for Istikhara.", "کیا خواب دیکھنا ضروری ہے؟\nاستخارے کے لیے خواب دیکھنا ضروری نہیں۔"),
          block("FAQ", "Can I ask someone for advice?\nYou can consult someone you trust while considering your decision.", "کیا میں کسی سے مشورہ لے سکتا ہوں؟\nآپ کسی قابل اعتماد شخص سے مشورہ لے سکتے ہیں۔"),
          block("FAQ", "What if I am still unsure?\nTake time to consider the options and seek guidance where helpful.", "اگر مجھے اب بھی تردد ہو تو کیا کروں؟\nاپنے اختیارات پر غور کریں اور ضرورت کے مطابق رہنمائی لیں۔"),
          ...(articleCards.length ? [
            heading("Keep reading", "مزید پڑھیں"),
            section(articleCards.map((article) => section([
              { ...newElement("Heading"), text: article.title },
              { ...newElement("Text"), text: article.description },
              button("Read guide", "مضمون پڑھیں", "/" + article.slug),
            ])), 3),
          ] : []),
        ]),
        section([
          section([
            heading("Need help with a decision?", "کسی فیصلے میں مدد چاہیے؟"),
            text(site.settings.brand.en, site.settings.brand.ur),
            button("Message us", "پیغام بھیجیں", "whatsapp"),
            button("Call us", "کال کریں", "phone"),
          ]),
          section([
            heading("Related guides", "متعلقہ رہنما مضامین"),
            ...relatedLinks(site.articles),
            ...(site.pages.some((row) => row.slug === "guides") ? [button("Browse guides", "رہنما مضامین دیکھیں", "/guides")] : []),
          ]),
          section([
            heading("Explore services", "خدمات دیکھیں"),
            ...relatedLinks(site.services),
          ]),
        ]),
      ], 2),
      section([
        heading("Talk through your next step", "اپنے اگلے قدم پر بات کریں"),
        text("Share your question with our team.", "اپنا سوال ہماری ٹیم کے ساتھ شیئر کریں۔"),
        button("WhatsApp", "واٹس ایپ", "whatsapp"),
        button("Call", "کال", "phone"),
      ]),
    ],
  };
}
