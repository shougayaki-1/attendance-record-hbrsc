-- Live Activities (ActivityKit) の更新用 push-to-start / update トークン保存テーブル (v2 用、先行作成)。
-- 端末が Activity.request(pushType: .token) で取得した push token をイベント単位で保存し、
-- Edge Function (push-live-activity) が attendances 変更時に該当 token へ liveactivity push を配信する。
CREATE TABLE IF NOT EXISTS "public"."live_activity_tokens" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "event_id" "uuid" NOT NULL,
    "user_id" "uuid" NOT NULL,
    "push_token" "text" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);
ALTER TABLE "public"."live_activity_tokens" OWNER TO "postgres";

-- Primary Key
DO $$ BEGIN
    ALTER TABLE ONLY "public"."live_activity_tokens" ADD CONSTRAINT "live_activity_tokens_pkey" PRIMARY KEY ("id");
EXCEPTION WHEN others THEN null; END $$;

-- 1ユーザー × 1イベント × 1端末トークンで一意 (再開始時は upsert)
DO $$ BEGIN
    ALTER TABLE ONLY "public"."live_activity_tokens" ADD CONSTRAINT "live_activity_tokens_event_user_token_key" UNIQUE ("event_id", "user_id", "push_token");
EXCEPTION WHEN others THEN null; END $$;

-- Foreign Keys
DO $$ BEGIN
    ALTER TABLE ONLY "public"."live_activity_tokens" ADD CONSTRAINT "live_activity_tokens_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE CASCADE;
EXCEPTION WHEN others THEN null; END $$;

DO $$ BEGIN
    ALTER TABLE ONLY "public"."live_activity_tokens" ADD CONSTRAINT "live_activity_tokens_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;
EXCEPTION WHEN others THEN null; END $$;

-- 配信時に event_id で引くためのインデックス
CREATE INDEX IF NOT EXISTS "live_activity_tokens_event_id_idx" ON "public"."live_activity_tokens" ("event_id");

-- RLS: 本人のみ自分のトークンを管理できる
ALTER TABLE "public"."live_activity_tokens" ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  DROP POLICY IF EXISTS "manage_live_activity_tokens" ON "public"."live_activity_tokens";
END $$;

CREATE POLICY "manage_live_activity_tokens" ON "public"."live_activity_tokens" USING (("auth"."uid"() = "user_id")) WITH CHECK (("auth"."uid"() = "user_id"));

-- 権限付与
GRANT ALL ON TABLE "public"."live_activity_tokens" TO "anon", "authenticated", "service_role";
