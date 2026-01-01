-- 初期設定
SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

-- スキーマ設定
ALTER SCHEMA "public" OWNER TO "postgres";

-- 拡張機能 (IF NOT EXISTSがついているので安全)
CREATE EXTENSION IF NOT EXISTS "pg_graphql" WITH SCHEMA "graphql";
CREATE EXTENSION IF NOT EXISTS "pg_stat_statements" WITH SCHEMA "extensions";
CREATE EXTENSION IF NOT EXISTS "pgcrypto" WITH SCHEMA "extensions";
CREATE EXTENSION IF NOT EXISTS "supabase_vault" WITH SCHEMA "vault";
CREATE EXTENSION IF NOT EXISTS "uuid-ossp" WITH SCHEMA "extensions";

-- ENUM定義 (エラー回避ブロック)
DO $$ BEGIN
    CREATE TYPE "public"."admin_role" AS ENUM ('owner', 'coach', 'manager', 'admin');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;
ALTER TYPE "public"."admin_role" OWNER TO "postgres";

DO $$ BEGIN
    CREATE TYPE "public"."attendance_status" AS ENUM ('present', 'absent', 'late', 'early_leave', 'undecided');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;
ALTER TYPE "public"."attendance_status" OWNER TO "postgres";

DO $$ BEGIN
    CREATE TYPE "public"."member_status" AS ENUM ('active', 'archived');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;
ALTER TYPE "public"."member_status" OWNER TO "postgres";

DO $$ BEGIN
    CREATE TYPE "public"."team_category" AS ENUM ('school', 'general');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;
ALTER TYPE "public"."team_category" OWNER TO "postgres";

-- 関数定義
CREATE OR REPLACE FUNCTION "public"."claim_member"("p_claim_code" "text", "p_birth_month" integer) RETURNS boolean
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
declare
  v_member_id uuid;
  v_family_id uuid;
  v_user_id uuid;
  v_count integer;
begin
  v_user_id := auth.uid();

  select family_id into v_family_id
  from public.family_users
  where user_id = v_user_id
  limit 1;

  if v_family_id is null then
    raise exception '家族グループが見つかりません';
  end if;

  select count(*) into v_count
  from public.members
  where upper(claim_code) = upper(p_claim_code)
    and birth_month = p_birth_month
    and family_id is null;

  if v_count > 1 then
    raise exception 'コードが重複しています。チーム管理者に問い合わせてください。';
  end if;

  if v_count = 0 then
    raise exception 'コードまたは誕生月が間違っているか、既に連携済みです。';
  end if;

  select id into v_member_id
  from public.members
  where upper(claim_code) = upper(p_claim_code)
    and birth_month = p_birth_month
    and family_id is null
  limit 1;

  update public.members
  set family_id = v_family_id,
      claim_code = null
  where id = v_member_id;

  return true;
end;
$$;
ALTER FUNCTION "public"."claim_member" OWNER TO "postgres";

CREATE OR REPLACE FUNCTION "public"."get_my_family_ids"() RETURNS TABLE("family_id" "uuid")
    LANGUAGE "sql" SECURITY DEFINER
    AS $$
  SELECT family_id FROM family_users WHERE user_id = auth.uid();
$$;
ALTER FUNCTION "public"."get_my_family_ids"() OWNER TO "postgres";

CREATE OR REPLACE FUNCTION "public"."get_my_team_ids"() RETURNS SETOF "uuid"
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
BEGIN
  RETURN QUERY
    SELECT team_id FROM team_admins WHERE user_id = auth.uid()
    UNION
    SELECT id FROM teams WHERE owner_id = auth.uid()
    UNION
    SELECT m.team_id 
    FROM members m
    JOIN family_users fu ON m.family_id = fu.family_id
    WHERE fu.user_id = auth.uid();
END;
$$;
ALTER FUNCTION "public"."get_my_team_ids"() OWNER TO "postgres";

CREATE OR REPLACE FUNCTION "public"."get_user_role_in_team"("_team_id" "uuid") RETURNS "text"
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
DECLARE
  _role text;
  _user_id UUID := auth.uid();
BEGIN
  IF EXISTS (SELECT 1 FROM teams WHERE id = _team_id AND owner_id = _user_id) THEN
    RETURN 'owner';
  END IF;
  SELECT role::text INTO _role FROM team_admins WHERE team_id = _team_id AND user_id = _user_id;
  IF _role IS NOT NULL THEN
    RETURN _role;
  END IF;
  IF EXISTS (
    SELECT 1 FROM members m
    JOIN family_users fu ON m.family_id = fu.family_id
    WHERE m.team_id = _team_id AND fu.user_id = _user_id
  ) THEN
    RETURN 'general';
  END IF;
  RETURN 'none';
