import type { Metadata } from "next";
import "./globals.css";
import { LanguageProvider } from "@/i18n/LanguageContext";

export const metadata: Metadata = {
  title: "EduArena — Interaktiv O'quv va Bellashuv Platformasi",
  description:
    "1–11 sinf o'quvchilari va ustozlar uchun o'zbek, rus va ingliz tillaridagi gamifikatsiyalashgan ta'lim platformasi.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="uz" className="dark">
      <body className="min-h-screen arena-grid-bg">
        <LanguageProvider>{children}</LanguageProvider>
      </body>
    </html>
  );
}
