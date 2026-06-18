-- iOS ネイティブアプリの APNs プッシュ通知用デバイストークン保存テーブル。
-- 既存の push_subscriptions は Web-Push (VAPID) 用のカラム構成 (endpoint/p256dh/auth_key) のため、
-- APNs (device token) は別テーブルで管理する。Web/iOS の併用期間は両方へ送信する。
CREATE TABLE IF NOT EXISTS "public"."apns_tokens" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "device_token" "text" NOT NULL,
    "environment" "text" DEFAULT 'production'::"text" NOT NULL, -- 'sandbox' | 'production'
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);
ALTER TABLE "public"."apns_tokens" OWNER TO "postgres";

-- Primary Key
DO $$ BEGIN
    ALTER TABLE ONLY "public"."apns_tokens" ADD CONSTRAINT "apns_tokens_pkey" PRIMARY KEY ("id");
EXCEPTION WHEN others THEN null; END $$;

-- device_token は端末ごとに一意 (再登録時は upsert で更新)
DO $$ BEGIN
    ALTER TABLE ONLY "public"."apns_tokens" ADD CONSTRAINT "apns_tokens_device_token_key" UNIQUE ("device_token");
EXCEPTION WHEN others THEN null; END $$;

-- Foreign Key
DO $$ BEGIN
    ALTER TABLE ONLY "public"."apns_tokens" ADD CONSTRAINT "apns_tokens_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;
EXCEPTION WHEN others THEN null; END $$;

-- 検索用インデックス (送信時に user_id で引く)
CREATE INDEX IF NOT EXISTS "apns_tokens_user_id_idx" ON "public"."apns_tokens" ("user_id");

-- RLS: 本人のみ自分のトークンを管理できる (push_subscriptions の manage_push と同方針)
ALTER TABLE "public"."apns_tokens" ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  DROP POLICY IF EXISTS "manage_apns_tokens" ON "public"."apns_tokens";
END $$;

CREATE POLICY "manage_apns_tokens" ON "public"."apns_tokens" USING (("auth"."uid"() = "user_id")) WITH CHECK (("auth"."uid"() = "user_id"));

-- 権限付与
GRANT ALL ON TABLE "public"."apns_tokens" TO "anon", "authenticated", "service_role";