END;
$$;
ALTER FUNCTION "public"."get_user_role_in_team" OWNER TO "postgres";

CREATE OR REPLACE FUNCTION "public"."is_team_admin"("p_team_id" "uuid") RETURNS boolean
    LANGUAGE "sql" SECURITY DEFINER
    AS $$
  SELECT EXISTS (
    SELECT 1 FROM team_admins
    WHERE team_id = p_team_id AND user_id = auth.uid()
  ) OR EXISTS (
    SELECT 1 FROM teams
    WHERE id = p_team_id AND owner_id = auth.uid()
  );
$$;
ALTER FUNCTION "public"."is_team_admin" OWNER TO "postgres";

CREATE OR REPLACE FUNCTION "public"."handle_new_team"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
BEGIN
  INSERT INTO public.team_admins (team_id, user_id, role)
  VALUES (NEW.id, NEW.owner_id, 'owner');
  RETURN NEW;
END;
$$;
ALTER FUNCTION "public"."handle_new_team" OWNER TO "postgres";

CREATE OR REPLACE FUNCTION "public"."handle_new_user"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
BEGIN
  INSERT INTO public.profiles (id, name, email)
  VALUES (
    new.id, 
    COALESCE(new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)),
    new.email
  );
  RETURN new;
END;
$$;
ALTER FUNCTION "public"."handle_new_user" OWNER TO "postgres";

-- テーブル定義

CREATE TABLE IF NOT EXISTS "public"."announcement_reads" (
    "announcement_id" "uuid" NOT NULL,
    "user_id" "uuid" NOT NULL,
    "read_at" timestamp with time zone DEFAULT "now"()
);
ALTER TABLE "public"."announcement_reads" OWNER TO "postgres";

CREATE TABLE IF NOT EXISTS "public"."announcement_templates" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "team_id" "uuid" NOT NULL,
    "title" "text" NOT NULL,
    "content" "text" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"()
);
ALTER TABLE "public"."announcement_templates" OWNER TO "postgres";

CREATE TABLE IF NOT EXISTS "public"."announcements" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "team_id" "uuid" NOT NULL,
    "title" "text" NOT NULL,
    "content" "text" NOT NULL,
    "importance" "text" DEFAULT 'normal'::"text",
    "scheduled_at" timestamp with time zone DEFAULT "now"()
);
ALTER TABLE "public"."announcements" OWNER TO "postgres";

CREATE TABLE IF NOT EXISTS "public"."attendances" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"(),
    "event_id" "uuid" NOT NULL,
    "member_id" "uuid" NOT NULL,
    "status" "public"."attendance_status" DEFAULT 'undecided'::"public"."attendance_status" NOT NULL,
    "note" "text",
    "is_verified" boolean DEFAULT false
);
ALTER TABLE "public"."attendances" OWNER TO "postgres";

CREATE TABLE IF NOT EXISTS "public"."description_templates" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "team_id" "uuid" NOT NULL,
    "title" "text" NOT NULL,
    "content" "text" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"()
);
ALTER TABLE "public"."description_templates" OWNER TO "postgres";

CREATE TABLE IF NOT EXISTS "public"."event_templates" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "team_id" "uuid" NOT NULL,
    "name" "text" NOT NULL,
    "title" "text" NOT NULL,
    "start_time" time without time zone,
    "location" "text",
    "description" "text",
    "end_time" time without time zone,
    "event_type" "text",
    "target_weekday" integer
);
ALTER TABLE "public"."event_templates" OWNER TO "postgres";

CREATE TABLE IF NOT EXISTS "public"."events" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "team_id" "uuid" NOT NULL,
    "title" "text" NOT NULL,
    "start_at" timestamp with time zone NOT NULL,
    "end_at" timestamp with time zone,
    "location" "text",
    "description" "text",
    "target_grad_years" integer[],
    "event_type" "text" DEFAULT '練習'::"text",
    "location_url" "text",
    "scheduled_at" timestamp with time zone DEFAULT "now"()
);
ALTER TABLE "public"."events" OWNER TO "postgres";

CREATE TABLE IF NOT EXISTS "public"."families" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "name" "text",
    "owner_id" "uuid" DEFAULT "auth"."uid"()
);
ALTER TABLE "public"."families" OWNER TO "postgres";

CREATE TABLE IF NOT EXISTS "public"."family_invitations" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "family_id" "uuid" NOT NULL,
    "email" "text",
    "token" "text" NOT NULL,
    "expires_at" timestamp with time zone DEFAULT ("now"() + '24:00:00'::interval) NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "used_at" timestamp with time zone
);
ALTER TABLE "public"."family_invitations" OWNER TO "postgres";

