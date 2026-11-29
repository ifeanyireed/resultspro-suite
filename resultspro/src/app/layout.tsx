import type { Metadata } from "next";
import "./globals.css";
import "./nets.css";
import { ScrollRiseProvider } from "@/components/ScrollRiseProvider";

export const metadata: Metadata = {
  title: {
    default: "ResultsPRO - AI School Result Processing & Performance Intelligence",
    template: "%s | ResultsPRO",
  },
  description:
    "AI-powered marksheet OCR, pre-publication result auditing, terminal broadsheets, scratch card verification, and academic performance intelligence for schools.",
  icons: {
    icon: "/logo.png",
    shortcut: "/logo.png",
    apple: "/logo.png",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="icon" href="/logo.png" />
      </head>
      <body suppressHydrationWarning>
        <ScrollRiseProvider>{children}</ScrollRiseProvider>
      </body>
    </html>
  );
}
