export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  public: {
    Tables: {
      attendance_tokens: {
        Row: {
          created_at: string | null
          email: string
          event_id: string
          id: string
          token: string
        }
        Insert: {
          created_at?: string | null
          email: string
          event_id: string
          id?: string
          token: string
        }
        Update: {
          created_at?: string | null
          email?: string
          event_id?: string
          id?: string
          token?: string
        }
        Relationships: [
          {
            foreignKeyName: "attendance_tokens_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          }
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
          }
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
          }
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
          team_id: string
          title: string
          target_grad_years: number[] | null
          target_group_ids: string[] | null
        }
        Insert: {
          content: string
          created_at?: string | null
          created_by?: string | null
          id?: string
          importance?: string | null
          scheduled_at?: string | null
          team_id: string
          title: string
          target_grad_years?: number[] | null
          target_group_ids?: string[] | null
        }
        Update: {
          content?: string
          created_at?: string | null
          created_by?: string | null
          id?: string
          importance?: string | null
          scheduled_at?: string | null
          team_id?: string
          title?: string
          target_grad_years?: number[] | null
          target_group_ids?: string[] | null
        }
        Relationships: [
          {
            foreignKeyName: "announcements_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          }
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
          }
        ]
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
          }
        ]
      }
      // ★新規追加: イベント既読管理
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
          }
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
          }
        ]
      }
      events: {
        Row: {
          created_at: string | null
          description: string | null
          end_at: string | null
          event_type: string | null
          id: string
          location: string | null
          location_url: string | null
          scheduled_at: string | null
          start_at: string
          target_grad_years: number[] | null
          target_group_ids: string[] | null
          team_id: string
          title: string
          // ★追加
          response_deadline: string | null
          allow_late_answer: boolean | null
          attachments: Json[] | null
        }
        Insert: {
          created_at?: string | null
          description?: string | null
          end_at?: string | null
          event_type?: string | null
          id?: string
          location?: string | null
          location_url?: string | null
          scheduled_at?: string | null
          start_at: string
          target_grad_years?: number[] | null
          target_group_ids?: string[] | null
          team_id: string
          title: string
          // ★追加
          response_deadline?: string | null
          allow_late_answer?: boolean | null
          attachments?: Json[] | null
        }
        Update: {
          created_at?: string | null
          description?: string | null
          end_at?: string | null
          event_type?: string | null
          id?: string
          location?: string | null
          location_url?: string | null
          scheduled_at?: string | null
          start_at?: string
          target_grad_years?: number[] | null
          target_group_ids?: string[] | null
          team_id?: string
          title?: string
          // ★追加
          response_deadline?: string | null
          allow_late_answer?: boolean | null
          attachments?: Json[] | null
        }
        Relationships: [
          {
            foreignKeyName: "events_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          }
        ]
      }
      families: {
        Row: {
          created_at: string | null
          id: string
          name: string | null
          owner_id: string | null
        }
        Insert: {
          created_at?: string | null
          id?: string
          name?: string | null
          owner_id?: string | null
        }
        Update: {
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
          }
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
          }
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
          }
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
            foreignKeyName: "groups_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          }
        ]
      }
      location_templates: {
        Row: {
          created_at: string | null
          id: string
          name: string
          team_id: string
          url: string | null
        }
        Insert: {
          created_at?: string | null
          id?: string
          name: string
          team_id: string
          url?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string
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
          }
        ]
      }
      member_invitations: {
        Row: {
          created_at: string | null
          created_by: string | null
          expires_at: string
          id: string
          role: string | null
          target_member_ids: string[]
          team_id: string
          token: string
          used_at: string | null
          email: string | null
          code: string | null
          pin: string | null
        }
        Insert: {
          created_at?: string | null
          created_by?: string | null
          expires_at?: string
          id?: string
          role?: string | null
          target_member_ids: string[]
          team_id: string
          token: string
          used_at?: string | null
          email?: string | null
          code?: string | null
          pin?: string | null
        }
        Update: {
          created_at?: string | null
          created_by?: string | null
          expires_at?: string
          id?: string
          role?: string | null
          target_member_ids?: string[]
          team_id?: string
          token?: string
          used_at?: string | null
          email?: string | null
          code?: string | null
          pin?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "member_invitations_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          }
        ]
      }
      members: {
        Row: {
          avatar_url: string | null
          birth_month: number
          claim_code: string | null
          created_at: string | null
          family_id: string | null
          graduation_year: number | null
          id: string
          name: string
          status: Database["public"]["Enums"]["member_status"]
          team_id: string
          role: string | null
          birthday: string | null
          email: string | null
        }
        Insert: {
          avatar_url?: string | null
          birth_month: number
          claim_code?: string | null
          created_at?: string | null
          family_id?: string | null
          graduation_year?: number | null
          id?: string
          name: string
          status?: Database["public"]["Enums"]["member_status"]
          team_id: string
          role?: string | null
          birthday?: string | null
          email?: string | null
        }
        Update: {
          avatar_url?: string | null
          birth_month?: number
          claim_code?: string | null
          created_at?: string | null
          family_id?: string | null
          graduation_year?: number | null
          id?: string
          name?: string
          status?: Database["public"]["Enums"]["member_status"]
          team_id?: string
          role?: string | null
          birthday?: string | null
          email?: string | null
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
          }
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
          }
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
          user_id: string
          created_at: string | null
        }
        Insert: {
          user_id: string
          created_at?: string | null
        }
        Update: {
          user_id?: string
          created_at?: string | null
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
          {
            foreignKeyName: "team_admins_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          }
        ]
      }
      teams: {
        Row: {
          base_graduation_age: number | null
          category: Database["public"]["Enums"]["team_category"]
          created_at: string | null
          default_event_template_id: string | null
          event_type_config: string[] | null
          fiscal_year_start_day: number | null
          fiscal_year_start_month: number | null
          grade_config: Json | null
          id: string
          logo_url: string | null
          name: string
          owner_id: string
          billing_plan: string
          is_gas_enabled: boolean
          // ★追加
          abbreviation: string | null
          file_retention_days: number | null
          deadline_message: string | null
        }
        Insert: {
          base_graduation_age?: number | null
          category?: Database["public"]["Enums"]["team_category"]
          created_at?: string | null
          default_event_template_id?: string | null
          event_type_config?: string[] | null
          fiscal_year_start_day?: number | null
          fiscal_year_start_month?: number | null
          grade_config?: Json | null
          id?: string
          logo_url?: string | null
          name: string
          owner_id: string
          billing_plan?: string
          is_gas_enabled?: boolean
          // ★追加
          abbreviation?: string | null
          file_retention_days?: number | null
          deadline_message?: string | null
        }
        Update: {
          base_graduation_age?: number | null
          category?: Database["public"]["Enums"]["team_category"]
          created_at?: string | null
          default_event_template_id?: string | null
          event_type_config?: string[] | null
          fiscal_year_start_day?: number | null
          fiscal_year_start_month?: number | null
          grade_config?: Json | null
          id?: string
          logo_url?: string | null
          name?: string
          owner_id?: string
          billing_plan?: string
          is_gas_enabled?: boolean
          // ★追加
          abbreviation?: string | null
          file_retention_days?: number | null
          deadline_message?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "teams_default_event_template_id_fkey"
            columns: ["default_event_template_id"]
            isOneToOne: false
            referencedRelation: "event_templates"
            referencedColumns: ["id"]
          }
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      claim_member: {
        Args: {
          p_claim_code: string
          p_birth_month: number
        }
        Returns: boolean
      }
    }
    Enums: {
      admin_role: "owner" | "coach" | "manager" | "admin"
      attendance_status: "present" | "absent" | "late" | "early_leave" | "undecided"
      member_status: "active" | "archived"
      team_category: "school" | "general"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}