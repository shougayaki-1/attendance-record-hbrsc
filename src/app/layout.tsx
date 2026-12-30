import type { Metadata, Viewport } from "next";
import "./globals.css";
import { AppLayout } from "@/components/app-layout";
import { ConfirmProvider } from "@/components/confirm-dialog";
import { Toaster } from "@/components/ui/sonner";
import { OfflineIndicator } from "@/components/offline-indicator";
import { GoogleAnalytics } from '@next/third-parties/google';
import { IosPwaLinkHandler } from "@/components/ios-pwa-link-handler";

import { env } from "@/env";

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
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const gaId = env.NEXT_PUBLIC_GA_ID;

  return (
    <html lang="ja" suppressHydrationWarning>
      <body className="font-sans bg-background text-foreground antialiased">
        <ConfirmProvider>
          <AppLayout>
            {children}
          </AppLayout>
        </ConfirmProvider>

        <Toaster />
        <OfflineIndicator />
        <IosPwaLinkHandler />

        {/* ★削除: ここにあった Script タグ (register-sw) を削除してください */}

        {gaId && <GoogleAnalytics gaId={gaId} />}
      </body>
    </html>
  );
}