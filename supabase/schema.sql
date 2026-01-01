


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




ALTER SCHEMA "public" OWNER TO "postgres";


CREATE EXTENSION IF NOT EXISTS "pg_graphql" WITH SCHEMA "graphql";






CREATE EXTENSION IF NOT EXISTS "pg_stat_statements" WITH SCHEMA "extensions";






CREATE EXTENSION IF NOT EXISTS "pgcrypto" WITH SCHEMA "extensions";






CREATE EXTENSION IF NOT EXISTS "supabase_vault" WITH SCHEMA "vault";






CREATE EXTENSION IF NOT EXISTS "uuid-ossp" WITH SCHEMA "extensions";






CREATE TYPE "public"."admin_role" AS ENUM (
    'owner',
    'coach',
    'manager',
    'admin'
);


ALTER TYPE "public"."admin_role" OWNER TO "postgres";


CREATE TYPE "public"."attendance_status" AS ENUM (
    'present',
    'absent',
    'late',
    'early_leave',
    'undecided'
);


ALTER TYPE "public"."attendance_status" OWNER TO "postgres";


CREATE TYPE "public"."member_status" AS ENUM (
    'active',
    'archived'
);


ALTER TYPE "public"."member_status" OWNER TO "postgres";


CREATE TYPE "public"."team_category" AS ENUM (
    'school',
    'general'
);


ALTER TYPE "public"."team_category" OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."claim_member"("p_claim_code" "text", "p_birth_month" integer) RETURNS boolean
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
declare
  v_member_id uuid;
  v_family_id uuid;
  v_user_id uuid;
begin
  -- 螳溯｡後Θ繝ｼ繧ｶ繝ｼ縺ｮID蜿門ｾ・
  v_user_id := auth.uid();

  -- 螳溯｡後Θ繝ｼ繧ｶ繝ｼ縺梧園螻槭☆繧句ｮｶ譌終D繧貞叙蠕・
  select family_id into v_family_id
  from public.family_users
  where user_id = v_user_id
  limit 1;

  if v_family_id is null then
    raise exception '螳ｶ譌上げ繝ｫ繝ｼ繝励′隕九▽縺九ｊ縺ｾ縺帙ｓ';
  end if;

  -- 繧ｳ繝ｼ繝峨→隱慕函譛医′荳閾ｴ縺励√∪縺騾｣謳ｺ縺輔ｌ縺ｦ縺・↑縺・Γ繝ｳ繝舌・繧呈爾縺・
  select id into v_member_id
  from public.members
  where upper(claim_code) = upper(p_claim_code)
    and birth_month = p_birth_month
    and family_id is null -- 譌｢縺ｫ騾｣謳ｺ貂医∩縺ｮ蝣ｴ蜷医・蟇ｾ雎｡螟・
  limit 1;

  if v_member_id is null then
    raise exception '繧ｳ繝ｼ繝峨∪縺溘・隱慕函譛医′髢馴＆縺｣縺ｦ縺・ｋ縺九∵里縺ｫ騾｣謳ｺ貂医∩縺ｧ縺・;
  end if;

  -- 繝｡繝ｳ繝舌・縺ｫ螳ｶ譌終D繧偵そ繝・ヨ・磯｣謳ｺ螳溯｡鯉ｼ・
  update public.members
  set family_id = v_family_id,
      claim_code = null -- 繧ｳ繝ｼ繝峨・菴ｿ縺・昏縺ｦ縺ｫ縺吶ｋ・医そ繧ｭ繝･繝ｪ繝・ぅ蜷台ｸ奇ｼ・
  where id = v_member_id;

  return true;
end;
$$;


