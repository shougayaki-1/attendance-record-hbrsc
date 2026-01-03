"use server";

import { InvitationData } from "@/app/teams/[id]/members/invitation-manager-dialog";
import { format } from "date-fns";

// 汎用メッセージ型
type MailMessage = {
    recipient: string;
    subject: string;
    body: string;
};

type GasPayload = {
    token: string;
    messages: MailMessage[]; // プロパティ名を変更 (invitations -> messages)
};

const GAS_URL = process.env.GAS_MAIL_APP_URL;
const API_TOKEN = process.env.GAS_API_TOKEN;

// 既存の招待用関数 (互換性維持または内部で新形式に変換)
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
            `連携コード: ${inv.code || "----"}\n\n` +
            `有効期限: ${format(new Date(inv.expires_at), "yyyy/MM/dd HH:mm")}\n\n` +
            `--------------------------------\nAttendance App System`
    }));

    return await sendToGas(messages);
}

// ★新規: 汎用通知用関数
export async function sendNotificationMail(recipients: string[], subject: string, body: string) {
    if (recipients.length === 0) return { success: true, count: 0 };

    const messages: MailMessage[] = recipients.map(email => ({
        recipient: email,
        subject: subject,
        body: body + "\n\n--------------------------------\nAttendance App System" // フッター付与
    }));

    return await sendToGas(messages);
}

// 共通送信ロジック
async function sendToGas(messages: MailMessage[]) {
    if (!GAS_URL || !API_TOKEN) {
        console.error("GAS Config Missing");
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

        const res = await fetch(GAS_URL, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
            cache: "no-store"
        });

        const data = await res.json();

        if (data.success) {
            return { success: true, count: messages.length };
        } else {
            console.error("GAS Error:", data);
            return { success: false, message: "GAS側でエラーが発生しました" };
        }
    } catch (e: any) {
        console.error("Fetch Error:", e);
        return { success: false, message: "GASへの送信に失敗しました" };
    }
}