export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.1"
  }
  public: {
    Tables: {
      apns_tokens: {
        Row: {
          created_at: string | null
          device_token: string
          environment: string
          id: string
          updated_at: string | null
          user_id: string
        }
        Insert: {
          created_at?: string | null
          device_token: string
          environment?: string
          id?: string
          updated_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string | null
          device_token?: string
          environment?: string
          id?: string
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      live_activity_tokens: {
        Row: {
          created_at: string | null
          event_id: string
          id: string
          push_token: string
          updated_at: string | null
          user_id: string
        }
        Insert: {
          created_at?: string | null
          event_id: string
          id?: string
          push_token: string
          updated_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string | null
          event_id?: string
          id?: string
          push_token?: string
          updated_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_activity_tokens_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
      announcement_reads: {
        Row: {
          announcement_id: string
          read_at: string | null
          user_id: string
        }
        Insert: {
          announcement_id: string
          read_at?: string | null
          user_id: string
        }
        Update: {
          announcement_id?: string
          read_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "announcement_reads_announcement_id_fkey"
            columns: ["announcement_id"]
            isOneToOne: false
            referencedRelation: "announcements"
            referencedColumns: ["id"]
          },
        ]
      }
      announcement_templates: {
        Row: {
          content: string
          created_at: string | null
          id: string
          team_id: string
          title: string
        }
        Insert: {
          content: string
          created_at?: string | null
          id?: string
          team_id: string
          title: string
        }
        Update: {
          content?: string
          created_at?: string | null
          id?: string
          team_id?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "announcement_templates_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      announcements: {
        Row: {
          content: string
          created_at: string | null
          created_by: string | null
          id: string
          importance: string | null
          scheduled_at: string | null
          target_grad_years: number[] | null
          target_group_ids: string[] | null
          team_id: string
          title: string
        }
        Insert: {
          content: string
          created_at?: string | null
          created_by?: string | null
          id?: string
          importance?: string | null
          scheduled_at?: string | null
          target_grad_years?: number[] | null
          target_group_ids?: string[] | null
          team_id: string
          title: string
        }
        Update: {
          content?: string
          created_at?: string | null
          created_by?: string | null
          id?: string
          importance?: string | null
          scheduled_at?: string | null
          target_grad_years?: number[] | null
          target_group_ids?: string[] | null
          team_id?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "announcements_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
       attendance_tokens: {
        Row: {
          created_at: string | null
          event_id: string
          expires_at: string       // ★追加
          id: string
          member_id: string        // ★追加
          team_id: string          // ★追加
          token_hash: string       // ★追加 (token, email は削除)
          used_at: string | null   // ★追加
        }
        Insert: {
          created_at?: string | null
          event_id: string
          expires_at: string       // ★追加
          id?: string
          member_id: string        // ★追加
          team_id: string          // ★追加
          token_hash: string       // ★追加
          used_at?: string | null  // ★追加
        }
        Update: {
          created_at?: string | null
          event_id?: string
          expires_at?: string      // ★追加
          id?: string
          member_id?: string       // ★追加
          team_id?: string         // ★追加
          token_hash?: string      // ★追加
          used_at?: string | null  // ★追加
        }
        Relationships: [
          {
            foreignKeyName: "attendance_tokens_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          // ★以下のリレーション定義も追加しておくと完璧です
          {
            foreignKeyName: "attendance_tokens_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_tokens_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      attendances: {
        Row: {
          created_at: string | null
          event_id: string
          id: string
          is_verified: boolean | null
          member_id: string
          note: string | null
          status: Database["public"]["Enums"]["attendance_status"]
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          event_id: string
          id?: string
          is_verified?: boolean | null
          member_id: string
          note?: string | null
          status?: Database["public"]["Enums"]["attendance_status"]
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          event_id?: string
          id?: string
          is_verified?: boolean | null
          member_id?: string
          note?: string | null
          status?: Database["public"]["Enums"]["attendance_status"]
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "attendances_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendances_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      claim_attempts: {
        Row: {
          attempted_at: string | null
          id: string
          success: boolean | null
          user_id: string
        }
        Insert: {
          attempted_at?: string | null
          id?: string
          success?: boolean | null
          user_id: string
        }
        Update: {
          attempted_at?: string | null
          id?: string
          success?: boolean | null
          user_id?: string
        }
        Relationships: []
      }
      description_templates: {
        Row: {
          content: string
          created_at: string | null
          id: string
          team_id: string
          title: string
        }
        Insert: {
          content: string
          created_at?: string | null
          id?: string
          team_id: string
          title: string
        }
        Update: {
          content?: string
          created_at?: string | null
          id?: string
          team_id?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "description_templates_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      event_reads: {
        Row: {
          event_id: string
          member_id: string
          read_at: string | null
        }
        Insert: {
          event_id: string
          member_id: string
          read_at?: string | null
        }
        Update: {
          event_id?: string
          member_id?: string
          read_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "event_reads_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_reads_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      event_templates: {
        Row: {
          created_at: string | null
          description: string | null
          end_time: string | null
          event_type: string | null
          id: string
          location: string | null
          location_address: string | null
          location_latitude: number | null
          location_longitude: number | null
          name: string
          start_time: string | null
          target_weekday: number | null
          team_id: string
          title: string
        }
        Insert: {
          created_at?: string | null
          description?: string | null
          end_time?: string | null
          event_type?: string | null
          id?: string
          location?: string | null
          location_address?: string | null
          location_latitude?: number | null
          location_longitude?: number | null
          name: string
          start_time?: string | null
          target_weekday?: number | null
          team_id: string
          title: string
        }
        Update: {
          created_at?: string | null
          description?: string | null
          end_time?: string | null
          event_type?: string | null
          id?: string
          location?: string | null
          location_address?: string | null
          location_latitude?: number | null
          location_longitude?: number | null
          name?: string
          start_time?: string | null
          target_weekday?: number | null
          team_id?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_templates_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      events: {
        Row: {
          allow_late_answer: boolean | null
          attachments: Json[] | null
          created_at: string | null
          description: string | null
          end_at: string | null
          event_type: string | null
          id: string
          location: string | null
          location_address: string | null
          location_latitude: number | null
          location_longitude: number | null
          location_url: string | null
          response_deadline: string | null
          scheduled_at: string | null
          start_at: string
          target_grad_years: number[] | null
          target_group_ids: string[] | null
          team_id: string
          title: string
        }
        Insert: {
          allow_late_answer?: boolean | null
          attachments?: Json[] | null
          created_at?: string | null
          description?: string | null
          end_at?: string | null
          event_type?: string | null
          id?: string
          location?: string | null
          location_address?: string | null
          location_latitude?: number | null
          location_longitude?: number | null
          location_url?: string | null
          response_deadline?: string | null
          scheduled_at?: string | null
          start_at: string
          target_grad_years?: number[] | null
          target_group_ids?: string[] | null
          team_id: string
          title: string
        }
        Update: {
          allow_late_answer?: boolean | null
          attachments?: Json[] | null
          created_at?: string | null
          description?: string | null
          end_at?: string | null
          event_type?: string | null
          id?: string
          location?: string | null
          location_address?: string | null
          location_latitude?: number | null
          location_longitude?: number | null
          location_url?: string | null
          response_deadline?: string | null
          scheduled_at?: string | null
          start_at?: string
          target_grad_years?: number[] | null
          target_group_ids?: string[] | null
          team_id?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "events_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      families: {
        Row: {
          additional_emails: string[] | null
          created_at: string | null
          id: string
          name: string | null
          owner_id: string | null
        }
        Insert: {
          additional_emails?: string[] | null
          created_at?: string | null
          id?: string
          name?: string | null
          owner_id?: string | null
        }
        Update: {
          additional_emails?: string[] | null
          created_at?: string | null
          id?: string
          name?: string | null
          owner_id?: string | null
        }
        Relationships: []
      }
      family_invitations: {
        Row: {
          created_at: string | null
          email: string | null
          expires_at: string
          family_id: string
          id: string
          token: string
          used_at: string | null
        }
        Insert: {
          created_at?: string | null
          email?: string | null
          expires_at?: string
          family_id: string
          id?: string
          token: string
          used_at?: string | null
        }
        Update: {
          created_at?: string | null
          email?: string | null
          expires_at?: string
          family_id?: string
          id?: string
          token?: string
          used_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "family_invitations_family_id_fkey"
            columns: ["family_id"]
            isOneToOne: false
            referencedRelation: "families"
            referencedColumns: ["id"]
          },
        ]
      }
      family_users: {
        Row: {
          created_at: string | null
          family_id: string
          user_id: string
        }
        Insert: {
          created_at?: string | null
          family_id: string
          user_id: string
        }
        Update: {
          created_at?: string | null
          family_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "family_users_family_id_fkey"
            columns: ["family_id"]
            isOneToOne: false
            referencedRelation: "families"
            referencedColumns: ["id"]
          },
        ]
      }
      group_members: {
        Row: {
          created_at: string | null
          group_id: string
          member_id: string
        }
        Insert: {
          created_at?: string | null
          group_id: string
          member_id: string
        }
        Update: {
          created_at?: string | null
          group_id?: string
          member_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "group_members_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "group_members_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      groups: {
        Row: {
          created_at: string | null
          id: string
          name: string
          parent_group_id: string | null
          target_grad_offsets: number[] | null
          team_id: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          name: string
          parent_group_id?: string | null
          target_grad_offsets?: number[] | null
          team_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          name?: string
          parent_group_id?: string | null
          target_grad_offsets?: number[] | null
          team_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "groups_parent_group_id_fkey"
            columns: ["parent_group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "groups_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      location_templates: {
        Row: {
          address: string | null
          created_at: string | null
          id: string
          latitude: number | null
          longitude: number | null
          name: string
          team_id: string
          url: string | null
        }
        Insert: {
          address?: string | null
          created_at?: string | null
          id?: string
          latitude?: number | null
          longitude?: number | null
          name: string
          team_id: string
          url?: string | null
        }
        Update: {
          address?: string | null
          created_at?: string | null
          id?: string
          latitude?: number | null
          longitude?: number | null
          name?: string
          team_id?: string
          url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "location_templates_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      member_invitations: {
        Row: {
          code: string | null
          created_at: string | null
          created_by: string | null
          email: string | null
          expires_at: string
          id: string
          pin: string
          role: string | null
          target_member_ids: string[]
          team_id: string
          token: string
          used_at: string | null
        }
        Insert: {
          code?: string | null
          created_at?: string | null
          created_by?: string | null
          email?: string | null
          expires_at?: string
          id?: string
          pin: string
          role?: string | null
          target_member_ids: string[]
          team_id: string
          token: string
          used_at?: string | null
        }
        Update: {
          code?: string | null
          created_at?: string | null
          created_by?: string | null
          email?: string | null
          expires_at?: string
          id?: string
          pin?: string
          role?: string | null
          target_member_ids?: string[]
          team_id?: string
          token?: string
          used_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "member_invitations_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      members: {
        Row: {
          avatar_url: string | null
          birth_month: number
          birthday: string | null
          claim_code: string | null
          created_at: string | null
          email: string | null
          family_id: string | null
          graduation_year: number | null
          id: string
          name: string
          role: string | null
          status: Database["public"]["Enums"]["member_status"]
          team_id: string
        }
        Insert: {
          avatar_url?: string | null
          birth_month: number
          birthday?: string | null
          claim_code?: string | null
          created_at?: string | null
          email?: string | null
          family_id?: string | null
          graduation_year?: number | null
          id?: string
          name: string
          role?: string | null
          status?: Database["public"]["Enums"]["member_status"]
          team_id: string
        }
        Update: {
          avatar_url?: string | null
          birth_month?: number
          birthday?: string | null
          claim_code?: string | null
          created_at?: string | null
          email?: string | null
          family_id?: string | null
          graduation_year?: number | null
          id?: string
          name?: string
          role?: string | null
          status?: Database["public"]["Enums"]["member_status"]
          team_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "members_family_id_fkey"
            columns: ["family_id"]
            isOneToOne: false
            referencedRelation: "families"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "members_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          agreed_at: string | null
          avatar_url: string | null
          calendar_token: string | null
          created_at: string | null
          email: string | null
          id: string
          is_agreed: boolean | null
          name: string | null
          organization_id: string | null
          role: string | null
        }
        Insert: {
          agreed_at?: string | null
          avatar_url?: string | null
          calendar_token?: string | null
          created_at?: string | null
          email?: string | null
          id: string
          is_agreed?: boolean | null
          name?: string | null
          organization_id?: string | null
          role?: string | null
        }
        Update: {
          agreed_at?: string | null
          avatar_url?: string | null
          calendar_token?: string | null
          created_at?: string | null
          email?: string | null
          id?: string
          is_agreed?: boolean | null
          name?: string | null
          organization_id?: string | null
          role?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "profiles_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      push_subscriptions: {
        Row: {
          auth_key: string
          created_at: string | null
          endpoint: string
          id: string
          p256dh: string
          user_id: string
        }
        Insert: {
          auth_key: string
          created_at?: string | null
          endpoint: string
          id?: string
          p256dh: string
          user_id: string
        }
        Update: {
          auth_key?: string
          created_at?: string | null
          endpoint?: string
          id?: string
          p256dh?: string
          user_id?: string
        }
        Relationships: []
      }
      super_admins: {
        Row: {
          created_at: string | null
          user_id: string
        }
        Insert: {
          created_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      team_admins: {
        Row: {
          created_at: string | null
          role: Database["public"]["Enums"]["admin_role"]
          team_id: string
          user_id: string
        }
        Insert: {
          created_at?: string | null
          role?: Database["public"]["Enums"]["admin_role"]
          team_id: string
          user_id: string
        }
        Update: {
          created_at?: string | null
          role?: Database["public"]["Enums"]["admin_role"]
          team_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "team_admins_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      teams: {
        Row: {
          abbreviation: string | null
          base_graduation_age: number | null
          billing_plan: string
          category: Database["public"]["Enums"]["team_category"]
          created_at: string | null
          deadline_message: string | null
          default_event_template_id: string | null
          event_type_config: string[] | null
          file_retention_days: number | null
          fiscal_year_start_day: number | null
          fiscal_year_start_month: number | null
          grade_config: Json | null
          id: string
          is_gas_enabled: boolean
          logo_url: string | null
          name: string
          owner_id: string
        }
        Insert: {
          abbreviation?: string | null
          base_graduation_age?: number | null
          billing_plan?: string
          category?: Database["public"]["Enums"]["team_category"]
          created_at?: string | null
          deadline_message?: string | null
          default_event_template_id?: string | null
          event_type_config?: string[] | null
          file_retention_days?: number | null
          fiscal_year_start_day?: number | null
          fiscal_year_start_month?: number | null
          grade_config?: Json | null
          id?: string
          is_gas_enabled?: boolean
          logo_url?: string | null
          name: string
          owner_id: string
        }
        Update: {
          abbreviation?: string | null
          base_graduation_age?: number | null
          billing_plan?: string
          category?: Database["public"]["Enums"]["team_category"]
          created_at?: string | null
          deadline_message?: string | null
          default_event_template_id?: string | null
          event_type_config?: string[] | null
          file_retention_days?: number | null
          fiscal_year_start_day?: number | null
          fiscal_year_start_month?: number | null
          grade_config?: Json | null
          id?: string
          is_gas_enabled?: boolean
          logo_url?: string | null
          name?: string
          owner_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "teams_default_event_template_id_fkey"
            columns: ["default_event_template_id"]
            isOneToOne: false
            referencedRelation: "event_templates"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      attendance_next_workspace: { Args: { op: string; payload: Json }; Returns: Json }
      create_team_with_defaults: {
        Args: {
          p_owner_id: string
          p_name: string
          p_category: Database["public"]["Enums"]["team_category"]
        }
        Returns: string
      }
      claim_member: {
        Args: { p_birth_month: number; p_claim_code: string }
        Returns: boolean
      }
      claim_member_by_code: {
        Args: { p_code: string; p_pin: string }
        Returns: Json
      }
      unlink_member: {
        Args: { p_member_id: string }
        Returns: Json
      }
      get_attendance_summary: {
        Args: { p_event_id: string }
        Returns: {
          present: number
          absent: number
          late: number
          early_leave: number
          undecided: number
          responded: number
          total: number
        }[]
      }
      get_my_family_ids: {
        Args: never
        Returns: {
          family_id: string
        }[]
      }
      get_my_team_ids: { Args: never; Returns: string[] }
      get_user_role_in_team: { Args: { _team_id: string }; Returns: string }
      is_team_admin: { Args: { p_team_id: string }; Returns: boolean }
      join_family_transaction: {
        Args: {
          p_invite_token: string
          p_user_id: string
        }
        Returns: Json
      }
    }
    Enums: {
      admin_role: "owner" | "coach" | "manager" | "admin"
      attendance_status:
        | "present"
        | "absent"
        | "late"
        | "early_leave"
        | "undecided"
      member_status: "active" | "archived"
      team_category: "school" | "general"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      admin_role: ["owner", "coach", "manager", "admin"],
      attendance_status: [
        "present",
        "absent",
        "late",
        "early_leave",
        "undecided",
      ],
      member_status: ["active", "archived"],
      team_category: ["school", "general"],
    },
  },
} as const