CREATE TABLE IF NOT EXISTS "public"."family_users" (
    "family_id" "uuid" NOT NULL,
    "user_id" "uuid" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"()
);
ALTER TABLE "public"."family_users" OWNER TO "postgres";

CREATE TABLE IF NOT EXISTS "public"."group_members" (
    "group_id" "uuid" NOT NULL,
    "member_id" "uuid" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"()
);
ALTER TABLE "public"."group_members" OWNER TO "postgres";

CREATE TABLE IF NOT EXISTS "public"."groups" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "team_id" "uuid" NOT NULL,
    "name" "text" NOT NULL,
    "parent_group_id" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"()
);
ALTER TABLE "public"."groups" OWNER TO "postgres";

CREATE TABLE IF NOT EXISTS "public"."location_templates" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "team_id" "uuid" NOT NULL,
    "name" "text" NOT NULL,
    "url" "text",
    "created_at" timestamp with time zone DEFAULT "now"()
);
ALTER TABLE "public"."location_templates" OWNER TO "postgres";

CREATE TABLE IF NOT EXISTS "public"."member_invitations" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "token" "text" NOT NULL,
    "team_id" "uuid" NOT NULL,
    "target_member_ids" "uuid"[] NOT NULL,
    "created_by" "uuid",
    "expires_at" timestamp with time zone DEFAULT ("now"() + '7 days'::interval) NOT NULL,
    "used_at" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "role" "text" DEFAULT 'general'::"text"
);
ALTER TABLE "public"."member_invitations" OWNER TO "postgres";

CREATE TABLE IF NOT EXISTS "public"."members" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "team_id" "uuid" NOT NULL,
    "family_id" "uuid",
    "name" "text" NOT NULL,
    "birth_month" integer NOT NULL,
    "graduation_year" integer,
    "claim_code" "text",
    "status" "public"."member_status" DEFAULT 'active'::"public"."member_status" NOT NULL,
    "avatar_url" "text",
    CONSTRAINT "members_birth_month_check" CHECK ((("birth_month" >= 1) AND ("birth_month" <= 12)))
);
ALTER TABLE "public"."members" OWNER TO "postgres";

CREATE TABLE IF NOT EXISTS "public"."profiles" (
    "id" "uuid" NOT NULL,
    "name" "text",
    "role" "text",
    "organization_id" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "is_agreed" boolean DEFAULT false,
    "agreed_at" timestamp with time zone,
    "email" "text",
    "calendar_token" "uuid" DEFAULT "gen_random_uuid"()
);
ALTER TABLE "public"."profiles" OWNER TO "postgres";

CREATE TABLE IF NOT EXISTS "public"."push_subscriptions" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "endpoint" "text" NOT NULL,
    "p256dh" "text" NOT NULL,
    "auth_key" "text" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"()
);
ALTER TABLE "public"."push_subscriptions" OWNER TO "postgres";

CREATE TABLE IF NOT EXISTS "public"."team_admins" (
    "team_id" "uuid" NOT NULL,
    "user_id" "uuid" NOT NULL,
    "role" "public"."admin_role" DEFAULT 'coach'::"public"."admin_role" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"()
);
ALTER TABLE "public"."team_admins" OWNER TO "postgres";

CREATE TABLE IF NOT EXISTS "public"."teams" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "name" "text" NOT NULL,
    "category" "public"."team_category" DEFAULT 'school'::"public"."team_category" NOT NULL,
    "owner_id" "uuid" NOT NULL,
    "event_type_config" "text"[] DEFAULT ARRAY['練習'::"text", '試合'::"text", 'イベント'::"text", 'その他'::"text"],
    "default_event_template_id" "uuid",
    "logo_url" "text",
    "fiscal_year_start_month" integer DEFAULT 4,
    "grade_config" "jsonb",
    "base_graduation_age" integer DEFAULT 12,
    "fiscal_year_start_day" integer DEFAULT 1
);
ALTER TABLE "public"."teams" OWNER TO "postgres";

-- Primary Keys (エラー回避: 既にPKがある場合はスキップ)
DO $$ BEGIN
    ALTER TABLE ONLY "public"."announcement_reads" ADD CONSTRAINT "announcement_reads_pkey" PRIMARY KEY ("announcement_id", "user_id");
EXCEPTION WHEN others THEN null; END $$;

DO $$ BEGIN
    ALTER TABLE ONLY "public"."announcement_templates" ADD CONSTRAINT "announcement_templates_pkey" PRIMARY KEY ("id");
EXCEPTION WHEN others THEN null; END $$;

