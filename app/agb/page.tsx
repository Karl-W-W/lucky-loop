import type { Metadata } from "next";
import LegalPage from "@/app/components/site/LegalPage";

/* Content lives in content/legal/agb.md (German, binding; English summary at
 * the top). openGraph is restated because it does not compose from a segment's
 * own title — see app/loop/page.tsx. */
export const metadata: Metadata = {
  title: "AGB — Lucky Loop",
  description:
    "Auf dieser Website wird derzeit nichts verkauft. Was das für AGB heißt und welche Lizenz für die Vorschau gilt. Nothing is sold here at present.",
  openGraph: {
    type: "website",
    siteName: "Lucky Loop",
    url: "/agb",
    title: "AGB — Lucky Loop",
    description:
      "Auf dieser Website wird derzeit nichts verkauft. Was das für AGB heißt und welche Lizenz für die Vorschau gilt. Nothing is sold here at present.",
  },
  twitter: {
    card: "summary_large_image",
    title: "AGB — Lucky Loop",
    description:
      "Auf dieser Website wird derzeit nichts verkauft. Was das für AGB heißt und welche Lizenz für die Vorschau gilt. Nothing is sold here at present.",
  },
};

export default function Page() {
  return <LegalPage slug="agb" />;
}
