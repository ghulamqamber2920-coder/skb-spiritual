import { Public, pageMetadata } from "@/cms/public";
import { built, paths } from "@/cms/content";
type Props = { params: Promise<{ path: string[] }> };
export const dynamicParams = false;
export function generateStaticParams() {
  return paths(built)
    .filter((path) => path !== "/")
    .map((p) => ({ path: p.slice(1).split("/") }));
}
export async function generateMetadata({ params }: Props) {
  return pageMetadata("/" + (await params).path.join("/"));
}
export default async function Page({ params }: Props) {
  return <Public path={"/" + (await params).path.join("/")} />;
}
