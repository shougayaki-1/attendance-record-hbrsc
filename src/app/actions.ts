// src/app/actions.ts

'use server'

import { createClient } from '@/utils/supabase/server'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { sendTeamNotification } from '@/utils/resend' // 追加

// 招待コードを使ってメンバーを紐付ける処理
export async function joinMember(formData: FormData) {
    const code = formData.get('code') as string
    const supabase = await createClient()

    // 1. ログインユーザー情報の取得
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { error: 'ログインしていません' }

    // 2. 招待コードに一致するメンバーを探す
    const { data: member, error: searchError } = await supabase
        .from('members')
        .select('id, name, team_id')
        .eq('invitation_code', code)
        .single()

    if (searchError || !member) {
        return { error: '無効な招待コードです' }
    }

    // 3. 紐付けテーブル (member_users) に登録
    // ここで unique制約エラーが出る場合は「既に紐付け済み」ということ
    const { error: joinError } = await supabase
        .from('member_users')
        .insert({
            user_id: user.id,
            member_id: member.id,
            relationship: 'parent', // デフォルトは親として
            is_primary: true
        })

    if (joinError) {
        if (joinError.code === '23505') { // Postgresの重複エラーコード
            return { error: 'すでに連携済みのメンバーです' }
        }
        return { error: '連携に失敗しました' }
    }

    // 4. 画面を更新
    revalidatePath('/')
    return { success: true, message: `${member.name}さんと連携しました` }
}

// 出欠を登録/更新/削除する処理
export async function updateAttendance(
    eventId: string,
    memberId: string,
    status: 'attend' | 'absent' | 'undecided'
) {
    const supabase = await createClient()

    // 1. 権限チェック
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { error: 'ログインしてください' }

    if (status === 'undecided') {
        // ステータスが 'undecided' の場合は回答を削除する
        const { error } = await supabase
            .from('attendances')
            .delete()
            .match({ event_id: eventId, member_id: memberId })

        if (error) {
            console.error(error)
            return { error: '回答の取消に失敗しました' }
        }
    } else {
        // 'attend' or 'absent' の場合は upsert (作成 or 更新)
        const { error } = await supabase
            .from('attendances')
            .upsert({
                event_id: eventId,
                member_id: memberId,
                status: status,
                updated_by: user.id,
                updated_at: new Date().toISOString(),
            }, {
                onConflict: 'event_id, member_id'
            })

        if (error) {
            console.error(error)
            return { error: '保存に失敗しました' }
        }
    }

    // 画面を更新
    revalidatePath('/')
    return { success: true }
}

// ログアウト処理
export async function signOut() {
    const supabase = await createClient()
    await supabase.auth.signOut()
    redirect('/login')
}

// 自分が管理者(manager/admin)をしているチーム一覧を取得
export async function getManagedTeams() {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return []

    // 型定義を回避するため any でキャストしつつ取得
    // system_role が manager か admin のものを探す
    const { data } = await supabase
        .from('member_users')
        .select(`
      members!inner (
        id,
        team_id,
        system_role,
        teams (id, name)
      )
    `)
        .eq('user_id', user.id)
        .in('members.system_role', ['manager', 'admin'])

    if (!data) return []

    // 重複排除ロジック
    // 同じチームのメンバーデータが複数ある場合（コーチ兼親など）、チームが重複するのでMapでユニークにする
    const uniqueTeamsMap = new Map<string, { teamId: string; teamName: string; role: string }>()

    data.forEach((row: any) => {
        const team = row.members.teams
        // まだMapに含まれていなければ追加
        if (!uniqueTeamsMap.has(team.id)) {
            uniqueTeamsMap.set(team.id, {
                teamId: team.id,
                teamName: team.name,
                role: row.members.system_role
            })
        }
    })

    // Mapの値だけを配列にして返す
    return Array.from(uniqueTeamsMap.values())
}

