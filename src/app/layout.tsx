import type { Metadata } from "next";
import { Inter, Poppins, Noto_Sans_JP } from "next/font/google";
import "./globals.css";
import { AppLayout } from "@/components/app-layout";

// フォントの設定
const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter"
});

const poppins = Poppins({
  weight: ["400", "500", "600", "700", "800"],
  subsets: ["latin"],
  variable: "--font-poppins"
});

const notoSansJP = Noto_Sans_JP({
  subsets: ["latin"],
  variable: "--font-noto-sans-jp"
});

export const metadata: Metadata = {
  title: "Attendance Record",
  description: "Team attendance management app",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ja">
      <body className={`${inter.variable} ${poppins.variable} ${notoSansJP.variable} font-sans bg-[#F8F9FA] text-[#2C3E50] antialiased`}>
        <AppLayout>
          {children}
        </AppLayout>
      </body>
    </html>
  );
}