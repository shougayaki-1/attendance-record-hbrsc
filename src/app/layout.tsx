import type { Metadata, Viewport } from "next";
import { Inter, Poppins, Noto_Sans_JP } from "next/font/google";
import "./globals.css";
import { AppLayout } from "@/components/app-layout";
import { Toaster } from "@/components/ui/sonner";
import { OfflineIndicator } from "@/components/offline-indicator";
import Script from "next/script";
import { GoogleAnalytics } from '@next/third-parties/google';

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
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
  title: "出欠確認アプリ | Attendance",
  description: "チームの出欠管理をもっと簡単に。スポーツ少年団・部活動向けプラットフォーム。",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Attendance",
  },
  icons: {
    apple: "/icon-192x192.png",
  },
  // Google Search Console 所有権確認
  verification: {
    google: "ここにGoogleSearchConsoleの確認コードを入れる",
  },
};

export const viewport: Viewport = {
  themeColor: "#2255CC",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const gaId = process.env.NEXT_PUBLIC_GA_ID;

  return (
    <html lang="ja" suppressHydrationWarning>
      <body className={`${inter.variable} ${poppins.variable} ${notoSansJP.variable} font-sans bg-background text-foreground antialiased`}>
        <AppLayout>
          {children}
        </AppLayout>

        <Toaster />
        <OfflineIndicator />

        {/* Service Worker登録スクリプト */}
        <Script id="register-sw" strategy="afterInteractive">
          {`
            if ('serviceWorker' in navigator) {
              window.addEventListener('load', function() {
                navigator.serviceWorker.register('/custom-sw.js')
                  .then(function(registration) {
                    console.log('SW registered:', registration.scope);
                  })
                  .catch(function(err) {
                    console.log('SW registration failed:', err);
                  });
              });
            }
          `}
        </Script>

        {gaId && <GoogleAnalytics gaId={gaId} />}
      </body>
    </html>
  );
}