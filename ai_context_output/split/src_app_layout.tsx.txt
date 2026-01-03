import type { Metadata, Viewport } from "next";
import { Inter, Poppins, Noto_Sans_JP } from "next/font/google";
import "./globals.css";
import { AppLayout } from "@/components/app-layout";
import { Toaster } from "@/components/ui/sonner";
import { OfflineIndicator } from "@/components/offline-indicator";
import Script from "next/script";
import { GoogleAnalytics } from '@next/third-parties/google';
import { IosPwaLinkHandler } from "@/components/ios-pwa-link-handler"; // ★追加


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
        <IosPwaLinkHandler /> {/* ★ここに追加 (画面には何も表示されません) */}


        {/* Service Worker 強制更新・登録スクリプト */}
        <Script id="register-sw" strategy="afterInteractive">
          {`
            if ('serviceWorker' in navigator) {
              window.addEventListener('load', async function() {
                try {
                  const registrations = await navigator.serviceWorker.getRegistrations();
                  
                  // 1. 既存のSWをチェック
                  for (let registration of registrations) {
                    // custom-sw.js 以外（next-pwaが生成したsw.jsなど）は登録解除
                    if (registration.active && !registration.active.scriptURL.includes('custom-sw.js')) {
                      await registration.unregister();
                      console.log('Unregistered conflicting SW:', registration.scope);
                    }
                  }

                  // 2. キャッシュバスター付きで custom-sw.js を登録
                  // これによりブラウザは必ず新しいファイルをフェッチします
                  const swUrl = '/custom-sw.js?v=' + new Date().getTime();
                  
                  const registration = await navigator.serviceWorker.register(swUrl, {
                    scope: '/'
                  });
                  
                  // 更新が見つかったら即座に適用
                  registration.onupdatefound = () => {
                    const installingWorker = registration.installing;
                    if (installingWorker) {
                      installingWorker.onstatechange = () => {
                        if (installingWorker.state === 'installed' && navigator.serviceWorker.controller) {
                          // 新しいコンテンツが利用可能
                          console.log('New content is available; please refresh.');
                        }
                      };
                    }
                  };

                  console.log('Custom SW registered with scope:', registration.scope);
                  
                } catch (err) {
                  console.error('SW registration failed:', err);
                }
              });
            }
          `}
        </Script>

        {gaId && <GoogleAnalytics gaId={gaId} />}
      </body>
    </html>
  );
}