DO $$ BEGIN
    ALTER TABLE ONLY "public"."announcements" ADD CONSTRAINT "announcements_pkey" PRIMARY KEY ("id");
EXCEPTION WHEN others THEN null; END $$;

DO $$ BEGIN
    ALTER TABLE ONLY "public"."attendances" ADD CONSTRAINT "attendances_pkey" PRIMARY KEY ("id");
EXCEPTION WHEN others THEN null; END $$;

DO $$ BEGIN
    ALTER TABLE ONLY "public"."description_templates" ADD CONSTRAINT "description_templates_pkey" PRIMARY KEY ("id");
EXCEPTION WHEN others THEN null; END $$;

DO $$ BEGIN
    ALTER TABLE ONLY "public"."event_templates" ADD CONSTRAINT "event_templates_pkey" PRIMARY KEY ("id");
EXCEPTION WHEN others THEN null; END $$;

DO $$ BEGIN
    ALTER TABLE ONLY "public"."events" ADD CONSTRAINT "events_pkey" PRIMARY KEY ("id");
EXCEPTION WHEN others THEN null; END $$;

DO $$ BEGIN
    ALTER TABLE ONLY "public"."families" ADD CONSTRAINT "families_pkey" PRIMARY KEY ("id");
EXCEPTION WHEN others THEN null; END $$;

DO $$ BEGIN
    ALTER TABLE ONLY "public"."family_invitations" ADD CONSTRAINT "family_invitations_pkey" PRIMARY KEY ("id");
EXCEPTION WHEN others THEN null; END $$;

DO $$ BEGIN
    ALTER TABLE ONLY "public"."family_users" ADD CONSTRAINT "family_users_pkey" PRIMARY KEY ("family_id", "user_id");
EXCEPTION WHEN others THEN null; END $$;

DO $$ BEGIN
    ALTER TABLE ONLY "public"."group_members" ADD CONSTRAINT "group_members_pkey" PRIMARY KEY ("group_id", "member_id");
EXCEPTION WHEN others THEN null; END $$;

DO $$ BEGIN
    ALTER TABLE ONLY "public"."groups" ADD CONSTRAINT "groups_pkey" PRIMARY KEY ("id");
EXCEPTION WHEN others THEN null; END $$;

DO $$ BEGIN
    ALTER TABLE ONLY "public"."location_templates" ADD CONSTRAINT "location_templates_pkey" PRIMARY KEY ("id");
EXCEPTION WHEN others THEN null; END $$;

DO $$ BEGIN
    ALTER TABLE ONLY "public"."member_invitations" ADD CONSTRAINT "member_invitations_pkey" PRIMARY KEY ("id");
EXCEPTION WHEN others THEN null; END $$;

DO $$ BEGIN
    ALTER TABLE ONLY "public"."members" ADD CONSTRAINT "members_pkey" PRIMARY KEY ("id");
EXCEPTION WHEN others THEN null; END $$;

DO $$ BEGIN
    ALTER TABLE ONLY "public"."profiles" ADD CONSTRAINT "profiles_pkey" PRIMARY KEY ("id");
EXCEPTION WHEN others THEN null; END $$;

DO $$ BEGIN
    ALTER TABLE ONLY "public"."push_subscriptions" ADD CONSTRAINT "push_subscriptions_pkey" PRIMARY KEY ("id");
EXCEPTION WHEN others THEN null; END $$;

DO $$ BEGIN
    ALTER TABLE ONLY "public"."team_admins" ADD CONSTRAINT "team_admins_pkey" PRIMARY KEY ("team_id", "user_id");
EXCEPTION WHEN others THEN null; END $$;

DO $$ BEGIN
    ALTER TABLE ONLY "public"."teams" ADD CONSTRAINT "teams_pkey" PRIMARY KEY ("id");
EXCEPTION WHEN others THEN null; END $$;

-- Unique Constraints (エラー回避)
DO $$ BEGIN
    ALTER TABLE ONLY "public"."attendances" ADD CONSTRAINT "attendances_event_id_member_id_key" UNIQUE ("event_id", "member_id");
EXCEPTION WHEN others THEN null; END $$;

DO $$ BEGIN
    ALTER TABLE ONLY "public"."family_invitations" ADD CONSTRAINT "family_invitations_token_key" UNIQUE ("token");
EXCEPTION WHEN others THEN null; END $$;

DO $$ BEGIN
    ALTER TABLE ONLY "public"."member_invitations" ADD CONSTRAINT "member_invitations_token_key" UNIQUE ("token");
EXCEPTION WHEN others THEN null; END $$;