ALTER FUNCTION "public"."claim_member"("p_claim_code" "text", "p_birth_month" integer) OWNER TO "postgres";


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
    -- 邂｡逅・・→縺励※謇螻・    SELECT team_id FROM team_admins WHERE user_id = auth.uid()
    UNION
    -- 繧ｪ繝ｼ繝翫・縺ｨ縺励※謇螻・    SELECT id FROM teams WHERE owner_id = auth.uid()
    UNION
    -- 螳ｶ譌・繝｡繝ｳ繝舌・)縺ｨ縺励※謇螻・    SELECT m.team_id 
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
  -- 1. 繧ｪ繝ｼ繝翫・蛻､螳・
  IF EXISTS (SELECT 1 FROM teams WHERE id = _team_id AND owner_id = _user_id) THEN
    RETURN 'owner';
  END IF;

  -- 2. 繧ｹ繧ｿ繝・ヵ讓ｩ髯仙愛螳・(team_admins)
  SELECT role::text INTO _role FROM team_admins WHERE team_id = _team_id AND user_id = _user_id;
  IF _role IS NOT NULL THEN
    RETURN _role;
  END IF;

  -- 3. 菫晁ｭｷ閠・愛螳・(family_users -> members)
  IF EXISTS (
    SELECT 1 
    FROM members m
    JOIN family_users fu ON m.family_id = fu.family_id
    WHERE m.team_id = _team_id AND fu.user_id = _user_id
  ) THEN
    RETURN 'general';
  END IF;

  RETURN 'none';
END;
$$;


ALTER FUNCTION "public"."get_user_role_in_team"("_team_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."handle_new_team"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
BEGIN
  -- 菴懈・閠・ｒ繧ｪ繝ｼ繝翫・讓ｩ髯舌〒霑ｽ蜉 (RLS繧偵ヰ繧､繝代せ縺励※螳溯｡後＆繧後ｋ)
  INSERT INTO public.team_admins (team_id, user_id, role)
  VALUES (NEW.id, NEW.owner_id, 'owner');
  RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."handle_new_team"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."handle_new_user"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
BEGIN
  INSERT INTO public.profiles (id, name, email)
  VALUES (
    new.id, 
    COALESCE(new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)), -- 蜷榊燕縺後↑縺代ｌ縺ｰ繝｡繧｢繝峨・@蜑阪ｒ菴ｿ逕ｨ
    new.email
  );
  RETURN new;
END;
$$;


ALTER FUNCTION "public"."handle_new_user"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."is_team_admin"("p_team_id" "uuid") RETURNS boolean
    LANGUAGE "sql" SECURITY DEFINER
    AS $$
  SELECT EXISTS (
    SELECT 1 FROM team_admins
    WHERE team_id = p_team_id AND user_id = auth.uid()
  );
$$;


ALTER FUNCTION "public"."is_team_admin"("p_team_id" "uuid") OWNER TO "postgres";

SET default_tablespace = '';

SET default_table_access_method = "heap";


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
    "event_type" "text" DEFAULT '邱ｴ鄙・::"text",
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
    "claim_code" "text" NOT NULL,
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
    "event_type_config" "text"[] DEFAULT ARRAY['邱ｴ鄙・::"text", '隧ｦ蜷・::"text", '繧､繝吶Φ繝・::"text", '縺昴・莉・::"text"],
    "default_event_template_id" "uuid",
    "logo_url" "text",
    "fiscal_year_start_month" integer DEFAULT 4,
    "grade_config" "jsonb",
    "base_graduation_age" integer DEFAULT 12,
    "fiscal_year_start_day" integer DEFAULT 1
);


ALTER TABLE "public"."teams" OWNER TO "postgres";


ALTER TABLE ONLY "public"."announcement_reads"
    ADD CONSTRAINT "announcement_reads_pkey" PRIMARY KEY ("announcement_id", "user_id");



ALTER TABLE ONLY "public"."announcement_templates"
    ADD CONSTRAINT "announcement_templates_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."announcements"
    ADD CONSTRAINT "announcements_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."attendances"
    ADD CONSTRAINT "attendances_event_id_member_id_key" UNIQUE ("event_id", "member_id");



ALTER TABLE ONLY "public"."attendances"
    ADD CONSTRAINT "attendances_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."description_templates"
    ADD CONSTRAINT "description_templates_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."event_templates"
    ADD CONSTRAINT "event_templates_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."events"
    ADD CONSTRAINT "events_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."families"
    ADD CONSTRAINT "families_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."family_invitations"
    ADD CONSTRAINT "family_invitations_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."family_invitations"
    ADD CONSTRAINT "family_invitations_token_key" UNIQUE ("token");



