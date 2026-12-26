import type { Metadata } from "next";
import LegalPage from "@/app/components/site/LegalPage";

/* Content lives in content/legal/datenschutz.md (German, binding; English summary at
 * the top). openGraph is restated because it does not compose from a segment's
 * own title — see app/loop/page.tsx. */
export const metadata: Metadata = {
  title: "Datenschutzerklärung — Lucky Loop",
  description:
    "Was diese Website mit Daten tut: Hosting, E-Mail, keine Cookies, keine Analyse. Privacy notice of the site.",
  openGraph: {
    type: "website",
    siteName: "Lucky Loop",
    url: "/datenschutz",
    title: "Datenschutzerklärung — Lucky Loop",
    description:
      "Was diese Website mit Daten tut: Hosting, E-Mail, keine Cookies, keine Analyse. Privacy notice of the site.",
  },
  twitter: {
    card: "summary_large_image",
    title: "Datenschutzerklärung — Lucky Loop",
    description:
      "Was diese Website mit Daten tut: Hosting, E-Mail, keine Cookies, keine Analyse. Privacy notice of the site.",
  },
};

export default function Page() {
  return <LegalPage slug="datenschutz" />;
}
