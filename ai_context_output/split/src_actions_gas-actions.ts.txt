"use server";

import { InvitationData } from "@/actions/member-invite-actions";
import { format } from "date-fns";
import { logActivity } from "@/lib/logger"; // ★追加: ロガーのインポート
import { env } from "@/env";

// 汎用メッセージ型
export type MailMessage = {
    recipient: string;
    subject: string;
    body: string;
    senderName?: string; // 送信者名
    from?: string;       // Fromアドレス (GAS側の制限あり)
    replyTo?: string;    // 返信先アドレス
};

type GasPayload = {
    token: string;
    messages: MailMessage[];
};

const GAS_URL = env.GAS_MAIL_APP_URL;
const API_TOKEN = env.GAS_API_TOKEN;

// 既存の招待用関数
export async function sendBatchMailViaGas(teamName: string, invitations: InvitationData[], origin: string) {
    // 招待データを汎用メッセージ形式に変換
    const messages: MailMessage[] = invitations.filter(i => i.email).map(inv => ({
        recipient: inv.email!,
        subject: `【${teamName}】アプリ連携の招待`,
        body: `${inv.target_names || "ゲスト"} 様\n\n` +
            `${teamName} の連絡網・出欠管理アプリ「Attendance」への招待です。\n` +
            `以下のリンクをタップして参加してください。\n\n` +
            `▼ 招待リンク\n${origin}/invite/member/${inv.token}\n\n` +
            `うまく開かない場合は、アプリで以下のコードを入力してください。\n` +
            `連携コード: ${inv.code || "----"}\n` +
            `認証PIN: ${inv.pin || "----"}\n\n` +
            `有効期限: ${format(new Date(inv.expires_at), "yyyy/MM/dd HH:mm")}\n\n` +
            `--------------------------------\nAttendance App System`,
        senderName: `${teamName} 招待係`
    }));

    return await sendToGas(messages);
}

// 汎用通知用関数
export async function sendNotificationMail(recipients: string[], subject: string, body: string, options?: { senderName?: string, replyTo?: string }) {
    if (recipients.length === 0) return { success: true, count: 0 };

    const messages: MailMessage[] = recipients.map(email => ({
        recipient: email,
        subject: subject,
        body: body + "\n\n--------------------------------\nAttendance App System",
        senderName: options?.senderName,
        replyTo: options?.replyTo
    }));

    return await sendToGas(messages);
}

// 共通送信ロジック
export async function sendToGas(messages: MailMessage[]) {
    if (!GAS_URL || !API_TOKEN) {
        console.error("GAS Config Missing");
        // ★追加: 設定エラーログ
        await logActivity({
            action: "send_mail_config_error",
            status: "failure",
            error: "GAS_URL or API_TOKEN is missing in environment variables"
        });
        return { success: false, message: "サーバー側のGAS設定が不足しています" };
    }

    if (messages.length === 0) {
        return { success: false, message: "送信対象がありません" };
    }

    try {
        const payload: GasPayload = {
            token: API_TOKEN,
            messages: messages
        };

        const startTime = Date.now(); // ★追加: 所要時間計測用

        const res = await fetch(GAS_URL, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
            cache: "no-store"
        });

        const data = await res.json();
        const duration = Date.now() - startTime; // ★追加: 所要時間

        if (data.success) {
            // ★追加: 送信成功ログ
            await logActivity({
                action: "send_mail_gas",
                status: "success",
                details: {
                    count: messages.length,
                    durationMs: duration,
                    // 個人情報保護のため、実際のメールアドレスは記録せずハッシュ化するか
                    // 問い合わせ対応用として割り切って記録するか検討が必要。
                    // ここではデバッグ用にドメインのみ記録する等の加工例も考えられますが
                    // 管理者用監査ログとしてそのまま記録します。
                    recipients: messages.map(m => m.recipient),
                    subjectSample: messages[0]?.subject
                }
            });
            return { success: true, count: messages.length };
        } else {
            console.error("GAS Error:", data);
            // ★追加: GAS側エラーログ
            await logActivity({
                action: "send_mail_gas_failure",
                status: "failure",
                error: JSON.stringify(data),
                details: {
                    count: messages.length
                }
            });
            return { success: false, message: "GAS側でエラーが発生しました" };
        }
    } catch (e: any) { // eslint-disable-line @typescript-eslint/no-explicit-any
        console.error("Fetch Error:", e);
        // ★追加: 通信エラーログ
        await logActivity({
            action: "send_mail_network_error",
            status: "failure",
            error: e.message,
            details: {
                count: messages.length
            }
        });
        return { success: false, message: "GASへの送信に失敗しました" };
    }
}