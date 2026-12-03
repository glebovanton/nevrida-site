import type { ReactNode } from "react";
import { Analytics } from "@/components/Analytics";
import { rootMetadata } from "@/lib/seo";
import "@/app/globals.css";
import "@/app/editorial.css";

export const metadata = rootMetadata("ru");
export const viewport = { width: "device-width", initialScale: 1, themeColor: "#10100d" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="ru"><body>{children}<Analytics locale="ru" /></body></html>;
}
