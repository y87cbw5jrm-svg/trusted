import type { Metadata } from "next";
import "./globals.css";
import {ThemeInit} from "./theme";

export const metadata: Metadata = {
  title: "Trusted — Introduced by the people who know you",
  description: "A more personal way to meet, introduced by the people who know you. Join the Trusted waitlist in Amsterdam and Utrecht.",
  other: {
    "codex-preview": "development",
  },
  icons: {
    icon: "/images/trusted-logo.jpeg",
    shortcut: "/images/trusted-logo.jpeg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased"><ThemeInit/>{children}</body>
    </html>
  );
}