DO $$ BEGIN
    ALTER TABLE ONLY "public"."members" ADD CONSTRAINT "members_team_id_claim_code_key" UNIQUE ("team_id", "claim_code");
EXCEPTION WHEN others THEN null; END $$;

DO $$ BEGIN
    ALTER TABLE ONLY "public"."push_subscriptions" ADD CONSTRAINT "push_subscriptions_endpoint_key" UNIQUE ("endpoint");
EXCEPTION WHEN others THEN null; END $$;

-- Foreign Keys (エラー回避)
DO $$ BEGIN
    ALTER TABLE ONLY "public"."announcement_reads" ADD CONSTRAINT "announcement_reads_announcement_id_fkey" FOREIGN KEY ("announcement_id") REFERENCES "public"."announcements"("id") ON DELETE CASCADE;
EXCEPTION WHEN others THEN null; END $$;

DO $$ BEGIN
    ALTER TABLE ONLY "public"."announcement_reads" ADD CONSTRAINT "announcement_reads_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;
EXCEPTION WHEN others THEN null; END $$;

DO $$ BEGIN
    ALTER TABLE ONLY "public"."announcement_templates" ADD CONSTRAINT "announcement_templates_team_id_fkey" FOREIGN KEY ("team_id") REFERENCES "public"."teams"("id") ON DELETE CASCADE;
EXCEPTION WHEN others THEN null; END $$;

DO $$ BEGIN
    ALTER TABLE ONLY "public"."announcements" ADD CONSTRAINT "announcements_team_id_fkey" FOREIGN KEY ("team_id") REFERENCES "public"."teams"("id") ON DELETE CASCADE;
EXCEPTION WHEN others THEN null; END $$;

DO $$ BEGIN
    ALTER TABLE ONLY "public"."attendances" ADD CONSTRAINT "attendances_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE CASCADE;
EXCEPTION WHEN others THEN null; END $$;

DO $$ BEGIN
    ALTER TABLE ONLY "public"."attendances" ADD CONSTRAINT "attendances_member_id_fkey" FOREIGN KEY ("member_id") REFERENCES "public"."members"("id") ON DELETE CASCADE;
EXCEPTION WHEN others THEN null; END $$;

DO $$ BEGIN
    ALTER TABLE ONLY "public"."description_templates" ADD CONSTRAINT "description_templates_team_id_fkey" FOREIGN KEY ("team_id") REFERENCES "public"."teams"("id") ON DELETE CASCADE;
EXCEPTION WHEN others THEN null; END $$;

DO $$ BEGIN
    ALTER TABLE ONLY "public"."event_templates" ADD CONSTRAINT "event_templates_team_id_fkey" FOREIGN KEY ("team_id") REFERENCES "public"."teams"("id") ON DELETE CASCADE;
EXCEPTION WHEN others THEN null; END $$;

DO $$ BEGIN
    ALTER TABLE ONLY "public"."events" ADD CONSTRAINT "events_team_id_fkey" FOREIGN KEY ("team_id") REFERENCES "public"."teams"("id") ON DELETE CASCADE;
EXCEPTION WHEN others THEN null; END $$;

DO $$ BEGIN
    ALTER TABLE ONLY "public"."families" ADD CONSTRAINT "families_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "auth"."users"("id") ON DELETE RESTRICT;
EXCEPTION WHEN others THEN null; END $$;

DO $$ BEGIN
    ALTER TABLE ONLY "public"."family_invitations" ADD CONSTRAINT "family_invitations_family_id_fkey" FOREIGN KEY ("family_id") REFERENCES "public"."families"("id") ON DELETE CASCADE;
EXCEPTION WHEN others THEN null; END $$;

DO $$ BEGIN
    ALTER TABLE ONLY "public"."family_users" ADD CONSTRAINT "family_users_family_id_fkey" FOREIGN KEY ("family_id") REFERENCES "public"."families"("id") ON DELETE CASCADE;
EXCEPTION WHEN others THEN null; END $$;

DO $$ BEGIN
    ALTER TABLE ONLY "public"."family_users" ADD CONSTRAINT "family_users_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;
EXCEPTION WHEN others THEN null; END $$;

DO $$ BEGIN
    ALTER TABLE ONLY "public"."group_members" ADD CONSTRAINT "group_members_group_id_fkey" FOREIGN KEY ("group_id") REFERENCES "public"."groups"("id") ON DELETE CASCADE;
EXCEPTION WHEN others THEN null; END $$;

DO $$ BEGIN
    ALTER TABLE ONLY "public"."group_members" ADD CONSTRAINT "group_members_member_id_fkey" FOREIGN KEY ("member_id") REFERENCES "public"."members"("id") ON DELETE CASCADE;
