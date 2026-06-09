import type { Metadata } from "next";
import "./globals.css";
import { ToastProvider } from "@/components/ToastProvider";

export const metadata: Metadata = {
  title: "Depvion — Scan dependency files for CVEs without connecting your repo",
  description:
    "Drop in a pom.xml, package.json, or requirements.txt — get vulnerability results in seconds. No OAuth. No repo access. Free forever for individual devs.",
  metadataBase: new URL("https://depvion.com"),
  openGraph: {
    title: "Depvion — Dependency security made simple",
    description:
      "Scan your dependency files for CVEs in 10 seconds. No repo connection, no demo call, no credit card.",
    url: "https://depvion.com",
    siteName: "Depvion",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Depvion",
    description:
      "Scan your dependency files for CVEs in 10 seconds. No repo connection.",
  },
  icons: {
    icon: "/favicon.svg",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-bg text-ink antialiased font-sans">
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
