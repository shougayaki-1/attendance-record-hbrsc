// src/types.ts

// Supabaseから取得するデータの型を定義します

export type Team = {
  id: string
  name: string
}

export type Location = {
  id: string
  name: string
  map_url: string | null
}

export type Member = {
  id: string
  name: string
  grade_level: number
  team_id: string
  teams: Team
}

export type MyMemberInfo = {
  member_id: string
  relationship: string | null
  members: Member
}

export type Event = {
  id: string
  title: string
  start_at: string
  end_at: string
  location_text: string | null
  description: string | null
  team_id: string
  teams: Team
  locations: Location | null
}

export type Attendance = {
  event_id: string
  member_id: string
  status: 'attend' | 'absent' | 'undecided'
}