import { createEnv } from "@t3-oss/env-nextjs";
import { z } from "zod";

export const env = createEnv({
  server: {
    SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
    VAPID_PRIVATE_KEY: z.string().min(1),
    GAS_MAIL_APP_URL: z.string().url(),
    GAS_API_TOKEN: z.string().min(1),
    GOOGLE_CLIENT_EMAIL: z.string().email(),
    GOOGLE_PRIVATE_KEY: z.string().min(1),
    GOOGLE_DRIVE_FOLDER_ID: z.string().min(1),
    GOOGLE_IMPERSONATE_EMAIL: z.string().email().optional(),
    TURNSTILE_SECRET_KEY: z.string().min(1),
    CLOUDFLARE_LOGGER_URL: z.string().url().optional(),
    CLOUDFLARE_LOGGER_KEY: z.string().optional(),
    // ★追加
    TOKEN_SECRET: z.string().min(32),
    SESSION_SECRET: z.string().min(32),
    // APNs (iOS ネイティブアプリ用、未発行のため optional)
    APNS_KEY: z.string().optional(),          // .p8 鍵の中身 (-----BEGIN PRIVATE KEY-----...)
    APNS_KEY_ID: z.string().optional(),       // 10桁の Key ID
    APNS_TEAM_ID: z.string().optional(),      // 10桁の Team ID
    APNS_BUNDLE_ID: z.string().optional(),    // アプリの Bundle ID (apns-topic)
    APNS_ENV: z.enum(["sandbox", "production"]).optional(),
  },
  client: {
    NEXT_PUBLIC_SUPABASE_URL: z.string().url(),
    NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(1),
    NEXT_PUBLIC_BASE_URL: z.string().url(),
    NEXT_PUBLIC_VAPID_PUBLIC_KEY: z.string().min(1),
    NEXT_PUBLIC_TURNSTILE_SITE_KEY: z.string().min(1),
    NEXT_PUBLIC_GA_ID: z.string().min(1).optional(),
    // 地図 (MapTiler)。未設定でも OSM ラスタ + Nominatim にフォールバックして動作する。
    NEXT_PUBLIC_MAPTILER_KEY: z.string().min(1).optional(),
  },
  runtimeEnv: {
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
    TOKEN_SECRET: process.env.TOKEN_SECRET,
    SESSION_SECRET: process.env.SESSION_SECRET,
    APNS_KEY: process.env.APNS_KEY,
    APNS_KEY_ID: process.env.APNS_KEY_ID,
    APNS_TEAM_ID: process.env.APNS_TEAM_ID,
    APNS_BUNDLE_ID: process.env.APNS_BUNDLE_ID,
    APNS_ENV: process.env.APNS_ENV,

    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    NEXT_PUBLIC_BASE_URL: process.env.NEXT_PUBLIC_BASE_URL,
    NEXT_PUBLIC_VAPID_PUBLIC_KEY: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY,
    NEXT_PUBLIC_TURNSTILE_SITE_KEY: process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY,
    NEXT_PUBLIC_GA_ID: process.env.NEXT_PUBLIC_GA_ID,
    NEXT_PUBLIC_MAPTILER_KEY: process.env.NEXT_PUBLIC_MAPTILER_KEY,
  },
  emptyStringAsUndefined: true,
});