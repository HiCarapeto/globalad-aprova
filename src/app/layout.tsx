import type { Metadata, Viewport } from "next";
import { Bebas_Neue, JetBrains_Mono, Poppins } from "next/font/google";
import "./globals.css";

const display = Bebas_Neue({ weight: "400", subsets: ["latin"], variable: "--f-display" });
const corpo = Poppins({
  weight: ["400", "500", "600", "700"],
  subsets: ["latin"],
  variable: "--f-body",
});
const mono = JetBrains_Mono({ weight: ["400", "600"], subsets: ["latin"], variable: "--f-mono" });

export const metadata: Metadata = {
  title: "Global AD Aprova",
  description: "Planejamento e aprovação de conteúdo de redes sociais da Global AD",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#111013" },
    { media: "(prefers-color-scheme: light)", color: "#F7F4F5" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={`${display.variable} ${corpo.variable} ${mono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
