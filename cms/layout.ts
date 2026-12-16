import { z } from "zod";

const localized = z.object({ en: z.string().max(12000).default(""), ur: z.string().max(12000).default("") }).prefault({});
const hex = z.string().regex(/^#[0-9a-f]{6}$/i).or(z.literal("")).default("");
const key = z.string().regex(/^[a-z0-9-]{1,100}$/);
export const elementTypes = ["Container", "Heading", "Text", "Image", "Button", "Divider", "Form", "Popup", "Navigation", "List", "FAQ"] as const;
export type ElementType = typeof elementTypes[number];
export interface LayoutElement {
  id: string;
  type: ElementType;
  text: { en: string; ur: string };
  url: string;
  image: string;
  background: string;
  color: string;
  padding: number;
  margin: number;
  radius: number;
  width: number;
  columns: number;
  align: "start" | "center" | "end";
  device: "all" | "desktop" | "mobile";
  effect: "none" | "shadow";
  delivery: "whatsapp" | "inbox";
  children: LayoutElement[];
}
export const element: z.ZodType<LayoutElement> = z.lazy(() => z.object({
  id: key,
  type: z.enum(elementTypes).default("Text"),
  text: localized,
  url: z.string().max(1000).default(""),
  image: z.string().max(100).default(""),
  background: hex,
  color: hex,
  padding: z.number().int().min(0).max(120).default(0),
  margin: z.number().int().min(0).max(120).default(0),
  radius: z.number().int().min(0).max(40).default(0),
  width: z.number().int().min(10).max(100).default(100),
  columns: z.number().int().min(1).max(4).default(1),
  align: z.enum(["start", "center", "end"]).default("start"),
  device: z.enum(["all", "desktop", "mobile"]).default("all"),
  effect: z.enum(["none", "shadow"]).default("none"),
  delivery: z.enum(["whatsapp", "inbox"]).default("whatsapp"),
  children: z.array(element).max(40).default([]),
}));
export const layout = z.array(element).max(40).superRefine((nodes, ctx) => {
  const seen = new Set<string>();
  let count = 0;
  function check(list: LayoutElement[], depth: number) {
    for (const node of list) {
      count++;
      if (depth > 5 || count > 250 || seen.has(node.id)) {
        ctx.addIssue({ code: "custom", message: "Layout exceeds nesting or size limits, or has duplicate IDs." });
        return;
      }
      seen.add(node.id);
      if (node.children.length && node.type !== "Container")
        ctx.addIssue({ code: "custom", message: "Only containers can contain elements." });
      check(node.children, depth + 1);
    }
  }
  check(nodes, 0);
});
export const studioLayout = z.object({
  header: layout.optional(),
  footer: layout.optional(),
  templates: z.array(z.object({ id: key, name: z.string().min(1).max(100), nodes: layout })).max(30).optional(),
}).optional();
export function newElement(type: ElementType): LayoutElement {
  return element.parse({ id: "el-" + crypto.randomUUID(), type });
}