ALTER TABLE ONLY "public"."family_users"
    ADD CONSTRAINT "family_users_pkey" PRIMARY KEY ("family_id", "user_id");



ALTER TABLE ONLY "public"."group_members"
    ADD CONSTRAINT "group_members_pkey" PRIMARY KEY ("group_id", "member_id");



ALTER TABLE ONLY "public"."groups"
    ADD CONSTRAINT "groups_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."location_templates"
    ADD CONSTRAINT "location_templates_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."member_invitations"
    ADD CONSTRAINT "member_invitations_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."member_invitations"
    ADD CONSTRAINT "member_invitations_token_key" UNIQUE ("token");



ALTER TABLE ONLY "public"."members"
    ADD CONSTRAINT "members_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."members"
    ADD CONSTRAINT "members_team_id_claim_code_key" UNIQUE ("team_id", "claim_code");



ALTER TABLE ONLY "public"."profiles"
    ADD CONSTRAINT "profiles_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."push_subscriptions"
    ADD CONSTRAINT "push_subscriptions_endpoint_key" UNIQUE ("endpoint");



ALTER TABLE ONLY "public"."push_subscriptions"
    ADD CONSTRAINT "push_subscriptions_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."team_admins"
    ADD CONSTRAINT "team_admins_pkey" PRIMARY KEY ("team_id", "user_id");



ALTER TABLE ONLY "public"."teams"
    ADD CONSTRAINT "teams_pkey" PRIMARY KEY ("id");



CREATE INDEX "idx_attendances_event_member" ON "public"."attendances" USING "btree" ("event_id", "member_id");



CREATE INDEX "idx_events_team_id_start_at" ON "public"."events" USING "btree" ("team_id", "start_at");



CREATE INDEX "idx_family_invitations_token" ON "public"."family_invitations" USING "btree" ("token");



CREATE INDEX "idx_group_members_member_id" ON "public"."group_members" USING "btree" ("member_id");



CREATE INDEX "idx_groups_parent_id" ON "public"."groups" USING "btree" ("parent_group_id");



CREATE INDEX "idx_groups_team_id" ON "public"."groups" USING "btree" ("team_id");



CREATE INDEX "idx_members_claim_code" ON "public"."members" USING "btree" ("claim_code");



CREATE INDEX "idx_members_family_id" ON "public"."members" USING "btree" ("family_id");



CREATE INDEX "idx_profiles_calendar_token" ON "public"."profiles" USING "btree" ("calendar_token");



CREATE OR REPLACE TRIGGER "on_team_created" AFTER INSERT ON "public"."teams" FOR EACH ROW EXECUTE FUNCTION "public"."handle_new_team"();



ALTER TABLE ONLY "public"."announcement_reads"
    ADD CONSTRAINT "announcement_reads_announcement_id_fkey" FOREIGN KEY ("announcement_id") REFERENCES "public"."announcements"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."announcement_reads"
    ADD CONSTRAINT "announcement_reads_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."announcement_templates"
    ADD CONSTRAINT "announcement_templates_team_id_fkey" FOREIGN KEY ("team_id") REFERENCES "public"."teams"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."announcements"
    ADD CONSTRAINT "announcements_team_id_fkey" FOREIGN KEY ("team_id") REFERENCES "public"."teams"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."attendances"
    ADD CONSTRAINT "attendances_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."attendances"
    ADD CONSTRAINT "attendances_member_id_fkey" FOREIGN KEY ("member_id") REFERENCES "public"."members"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."description_templates"
    ADD CONSTRAINT "description_templates_team_id_fkey" FOREIGN KEY ("team_id") REFERENCES "public"."teams"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."event_templates"
    ADD CONSTRAINT "event_templates_team_id_fkey" FOREIGN KEY ("team_id") REFERENCES "public"."teams"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."events"
    ADD CONSTRAINT "events_team_id_fkey" FOREIGN KEY ("team_id") REFERENCES "public"."teams"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."families"
    ADD CONSTRAINT "families_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "auth"."users"("id") ON DELETE RESTRICT;



