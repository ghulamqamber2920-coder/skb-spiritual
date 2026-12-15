import { Public } from "@/cms/public";
export const metadata = {
  title: "Syed Kashif Bukhari",
  robots: { index: false, follow: false },
};
export default function Fallback() {
  return <Public path="/fallback" />;
}