EXCEPTION WHEN others THEN null; END $$;

DO $$ BEGIN
    ALTER TABLE ONLY "public"."groups" ADD CONSTRAINT "groups_parent_group_id_fkey" FOREIGN KEY ("parent_group_id") REFERENCES "public"."groups"("id") ON DELETE SET NULL;
EXCEPTION WHEN others THEN null; END $$;

DO $$ BEGIN
    ALTER TABLE ONLY "public"."groups" ADD CONSTRAINT "groups_team_id_fkey" FOREIGN KEY ("team_id") REFERENCES "public"."teams"("id") ON DELETE CASCADE;
EXCEPTION WHEN others THEN null; END $$;

DO $$ BEGIN
    ALTER TABLE ONLY "public"."location_templates" ADD CONSTRAINT "location_templates_team_id_fkey" FOREIGN KEY ("team_id") REFERENCES "public"."teams"("id") ON DELETE CASCADE;
EXCEPTION WHEN others THEN null; END $$;

DO $$ BEGIN
    ALTER TABLE ONLY "public"."member_invitations" ADD CONSTRAINT "member_invitations_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "auth"."users"("id") ON DELETE CASCADE;
EXCEPTION WHEN others THEN null; END $$;

DO $$ BEGIN
    ALTER TABLE ONLY "public"."member_invitations" ADD CONSTRAINT "member_invitations_team_id_fkey" FOREIGN KEY ("team_id") REFERENCES "public"."teams"("id") ON DELETE CASCADE;
EXCEPTION WHEN others THEN null; END $$;

DO $$ BEGIN
    ALTER TABLE ONLY "public"."members" ADD CONSTRAINT "members_family_id_fkey" FOREIGN KEY ("family_id") REFERENCES "public"."families"("id") ON DELETE SET NULL;
EXCEPTION WHEN others THEN null; END $$;

DO $$ BEGIN
    ALTER TABLE ONLY "public"."members" ADD CONSTRAINT "members_team_id_fkey" FOREIGN KEY ("team_id") REFERENCES "public"."teams"("id") ON DELETE CASCADE;
EXCEPTION WHEN others THEN null; END $$;

