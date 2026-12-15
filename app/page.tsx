import { Public, pageMetadata } from "@/cms/public";
export const metadata = pageMetadata("/");
export default function Home() {
  return <Public path="/" />;
}
