// src/utils/resend.ts

import { Resend } from 'resend'
import { createClient } from './supabase/server'

const resend = new Resend(process.env.RESEND_API_KEY)

// 送信元のメールアドレス
// ※テスト中は 'onboarding@resend.dev' 固定
const FROM_EMAIL = 'onboarding@resend.dev'

type EmailPayload = {
    teamId: string
    subject: string
    content: string // メール本文
    url?: string    // リンク
}

export async function sendTeamNotification({ teamId, subject, content, url }: EmailPayload) {
    const supabase = await createClient()

    // 1. チームに紐付いている全ユーザーのメールアドレスを取得
    const { data: users } = await supabase
        .from('member_users')
        .select(`
      profiles!inner (email),
      members!inner (team_id)
    `)
        .eq('members.team_id', teamId)

    if (!users || users.length === 0) {
        console.log('送信対象のユーザーがいません')
        return
    }

    // ▼▼▼ 修正箇所: 型エラー回避のためのロジック ▼▼▼
    // profilesが配列で返ってくる場合とオブジェクトで返ってくる場合の両方に対応
    const emailList = Array.from(new Set(
        (users as any[]).map((u: any) => {
            const profile = Array.isArray(u.profiles) ? u.profiles[0] : u.profiles
            return profile?.email
        })
    )).filter((email): email is string => typeof email === 'string')
    // ▲▲▲ 修正ここまで ▲▲▲

    if (emailList.length === 0) return

    console.log(`メール送信開始: ${emailList.length}件, 件名: ${subject}`)

    // 2. Resendで一斉送信
    try {
        const { data, error } = await resend.emails.send({
            from: `BBjr Notification <${FROM_EMAIL}>`,
            to: [emailList[0]], // 先頭の1人をTOに設定（Resendの仕様上TO必須）
            bcc: emailList,     // 全員をBCCに入れて一斉配信
            subject: subject,
            html: `
        <div style="font-family: sans-serif; padding: 20px; color: #333;">
          <h2 style="color: #2255CC;">${subject}</h2>
          <p style="white-space: pre-wrap; font-size: 16px; line-height: 1.6;">${content}</p>
          
          ${url ? `
            <div style="margin-top: 30px;">
              <a href="${url}" style="background-color: #2255CC; color: white; padding: 12px 24px; text-decoration: none; border-radius: 5px; font-weight: bold;">
                アプリで確認する
              </a>
            </div>
            <p style="margin-top: 20px; font-size: 12px; color: #666;">
              ※リンクが開けない場合: ${url}
            </p>
          ` : ''}
          
          <hr style="border: none; border-top: 1px solid #eee; margin-top: 40px;" />
          <p style="font-size: 12px; color: #999;">
            BBjr出欠確認アプリからの自動送信
          </p>
        </div>
      `,
        })

        if (error) {
            console.error('Resend Error:', error)
        } else {
            console.log('Email sent successfully:', data)
        }
    } catch (err) {
        console.error('Email sending failed:', err)
    }
}