// イベントを作成する処理 (メール通知付き)
export async function createEvent(formData: FormData) {
    const supabase = await createClient()

    const teamId = formData.get('teamId') as string
    const title = formData.get('title') as string
    const startAt = formData.get('startAt') as string
    const endAt = formData.get('endAt') as string
    const locationId = formData.get('locationId') as string
    const description = formData.get('description') as string

    // 対象学年の処理: カンマ区切りの文字列を数値の配列に変換
    const targetGradesStr = formData.get('targetGrades') as string
    const targetGrades = targetGradesStr
        ? targetGradesStr.split(',').map(s => parseInt(s.trim())).filter(n => !isNaN(n))
        : null

    // 日時をISO形式に変換
    const startDate = new Date(startAt).toISOString()
    const endDate = new Date(endAt).toISOString()

    // DBへ保存
    const { error } = await supabase
        .from('events')
        .insert({
            team_id: teamId,
            title,
            start_at: startDate,
            end_at: endDate,
            location_id: locationId || null,
            description,
            target_grades: targetGrades,
        })

    if (error) {
        console.error(error)
        return { error: 'イベント作成に失敗しました' }
    }

    // メール通知送信
    const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'

    // 日付表示用の整形 (例: 12/30 10:00)
    const dateDisplay = new Date(startAt).toLocaleString('ja-JP', {
        month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit'
    })

    await sendTeamNotification({
        teamId,
        subject: `【新規イベント】${title}`,
        content: `新しい予定が作成されました。\n\n日時: ${dateDisplay}\n備考: ${description || 'なし'}\n\n出欠の回答をお願いします。`,
        url: appUrl
    })

    revalidatePath('/')
    return { success: true, message: 'イベントを作成しました' }
}


// お知らせを作成 (メール通知付き)
export async function createPost(formData: FormData) {
    const supabase = await createClient()

    const teamId = formData.get('teamId') as string
    const title = formData.get('title') as string
    const content = formData.get('content') as string

    // DBへ保存
    const { error } = await supabase
        .from('posts')
        .insert({
            team_id: teamId,
            title,
            content,
        })

    if (error) {
        console.error(error)
        return { error: 'お知らせの作成に失敗しました' }
    }

    // メール通知送信
    const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'

    await sendTeamNotification({
        teamId,
        subject: `【お知らせ】${title}`,
        content: `${content}\n\n既読確認のため、アプリを開いて詳細をご確認ください。`,
        url: `${appUrl}/` // トップページへ飛ばす
    })

    revalidatePath('/')
    return { success: true, message: 'お知らせを配信しました' }
}

// お知らせを「既読」にする処理（家族全員分）
export async function markPostAsRead(postId: string) {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return

    // 1. お知らせの情報を取得（チームIDを知るため）
    const { data: post } = await supabase
        .from('posts')
        .select('team_id')
        .eq('id', postId)
        .single()

    if (!post) return

    // 2. このユーザーが、このチームで管理しているメンバーIDを全取得
    const { data: myMembers } = await supabase
        .from('member_users')
        .select('member_id, members!inner(team_id)')
        .eq('user_id', user.id)
        .eq('members.team_id', post.team_id)

    if (!myMembers || myMembers.length === 0) return

    // 3. post_reads テーブルに一括挿入（重複は無視）
    const readsToInsert = myMembers.map(m => ({
        post_id: postId,
        member_id: m.member_id,
        read_at: new Date().toISOString()
    }))

    const { error } = await supabase
        .from('post_reads')
        .upsert(readsToInsert, { onConflict: 'post_id, member_id' })

    if (error) console.error('既読処理エラー:', error)

    revalidatePath('/')
    revalidatePath(`/posts/${postId}`)
}

// src/app/actions.ts の末尾に追加

// チームの全メンバーを取得（連携状況も含む）
export async function getTeamRoster(teamId: string) {
    const supabase = await createClient()

    // メンバーと、それに紐付いているユーザーの数を取得
    const { data, error } = await supabase
        .from('members')
        .select(`
      *,
      member_users (count)
    `)
        .eq('team_id', teamId)
        .order('grade_level', { ascending: true })
        .order('name', { ascending: true })

    if (error) return []

    // count > 0 なら連携済みとみなす
    return data.map(m => ({
        ...m,
        isLinked: m.member_users && m.member_users[0] && m.member_users[0].count > 0
    }))
}

// メンバーを新規作成
export async function createMember(formData: FormData) {
    const supabase = await createClient()

    const teamId = formData.get('teamId') as string
    const name = formData.get('name') as string
    const gradeLevel = parseInt(formData.get('gradeLevel') as string)

    // 6桁の招待コードを生成 (100000 ~ 999999)
    const invitationCode = Math.floor(100000 + Math.random() * 900000).toString()

    const { error } = await supabase
        .from('members')
        .insert({
            team_id: teamId,
            name,
            grade_level: gradeLevel,
            invitation_code: invitationCode,
            system_role: 'user' // デフォルトは一般ユーザー
        })

    if (error) {
        console.error(error)
        return { error: 'メンバー作成に失敗しました' }
    }

    revalidatePath(`/roster/${teamId}`)
    return { success: true, message: 'メンバーを追加しました' }
}