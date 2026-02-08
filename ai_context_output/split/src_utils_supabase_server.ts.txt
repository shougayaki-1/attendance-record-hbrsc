import { createServerClient, type CookieOptions } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { Database } from '@/types/supabase'
import { SupabaseClient } from '@supabase/supabase-js'
import { env } from '@/env'

// アプリ全体で使うクライアントの型定義
export type TypedSupabaseClient = SupabaseClient<Database>

export async function createClient(): Promise<TypedSupabaseClient> {
  const cookieStore = await cookies()

  // createServerClientの戻り値を TypedSupabaseClient として強制的にキャストします。
  // これにより、@supabase/ssr と @supabase/supabase-js の型定義の微妙な差異によるエラーを回避しつつ、
  // Database型を確実に適用させます。
  return createServerClient<Database>(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll()
        },
        setAll(cookiesToSet: { name: string; value: string; options: CookieOptions }[]) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            )
          } catch {
            // Server ComponentからはCookieをセットできないため無視
          }
        },
      },
    }
  ) as unknown as TypedSupabaseClient
}