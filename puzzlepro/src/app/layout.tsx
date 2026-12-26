import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { ScrollRiseProvider } from "@/components/ScrollRiseProvider";

const inter = localFont({
  src: "../../public/fonts/Inter-VariableFont_opsz,wght.ttf",
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: "PuzzlePro - 636 Coding Exercises for Kids | Blocks, HTML, CSS, JavaScript, Python",
  description: "Learn to code with 636 interactive coding exercises for kids. Master Scratch Blocks, HTML, CSS, JavaScript, and Python through fun gamified adventures!",
  keywords: ["coding for kids", "Scratch blocks", "HTML for kids", "CSS", "JavaScript", "Python", "PuzzlePro", "gamified learning"],
  icons: {
    icon: "/logo.png",
    shortcut: "/logo.png",
    apple: "/logo.png",
  },
  openGraph: {
    title: "PuzzlePro - 636 Coding Exercises for Kids | Blocks, HTML, CSS, JavaScript, Python",
    description: "Learn to code with 636 interactive coding exercises for kids. Master Scratch Blocks, HTML, CSS, JavaScript, and Python through fun gamified adventures!",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${inter.variable} font-sans h-full antialiased`}>
      <head>
        <link rel="icon" href="/logo.png" />
      </head>
      <body className={`${inter.className} min-h-full flex flex-col`}>
        <ScrollRiseProvider>{children}</ScrollRiseProvider>
      </body>
    </html>
  );
}
