import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Legal Intake Agent Starter | DotXeven",
  description:
    "Open-source vertical AI agent starter for legal intake: structured fact extraction, viability scoring, and JSON/Markdown case briefs.",
  openGraph: {
    title: "Legal Intake Agent Starter | DotXeven",
    description: "A clean single-agent legal intake and case-scoring pipeline you can customize.",
    type: "website",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