ALTER TABLE ONLY "public"."family_invitations"
    ADD CONSTRAINT "family_invitations_family_id_fkey" FOREIGN KEY ("family_id") REFERENCES "public"."families"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."family_users"
    ADD CONSTRAINT "family_users_family_id_fkey" FOREIGN KEY ("family_id") REFERENCES "public"."families"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."family_users"
    ADD CONSTRAINT "family_users_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."group_members"
    ADD CONSTRAINT "group_members_group_id_fkey" FOREIGN KEY ("group_id") REFERENCES "public"."groups"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."group_members"
    ADD CONSTRAINT "group_members_member_id_fkey" FOREIGN KEY ("member_id") REFERENCES "public"."members"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."groups"
    ADD CONSTRAINT "groups_parent_group_id_fkey" FOREIGN KEY ("parent_group_id") REFERENCES "public"."groups"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."groups"
    ADD CONSTRAINT "groups_team_id_fkey" FOREIGN KEY ("team_id") REFERENCES "public"."teams"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."location_templates"
    ADD CONSTRAINT "location_templates_team_id_fkey" FOREIGN KEY ("team_id") REFERENCES "public"."teams"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."member_invitations"
    ADD CONSTRAINT "member_invitations_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."member_invitations"
    ADD CONSTRAINT "member_invitations_team_id_fkey" FOREIGN KEY ("team_id") REFERENCES "public"."teams"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."members"
    ADD CONSTRAINT "members_family_id_fkey" FOREIGN KEY ("family_id") REFERENCES "public"."families"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."members"
    ADD CONSTRAINT "members_team_id_fkey" FOREIGN KEY ("team_id") REFERENCES "public"."teams"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."profiles"
    ADD CONSTRAINT "profiles_id_fkey" FOREIGN KEY ("id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."profiles"
    ADD CONSTRAINT "profiles_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "public"."teams"("id");



ALTER TABLE ONLY "public"."push_subscriptions"
    ADD CONSTRAINT "push_subscriptions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."team_admins"
    ADD CONSTRAINT "team_admins_team_id_fkey" FOREIGN KEY ("team_id") REFERENCES "public"."teams"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."team_admins"
    ADD CONSTRAINT "team_admins_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."teams"
    ADD CONSTRAINT "teams_default_event_template_id_fkey" FOREIGN KEY ("default_event_template_id") REFERENCES "public"."event_templates"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."teams"
    ADD CONSTRAINT "teams_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "auth"."users"("id") ON DELETE RESTRICT;



CREATE POLICY "Admins and parents can view events" ON "public"."events" FOR SELECT USING (("public"."is_team_admin"("team_id") OR ("team_id" IN ( SELECT "members"."team_id"
   FROM "public"."members"
  WHERE ("members"."family_id" IN ( SELECT "public"."get_my_family_ids"() AS "get_my_family_ids"))))));



CREATE POLICY "Admins and parents can view members" ON "public"."members" FOR SELECT USING (("public"."is_team_admin"("team_id") OR ("family_id" IN ( SELECT "public"."get_my_family_ids"() AS "get_my_family_ids"))));



CREATE POLICY "Admins and parents can view teams" ON "public"."teams" FOR SELECT USING ((("owner_id" = "auth"."uid"()) OR "public"."is_team_admin"("id") OR ("id" IN ( SELECT "members"."team_id"
   FROM "public"."members"
  WHERE ("members"."family_id" IN ( SELECT "public"."get_my_family_ids"() AS "get_my_family_ids"))))));



CREATE POLICY "Admins can add other admins" ON "public"."team_admins" USING ("public"."is_team_admin"("team_id"));



CREATE POLICY "Admins can update teams" ON "public"."teams" FOR UPDATE USING ((("owner_id" = "auth"."uid"()) OR (EXISTS ( SELECT 1
   FROM "public"."team_admins"
  WHERE (("team_admins"."team_id" = "teams"."id") AND ("team_admins"."user_id" = "auth"."uid"()))))));



CREATE POLICY "Admins can view all events" ON "public"."events" FOR SELECT USING (((EXISTS ( SELECT 1
   FROM "public"."team_admins"
  WHERE (("team_admins"."team_id" = "events"."team_id") AND ("team_admins"."user_id" = "auth"."uid"())))) OR (EXISTS ( SELECT 1
   FROM "public"."teams"
  WHERE (("teams"."id" = "events"."team_id") AND ("teams"."owner_id" = "auth"."uid"()))))));



CREATE POLICY "Admins can view their teams" ON "public"."teams" FOR SELECT USING ((("owner_id" = "auth"."uid"()) OR (EXISTS ( SELECT 1
   FROM "public"."team_admins"
  WHERE (("team_admins"."team_id" = "teams"."id") AND ("team_admins"."user_id" = "auth"."uid"()))))));



CREATE POLICY "Admins manage descriptions" ON "public"."description_templates" USING ("public"."is_team_admin"("team_id"));



CREATE POLICY "Admins manage group_members" ON "public"."group_members" USING ((EXISTS ( SELECT 1
   FROM "public"."groups"
  WHERE (("groups"."id" = "group_members"."group_id") AND "public"."is_team_admin"("groups"."team_id")))));



CREATE POLICY "Admins manage groups" ON "public"."groups" USING ("public"."is_team_admin"("team_id"));



CREATE POLICY "Admins manage locations" ON "public"."location_templates" USING ("public"."is_team_admin"("team_id"));



CREATE POLICY "Admins manage member invitations" ON "public"."member_invitations" USING ("public"."is_team_admin"("team_id"));



CREATE POLICY "Admins manage templates" ON "public"."event_templates" USING ("public"."is_team_admin"("team_id"));



CREATE POLICY "Authenticated users can create families" ON "public"."families" FOR INSERT WITH CHECK (("auth"."role"() = 'authenticated'::"text"));



CREATE POLICY "Authenticated users can create teams" ON "public"."teams" FOR INSERT WITH CHECK (("auth"."role"() = 'authenticated'::"text"));



CREATE POLICY "Create teams" ON "public"."teams" FOR INSERT WITH CHECK (("auth"."role"() = 'authenticated'::"text"));



CREATE POLICY "Ensure users can view own admin role" ON "public"."team_admins" FOR SELECT USING (("auth"."uid"() = "user_id"));



CREATE POLICY "Family members can manage invitations" ON "public"."family_invitations" USING (("family_id" IN ( SELECT "public"."get_my_family_ids"() AS "get_my_family_ids")));



CREATE POLICY "Manage announcements" ON "public"."announcements" USING ("public"."is_team_admin"("team_id"));



CREATE POLICY "Manage attendances" ON "public"."attendances" USING (("public"."is_team_admin"(( SELECT "members"."team_id"
   FROM "public"."members"
  WHERE ("members"."id" = "attendances"."member_id"))) OR ("member_id" IN ( SELECT "members"."id"
   FROM "public"."members"
  WHERE ("members"."family_id" IN ( SELECT "public"."get_my_family_ids"() AS "get_my_family_ids"))))));



CREATE POLICY "Manage my read status" ON "public"."announcement_reads" USING (("user_id" = "auth"."uid"()));



CREATE POLICY "Manage own teams" ON "public"."teams" USING (("owner_id" = "auth"."uid"()));



CREATE POLICY "Manage team events" ON "public"."events" USING (((EXISTS ( SELECT 1
   FROM "public"."team_admins"
  WHERE (("team_admins"."team_id" = "events"."team_id") AND ("team_admins"."user_id" = "auth"."uid"())))) OR (EXISTS ( SELECT 1
   FROM "public"."teams"
  WHERE (("teams"."id" = "events"."team_id") AND ("teams"."owner_id" = "auth"."uid"()))))));



CREATE POLICY "Only admins can manage events" ON "public"."events" USING ("public"."is_team_admin"("team_id"));



CREATE POLICY "Only admins can manage members" ON "public"."members" USING ("public"."is_team_admin"("team_id"));



CREATE POLICY "Public events are visible to everyone" ON "public"."events" FOR SELECT USING ((("scheduled_at" IS NULL) OR ("scheduled_at" <= "now"())));



CREATE POLICY "Public profiles are viewable by everyone." ON "public"."profiles" FOR SELECT USING (true);



CREATE POLICY "Users can insert their own profile." ON "public"."profiles" FOR INSERT WITH CHECK (("auth"."uid"() = "id"));



CREATE POLICY "Users can join families" ON "public"."family_users" FOR INSERT WITH CHECK (("user_id" = "auth"."uid"()));



CREATE POLICY "Users can manage their own subscriptions" ON "public"."push_subscriptions" USING (("auth"."uid"() = "user_id"));



CREATE POLICY "Users can update own profile." ON "public"."profiles" FOR UPDATE USING (("auth"."uid"() = "id"));



CREATE POLICY "Users can view announcements" ON "public"."announcements" FOR SELECT USING ((("scheduled_at" IS NULL) OR ("scheduled_at" <= "now"()) OR (EXISTS ( SELECT 1
   FROM "public"."team_admins"
  WHERE (("team_admins"."team_id" = "announcements"."team_id") AND ("team_admins"."user_id" = "auth"."uid"()) AND ("team_admins"."role" = ANY (ARRAY['owner'::"public"."admin_role", 'admin'::"public"."admin_role", 'manager'::"public"."admin_role"])))))));



CREATE POLICY "Users can view events" ON "public"."events" FOR SELECT USING ((("scheduled_at" IS NULL) OR ("scheduled_at" <= "now"()) OR (EXISTS ( SELECT 1
   FROM "public"."team_admins"
  WHERE (("team_admins"."team_id" = "events"."team_id") AND ("team_admins"."user_id" = "auth"."uid"()) AND ("team_admins"."role" = ANY (ARRAY['owner'::"public"."admin_role", 'admin'::"public"."admin_role", 'manager'::"public"."admin_role"])))))));



CREATE POLICY "Users can view family members" ON "public"."family_users" FOR SELECT USING (("user_id" = "auth"."uid"()));



CREATE POLICY "Users can view their families" ON "public"."families" FOR SELECT USING ((("id" IN ( SELECT "family_users"."family_id"
   FROM "public"."family_users"
  WHERE ("family_users"."user_id" = "auth"."uid"()))) OR ("owner_id" = "auth"."uid"())));



CREATE POLICY "Users can view their own admin roles" ON "public"."team_admins" FOR SELECT USING (("user_id" = "auth"."uid"()));



CREATE POLICY "View announcements" ON "public"."announcements" FOR SELECT USING (("public"."is_team_admin"("team_id") OR ("team_id" IN ( SELECT "members"."team_id"
   FROM "public"."members"
  WHERE ("members"."family_id" IN ( SELECT "public"."get_my_family_ids"() AS "get_my_family_ids"))))));



CREATE POLICY "View attendances" ON "public"."attendances" FOR SELECT USING (("member_id" IN ( SELECT "members"."id"
   FROM "public"."members")));



CREATE POLICY "View own teams" ON "public"."teams" FOR SELECT USING (("id" IN ( SELECT "public"."get_my_team_ids"() AS "get_my_team_ids")));



CREATE POLICY "View team events" ON "public"."events" FOR SELECT USING (("team_id" IN ( SELECT "public"."get_my_team_ids"() AS "get_my_team_ids")));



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


CREATE POLICY "manage_admins" ON "public"."team_admins" USING (("public"."get_user_role_in_team"("team_id") = ANY (ARRAY['owner'::"text", 'admin'::"text"])));



CREATE POLICY "manage_announcements" ON "public"."announcements" USING (("public"."get_user_role_in_team"("team_id") = ANY (ARRAY['owner'::"text", 'admin'::"text", 'manager'::"text"])));



CREATE POLICY "manage_events" ON "public"."events" USING (("public"."get_user_role_in_team"("team_id") = ANY (ARRAY['owner'::"text", 'admin'::"text", 'manager'::"text"])));



CREATE POLICY "manage_members" ON "public"."members" USING (("public"."get_user_role_in_team"("team_id") = ANY (ARRAY['owner'::"text", 'admin'::"text"])));



ALTER TABLE "public"."member_invitations" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."members" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."profiles" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."push_subscriptions" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."team_admins" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."teams" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "update_attendances" ON "public"."attendances" FOR UPDATE USING (((( SELECT "public"."get_user_role_in_team"("e"."team_id") AS "get_user_role_in_team"
   FROM "public"."events" "e"
  WHERE ("e"."id" = "attendances"."event_id")) = ANY (ARRAY['owner'::"text", 'admin'::"text", 'manager'::"text", 'coach'::"text"])) OR (EXISTS ( SELECT 1
   FROM ("public"."members" "m"
     JOIN "public"."family_users" "fu" ON (("m"."family_id" = "fu"."family_id")))
  WHERE (("m"."id" = "attendances"."member_id") AND ("fu"."user_id" = "auth"."uid"()))))));



CREATE POLICY "view_admins" ON "public"."team_admins" FOR SELECT USING (("public"."get_user_role_in_team"("team_id") = ANY (ARRAY['owner'::"text", 'admin'::"text", 'manager'::"text", 'coach'::"text", 'general'::"text"])));



CREATE POLICY "view_announcements" ON "public"."announcements" FOR SELECT USING (("public"."get_user_role_in_team"("team_id") = ANY (ARRAY['owner'::"text", 'admin'::"text", 'manager'::"text", 'coach'::"text", 'general'::"text"])));



CREATE POLICY "view_attendances" ON "public"."attendances" FOR SELECT USING ((EXISTS ( SELECT 1
   FROM "public"."events" "e"
  WHERE (("e"."id" = "attendances"."event_id") AND ("public"."get_user_role_in_team"("e"."team_id") = ANY (ARRAY['owner'::"text", 'admin'::"text", 'manager'::"text", 'coach'::"text", 'general'::"text"]))))));



CREATE POLICY "view_events" ON "public"."events" FOR SELECT USING (("public"."get_user_role_in_team"("team_id") = ANY (ARRAY['owner'::"text", 'admin'::"text", 'manager'::"text", 'coach'::"text", 'general'::"text"])));



CREATE POLICY "view_members" ON "public"."members" FOR SELECT USING (("public"."get_user_role_in_team"("team_id") = ANY (ARRAY['owner'::"text", 'admin'::"text", 'manager'::"text", 'coach'::"text", 'general'::"text"])));





ALTER PUBLICATION "supabase_realtime" OWNER TO "postgres";






REVOKE USAGE ON SCHEMA "public" FROM PUBLIC;
GRANT ALL ON SCHEMA "public" TO PUBLIC;
GRANT USAGE ON SCHEMA "public" TO "anon";
GRANT USAGE ON SCHEMA "public" TO "authenticated";
GRANT USAGE ON SCHEMA "public" TO "service_role";

























































































































































GRANT ALL ON FUNCTION "public"."claim_member"("p_claim_code" "text", "p_birth_month" integer) TO "anon";
GRANT ALL ON FUNCTION "public"."claim_member"("p_claim_code" "text", "p_birth_month" integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."claim_member"("p_claim_code" "text", "p_birth_month" integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."get_my_family_ids"() TO "anon";
GRANT ALL ON FUNCTION "public"."get_my_family_ids"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_my_family_ids"() TO "service_role";



GRANT ALL ON FUNCTION "public"."get_my_team_ids"() TO "anon";
GRANT ALL ON FUNCTION "public"."get_my_team_ids"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_my_team_ids"() TO "service_role";



GRANT ALL ON FUNCTION "public"."get_user_role_in_team"("_team_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."get_user_role_in_team"("_team_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_user_role_in_team"("_team_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."handle_new_team"() TO "anon";
GRANT ALL ON FUNCTION "public"."handle_new_team"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."handle_new_team"() TO "service_role";



GRANT ALL ON FUNCTION "public"."handle_new_user"() TO "anon";
GRANT ALL ON FUNCTION "public"."handle_new_user"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."handle_new_user"() TO "service_role";



GRANT ALL ON FUNCTION "public"."is_team_admin"("p_team_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."is_team_admin"("p_team_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."is_team_admin"("p_team_id" "uuid") TO "service_role";


















GRANT ALL ON TABLE "public"."announcement_reads" TO "anon";
GRANT ALL ON TABLE "public"."announcement_reads" TO "authenticated";
GRANT ALL ON TABLE "public"."announcement_reads" TO "service_role";



GRANT ALL ON TABLE "public"."announcement_templates" TO "anon";
GRANT ALL ON TABLE "public"."announcement_templates" TO "authenticated";
GRANT ALL ON TABLE "public"."announcement_templates" TO "service_role";



GRANT ALL ON TABLE "public"."announcements" TO "anon";
GRANT ALL ON TABLE "public"."announcements" TO "authenticated";
GRANT ALL ON TABLE "public"."announcements" TO "service_role";



GRANT ALL ON TABLE "public"."attendances" TO "anon";
GRANT ALL ON TABLE "public"."attendances" TO "authenticated";
GRANT ALL ON TABLE "public"."attendances" TO "service_role";



GRANT ALL ON TABLE "public"."description_templates" TO "anon";
GRANT ALL ON TABLE "public"."description_templates" TO "authenticated";
GRANT ALL ON TABLE "public"."description_templates" TO "service_role";



GRANT ALL ON TABLE "public"."event_templates" TO "anon";
GRANT ALL ON TABLE "public"."event_templates" TO "authenticated";
GRANT ALL ON TABLE "public"."event_templates" TO "service_role";



GRANT ALL ON TABLE "public"."events" TO "anon";
GRANT ALL ON TABLE "public"."events" TO "authenticated";
GRANT ALL ON TABLE "public"."events" TO "service_role";



GRANT ALL ON TABLE "public"."families" TO "anon";
GRANT ALL ON TABLE "public"."families" TO "authenticated";
GRANT ALL ON TABLE "public"."families" TO "service_role";



GRANT ALL ON TABLE "public"."family_invitations" TO "anon";
GRANT ALL ON TABLE "public"."family_invitations" TO "authenticated";
GRANT ALL ON TABLE "public"."family_invitations" TO "service_role";



GRANT ALL ON TABLE "public"."family_users" TO "anon";
GRANT ALL ON TABLE "public"."family_users" TO "authenticated";
GRANT ALL ON TABLE "public"."family_users" TO "service_role";



GRANT ALL ON TABLE "public"."group_members" TO "anon";
GRANT ALL ON TABLE "public"."group_members" TO "authenticated";
GRANT ALL ON TABLE "public"."group_members" TO "service_role";



GRANT ALL ON TABLE "public"."groups" TO "anon";
GRANT ALL ON TABLE "public"."groups" TO "authenticated";
GRANT ALL ON TABLE "public"."groups" TO "service_role";



GRANT ALL ON TABLE "public"."location_templates" TO "anon";
GRANT ALL ON TABLE "public"."location_templates" TO "authenticated";
GRANT ALL ON TABLE "public"."location_templates" TO "service_role";



GRANT ALL ON TABLE "public"."member_invitations" TO "anon";
GRANT ALL ON TABLE "public"."member_invitations" TO "authenticated";
GRANT ALL ON TABLE "public"."member_invitations" TO "service_role";



GRANT ALL ON TABLE "public"."members" TO "anon";
GRANT ALL ON TABLE "public"."members" TO "authenticated";
GRANT ALL ON TABLE "public"."members" TO "service_role";



GRANT ALL ON TABLE "public"."profiles" TO "anon";
GRANT ALL ON TABLE "public"."profiles" TO "authenticated";
GRANT ALL ON TABLE "public"."profiles" TO "service_role";



GRANT ALL ON TABLE "public"."push_subscriptions" TO "anon";
GRANT ALL ON TABLE "public"."push_subscriptions" TO "authenticated";
GRANT ALL ON TABLE "public"."push_subscriptions" TO "service_role";



GRANT ALL ON TABLE "public"."team_admins" TO "anon";
GRANT ALL ON TABLE "public"."team_admins" TO "authenticated";
GRANT ALL ON TABLE "public"."team_admins" TO "service_role";



GRANT ALL ON TABLE "public"."teams" TO "anon";
GRANT ALL ON TABLE "public"."teams" TO "authenticated";
GRANT ALL ON TABLE "public"."teams" TO "service_role";









ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "service_role";



ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "service_role";



ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "service_role";




