DO $$ BEGIN
    ALTER TABLE ONLY "public"."profiles" ADD CONSTRAINT "profiles_id_fkey" FOREIGN KEY ("id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;
EXCEPTION WHEN others THEN null; END $$;

DO $$ BEGIN
    ALTER TABLE ONLY "public"."profiles" ADD CONSTRAINT "profiles_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "public"."teams"("id");
EXCEPTION WHEN others THEN null; END $$;

DO $$ BEGIN
    ALTER TABLE ONLY "public"."push_subscriptions" ADD CONSTRAINT "push_subscriptions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;
EXCEPTION WHEN others THEN null; END $$;

DO $$ BEGIN
    ALTER TABLE ONLY "public"."team_admins" ADD CONSTRAINT "team_admins_team_id_fkey" FOREIGN KEY ("team_id") REFERENCES "public"."teams"("id") ON DELETE CASCADE;
EXCEPTION WHEN others THEN null; END $$;

DO $$ BEGIN
    ALTER TABLE ONLY "public"."team_admins" ADD CONSTRAINT "team_admins_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;
EXCEPTION WHEN others THEN null; END $$;

DO $$ BEGIN
    ALTER TABLE ONLY "public"."teams" ADD CONSTRAINT "teams_default_event_template_id_fkey" FOREIGN KEY ("default_event_template_id") REFERENCES "public"."event_templates"("id") ON DELETE SET NULL;
EXCEPTION WHEN others THEN null; END $$;

DO $$ BEGIN
    ALTER TABLE ONLY "public"."teams" ADD CONSTRAINT "teams_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "auth"."users"("id") ON DELETE RESTRICT;
EXCEPTION WHEN others THEN null; END $$;

-- Triggers
CREATE OR REPLACE TRIGGER "on_team_created" AFTER INSERT ON "public"."teams" FOR EACH ROW EXECUTE FUNCTION "public"."handle_new_team"();

-- RLS Policies (既存ポリシー削除 -> 再作成)
DO $$ BEGIN
  -- 古い可能性のあるポリシーも含めて削除
  DROP POLICY IF EXISTS "view_events_securely" ON "public"."events";
  DROP POLICY IF EXISTS "manage_events" ON "public"."events";
  DROP POLICY IF EXISTS "view_announcements_securely" ON "public"."announcements";
  DROP POLICY IF EXISTS "manage_announcements" ON "public"."announcements";
  DROP POLICY IF EXISTS "view_members" ON "public"."members";
  DROP POLICY IF EXISTS "manage_members" ON "public"."members";
  DROP POLICY IF EXISTS "view_teams" ON "public"."teams";
  DROP POLICY IF EXISTS "create_teams" ON "public"."teams";
  DROP POLICY IF EXISTS "update_teams" ON "public"."teams";
  DROP POLICY IF EXISTS "view_attendances" ON "public"."attendances";
  DROP POLICY IF EXISTS "update_attendances" ON "public"."attendances";
  DROP POLICY IF EXISTS "insert_attendances" ON "public"."attendances";
  DROP POLICY IF EXISTS "manage_templates" ON "public"."event_templates";
  DROP POLICY IF EXISTS "manage_loc_templates" ON "public"."location_templates";
  DROP POLICY IF EXISTS "manage_desc_templates" ON "public"."description_templates";
  DROP POLICY IF EXISTS "manage_anno_templates" ON "public"."announcement_templates";
  DROP POLICY IF EXISTS "manage_groups" ON "public"."groups";
  DROP POLICY IF EXISTS "manage_group_members" ON "public"."group_members";
  DROP POLICY IF EXISTS "manage_families" ON "public"."families";
  DROP POLICY IF EXISTS "view_families" ON "public"."families";
  DROP POLICY IF EXISTS "insert_families" ON "public"."families";
  DROP POLICY IF EXISTS "manage_family_users" ON "public"."family_users";
  DROP POLICY IF EXISTS "view_family_users" ON "public"."family_users";
  DROP POLICY IF EXISTS "manage_invitations" ON "public"."family_invitations";
  DROP POLICY IF EXISTS "manage_member_invitations" ON "public"."member_invitations";
  DROP POLICY IF EXISTS "manage_profiles" ON "public"."profiles";
  DROP POLICY IF EXISTS "view_profiles" ON "public"."profiles";
  DROP POLICY IF EXISTS "manage_push" ON "public"."push_subscriptions";
  DROP POLICY IF EXISTS "manage_reads" ON "public"."announcement_reads";
  DROP POLICY IF EXISTS "view_admins" ON "public"."team_admins";
  DROP POLICY IF EXISTS "manage_admins" ON "public"."team_admins";
  
  -- Supabaseのデフォルトポリシー名なども念のため削除
  DROP POLICY IF EXISTS "Enable read access for all users" ON "public"."profiles";
  DROP POLICY IF EXISTS "Enable insert for users based on user_id" ON "public"."profiles";
  DROP POLICY IF EXISTS "Enable update for users based on user_id" ON "public"."profiles";
END $$;

ALTER TABLE "public"."announcement_reads" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."announcement_templates" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."announcements" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."attendances" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."description_templates" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."event_templates" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."events" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."families" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."family_invitations" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."family_users" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."group_members" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."groups" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."location_templates" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."member_invitations" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."members" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."profiles" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."push_subscriptions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."team_admins" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."teams" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "view_events_securely" ON "public"."events" FOR SELECT USING (
  ("public"."is_team_admin"("team_id"))
  OR
  (
    ("team_id" IN (SELECT "members"."team_id" FROM "public"."members" WHERE "members"."family_id" IN (SELECT "public"."get_my_family_ids"())))
    AND
    (("scheduled_at" IS NULL) OR ("scheduled_at" <= now()))
  )
);

CREATE POLICY "manage_events" ON "public"."events" USING (
  ("public"."get_user_role_in_team"("team_id") = ANY (ARRAY['owner'::"text", 'admin'::"text", 'manager'::"text"]))
);

CREATE POLICY "view_announcements_securely" ON "public"."announcements" FOR SELECT USING (
  ("public"."is_team_admin"("team_id"))
  OR
  (
    ("team_id" IN (SELECT "members"."team_id" FROM "public"."members" WHERE "members"."family_id" IN (SELECT "public"."get_my_family_ids"())))
    AND
    (("scheduled_at" IS NULL) OR ("scheduled_at" <= now()))
  )
);

CREATE POLICY "manage_announcements" ON "public"."announcements" USING (
  ("public"."get_user_role_in_team"("team_id") = ANY (ARRAY['owner'::"text", 'admin'::"text", 'manager'::"text"]))
);

CREATE POLICY "view_members" ON "public"."members" FOR SELECT USING (("public"."is_team_admin"("team_id") OR ("family_id" IN ( SELECT "public"."get_my_family_ids"() AS "get_my_family_ids"))));
CREATE POLICY "manage_members" ON "public"."members" USING (("public"."get_user_role_in_team"("team_id") = ANY (ARRAY['owner'::"text", 'admin'::"text"])));

