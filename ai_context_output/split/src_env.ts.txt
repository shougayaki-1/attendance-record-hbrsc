import { createEnv } from "@t3-oss/env-nextjs";
import { z } from "zod";

export const env = createEnv({
  /*
   * サーバーサイド専用の環境変数
   * これらはクライアントサイドのバンドルには含まれません
   */
  server: {
    // 必須のキー
    SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
    VAPID_PRIVATE_KEY: z.string().min(1),
    GAS_MAIL_APP_URL: z.string().url(),
    GAS_API_TOKEN: z.string().min(1),
    
    // Google Drive 関連
    GOOGLE_CLIENT_EMAIL: z.string().email(),
    GOOGLE_PRIVATE_KEY: z.string().min(1),
    GOOGLE_DRIVE_FOLDER_ID: z.string().min(1),
    GOOGLE_IMPERSONATE_EMAIL: z.string().email().optional(), // コード内で空文字チェックがあるため任意

    // Cloudflare 関連
    TURNSTILE_SECRET_KEY: z.string().min(1),
    CLOUDFLARE_LOGGER_URL: z.string().url().optional(), // 開発環境などで設定しない場合を考慮して任意
    CLOUDFLARE_LOGGER_KEY: z.string().optional(),

    // その他（現在のコードで使われているか不明確なものはOptional推奨）
    RESEND_API_KEY: z.string().optional(),
    SENTRY_AUTH_TOKEN: z.string().optional(),
    GEMINI_API_KEY: z.string().optional(),
  },

  /*
   * クライアントサイドに公開する環境変数
   * `NEXT_PUBLIC_` で始まる必要があります
   */
  client: {
    NEXT_PUBLIC_SUPABASE_URL: z.string().url(),
    NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(1),
    NEXT_PUBLIC_BASE_URL: z.string().url(),
    NEXT_PUBLIC_VAPID_PUBLIC_KEY: z.string().min(1),
    NEXT_PUBLIC_TURNSTILE_SITE_KEY: z.string().min(1),
    NEXT_PUBLIC_GA_ID: z.string().min(1).optional(),
  },

  /*
   * ランタイム環境変数のマッピング
   * Next.jsの仕様上、process.envから値を明示的に渡す必要があります
   */
  runtimeEnv: {
    // Server
    SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,
    VAPID_PRIVATE_KEY: process.env.VAPID_PRIVATE_KEY,
    GAS_MAIL_APP_URL: process.env.GAS_MAIL_APP_URL,
    GAS_API_TOKEN: process.env.GAS_API_TOKEN,
    GOOGLE_CLIENT_EMAIL: process.env.GOOGLE_CLIENT_EMAIL,
    GOOGLE_PRIVATE_KEY: process.env.GOOGLE_PRIVATE_KEY,
    GOOGLE_DRIVE_FOLDER_ID: process.env.GOOGLE_DRIVE_FOLDER_ID,
    GOOGLE_IMPERSONATE_EMAIL: process.env.GOOGLE_IMPERSONATE_EMAIL,
    TURNSTILE_SECRET_KEY: process.env.TURNSTILE_SECRET_KEY,
    CLOUDFLARE_LOGGER_URL: process.env.CLOUDFLARE_LOGGER_URL,
    CLOUDFLARE_LOGGER_KEY: process.env.CLOUDFLARE_LOGGER_KEY,
    RESEND_API_KEY: process.env.RESEND_API_KEY,
    SENTRY_AUTH_TOKEN: process.env.SENTRY_AUTH_TOKEN,
    GEMINI_API_KEY: process.env.GEMINI_API_KEY,

    // Client
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    NEXT_PUBLIC_BASE_URL: process.env.NEXT_PUBLIC_BASE_URL,
    NEXT_PUBLIC_VAPID_PUBLIC_KEY: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY,
    NEXT_PUBLIC_TURNSTILE_SITE_KEY: process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY,
    NEXT_PUBLIC_GA_ID: process.env.NEXT_PUBLIC_GA_ID,
  },

  /*
   * 空文字を undefined として扱います
   */
  emptyStringAsUndefined: true,
});