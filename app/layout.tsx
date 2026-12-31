import type { Metadata, Viewport } from "next";
import { Atkinson_Hyperlegible_Next } from "next/font/google";
import { profile } from "@/lib/data";
import "./globals.css";

// One family throughout: a typeface built for legibility, for a site about keeping things readable under pressure.
const sans = Atkinson_Hyperlegible_Next({ subsets: ["latin"], variable: "--font-sans", display: "swap" });

export const metadata: Metadata = {
  title: `${profile.name}, ${profile.role}`,
  description:
    `${profile.name} is a ${profile.role.toLowerCase()} at ${profile.company} with ${profile.yearsExperience} years of SRE, DevOps and cloud engineering across GCP, AWS and Azure.`,
  openGraph: {
    title: `${profile.name}, ${profile.role}`,
    description: "Keeping Google-scale production reliable, secure and fast: SRE, DevOps, cloud and AI automation.",
    type: "website",
  },
};

export const viewport: Viewport = { themeColor: "#ffffff" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={sans.variable}>
      <body>{children}</body>
    </html>
  );
}