CREATE POLICY "view_teams" ON "public"."teams" FOR SELECT USING (("id" IN ( SELECT "public"."get_my_team_ids"() AS "get_my_team_ids")));
CREATE POLICY "create_teams" ON "public"."teams" FOR INSERT WITH CHECK (("auth"."role"() = 'authenticated'::"text"));
CREATE POLICY "update_teams" ON "public"."teams" FOR UPDATE USING (("owner_id" = "auth"."uid"() OR "public"."is_team_admin"("id")));

CREATE POLICY "view_attendances" ON "public"."attendances" FOR SELECT USING (("member_id" IN ( SELECT "members"."id" FROM "public"."members")));
CREATE POLICY "update_attendances" ON "public"."attendances" FOR UPDATE USING (
  (
    (SELECT "public"."get_user_role_in_team"("e"."team_id") FROM "public"."events" "e" WHERE "e"."id" = "attendances"."event_id") 
    = ANY (ARRAY['owner'::"text", 'admin'::"text", 'manager'::"text", 'coach'::"text"])
  )
  OR
  (
    EXISTS (SELECT 1 FROM "public"."members" "m" JOIN "public"."family_users" "fu" ON "m"."family_id" = "fu"."family_id" WHERE "m"."id" = "attendances"."member_id" AND "fu"."user_id" = "auth"."uid"())
  )
);
CREATE POLICY "insert_attendances" ON "public"."attendances" FOR INSERT WITH CHECK (true);

CREATE POLICY "manage_templates" ON "public"."event_templates" USING ("public"."is_team_admin"("team_id"));
CREATE POLICY "manage_loc_templates" ON "public"."location_templates" USING ("public"."is_team_admin"("team_id"));
CREATE POLICY "manage_desc_templates" ON "public"."description_templates" USING ("public"."is_team_admin"("team_id"));
CREATE POLICY "manage_anno_templates" ON "public"."announcement_templates" USING ("public"."is_team_admin"("team_id"));

CREATE POLICY "manage_groups" ON "public"."groups" USING ("public"."is_team_admin"("team_id"));
CREATE POLICY "manage_group_members" ON "public"."group_members" USING ((EXISTS ( SELECT 1 FROM "public"."groups" WHERE (("groups"."id" = "group_members"."group_id") AND "public"."is_team_admin"("groups"."team_id")))));

CREATE POLICY "manage_families" ON "public"."families" USING (("owner_id" = "auth"."uid"()));
CREATE POLICY "view_families" ON "public"."families" FOR SELECT USING ((("id" IN ( SELECT "family_users"."family_id" FROM "public"."family_users" WHERE ("family_users"."user_id" = "auth"."uid"()))) OR ("owner_id" = "auth"."uid"())));
CREATE POLICY "insert_families" ON "public"."families" FOR INSERT WITH CHECK (("auth"."role"() = 'authenticated'::"text"));

CREATE POLICY "manage_family_users" ON "public"."family_users" USING (("user_id" = "auth"."uid"()));
CREATE POLICY "view_family_users" ON "public"."family_users" FOR SELECT USING (("user_id" = "auth"."uid"()));

CREATE POLICY "manage_invitations" ON "public"."family_invitations" USING (("family_id" IN ( SELECT "public"."get_my_family_ids"() AS "get_my_family_ids")));
CREATE POLICY "manage_member_invitations" ON "public"."member_invitations" USING ("public"."is_team_admin"("team_id"));

CREATE POLICY "manage_profiles" ON "public"."profiles" USING (("auth"."uid"() = "id"));
CREATE POLICY "view_profiles" ON "public"."profiles" FOR SELECT USING (true);

CREATE POLICY "manage_push" ON "public"."push_subscriptions" USING (("auth"."uid"() = "user_id"));
CREATE POLICY "manage_reads" ON "public"."announcement_reads" USING (("user_id" = "auth"."uid"()));

CREATE POLICY "view_admins" ON "public"."team_admins" FOR SELECT USING (true);
CREATE POLICY "manage_admins" ON "public"."team_admins" USING (("public"."get_user_role_in_team"("team_id") = ANY (ARRAY['owner'::"text", 'admin'::"text"])));

-- 権限付与
GRANT USAGE ON SCHEMA "public" TO "anon", "authenticated", "service_role";
GRANT ALL ON ALL TABLES IN SCHEMA "public" TO "anon", "authenticated", "service_role";
GRANT ALL ON ALL FUNCTIONS IN SCHEMA "public" TO "anon", "authenticated", "service_role";
GRANT ALL ON ALL SEQUENCES IN SCHEMA "public" TO "anon", "authenticated", "service_role";

-- Realtime有効化
ALTER PUBLICATION "supabase_realtime" OWNER TO "postgres";