import jsPDF from "jspdf";
import QRCode from "qrcode";
import { addJapaneseFont } from "./pdf-font";

export type InviteData = {
    teamName: string;
    memberName: string;
    code: string;
    birthMonth: number;
    url: string;
};

export async function generateInvitationPdf(invitations: InviteData[]): Promise<jsPDF> {
    const doc = new jsPDF();

    // 初期フォント設定
    addJapaneseFont(doc);

    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const margin = 20;
    const contentWidth = pageWidth - (margin * 2);

    for (let i = 0; i < invitations.length; i++) {
        if (i > 0) doc.addPage();

        const data = invitations[i];
        const isInvitation = data.birthMonth === 0; // 0なら招待(誕生月不要)、それ以外は連携(誕生月必須)

        // --- 1. ヘッダー ---
        doc.setFillColor(34, 85, 204);
        doc.rect(0, 0, pageWidth, 40, "F");

        doc.setTextColor(255, 255, 255);
        doc.setFontSize(22);
        doc.text("Attendance アプリ連携シート", pageWidth / 2, 20, { align: "center" });
        doc.setFontSize(12);
        doc.text("保護者様用 ご案内", pageWidth / 2, 30, { align: "center" });

        // --- 2. 挨拶文 ---
        doc.setTextColor(50, 50, 50);
        doc.setFontSize(11);
        const intro = `${data.teamName} では、連絡網・出欠確認に「Attendance」アプリを導入します。\n以下の手順で、お子様のアカウントとの連携をお願いいたします。`;
        doc.text(intro, margin, 55);

        // --- 3. ステップガイド (QR) ---
        const stepY = 80;

        // 枠線と背景
        doc.setFillColor(245, 247, 250);
        doc.setDrawColor(200, 200, 200);
        doc.roundedRect(margin, stepY, contentWidth, 110, 3, 3, "FD");

        doc.setFontSize(14);
        doc.setTextColor(34, 85, 204);
        doc.text("STEP 1: QRコードを読み取る", pageWidth / 2, stepY + 15, { align: "center" });

        try {
            const qrDataUrl = await QRCode.toDataURL(data.url, { width: 300, margin: 1 });
            doc.addImage(qrDataUrl, "PNG", (pageWidth - 60) / 2, stepY + 25, 60, 60);
        } catch (e) {
            console.error("QR Gen Error", e);
        }

        doc.setFontSize(10);
        doc.setTextColor(80, 80, 80);
        doc.text("スマホのカメラで読み取ってください。", pageWidth / 2, stepY + 92, { align: "center" });

        // リンクテキスト
        doc.setTextColor(34, 85, 204);
        doc.setFontSize(11);
        const linkText = "▼ または、ここをタップしてブラウザで開く";
        doc.text(linkText, pageWidth / 2, stepY + 100, { align: "center" });
        const linkWidth = doc.getTextWidth(linkText);
        doc.link((pageWidth - linkWidth) / 2, stepY + 96, linkWidth, 5, { url: data.url });

        // URL文字列
        doc.setFontSize(8);
        doc.setTextColor(120, 120, 120);
        const splitUrl = doc.splitTextToSize(data.url, contentWidth - 20);
        doc.text(splitUrl, pageWidth / 2, stepY + 106, { align: "center" });
        const urlHeight = Array.isArray(splitUrl) ? splitUrl.length * 4 : 4;
        doc.link(margin, stepY + 103, contentWidth, urlHeight, { url: data.url });

        // --- 4. 連携情報 (手動入力用) ---
        const infoY = 210;
        doc.setDrawColor(34, 85, 204);
        doc.setLineWidth(0.5);
        doc.line(margin, infoY, pageWidth - margin, infoY);

        doc.setFontSize(12);
        doc.setTextColor(34, 85, 204);
        doc.text("うまくいかない場合（手動入力）", margin, infoY + 10);

        doc.setFontSize(10);
        doc.setTextColor(50, 50, 50);
        doc.text("アプリの「メンバー連携」から以下の情報を入力してください。", margin, infoY + 18);

        // --- 情報ボックスレイアウト計算 ---
        const boxY = infoY + 25;

        // 名前の改行計算
        doc.setFontSize(14); // 名前のフォントサイズ

        // 招待(Invitation)の場合は誕生月がないので名前エリアを広く取る
        const nameAreaWidth = isInvitation ? contentWidth * 0.55 : contentWidth * 0.35;

        // 名前が長い場合、指定幅で折り返す
        const splitNames = doc.splitTextToSize(data.memberName, nameAreaWidth);
        const nameLineCount = Array.isArray(splitNames) ? splitNames.length : 1;

        // ボックスの高さを名前の行数に合わせて調整 (最低40mm)
        const boxHeight = Math.max(40, 25 + (nameLineCount * 6));

        // ボックス描画
        doc.setFillColor(250, 250, 250);
        doc.rect(margin, boxY, contentWidth, boxHeight, "F");

        // テキストのベースライン計算
        const labelY = boxY + 12;
        const valueY = boxY + 22;

        // 1. 対象メンバー
        addJapaneseFont(doc);
        doc.setFontSize(10);
        doc.setTextColor(100, 100, 100);
        doc.text("対象メンバー:", margin + 10, labelY);

        doc.setFontSize(14);
        doc.setTextColor(50, 50, 50);
        doc.text(splitNames, margin + 10, valueY);

        // 2. 連携コード
        // X座標の計算
        const codeX = margin + nameAreaWidth + 10;

        doc.setFontSize(10);
        doc.setTextColor(100, 100, 100);
        doc.text("連携コード:", codeX, labelY);

        doc.setFont("courier", "bold");
        doc.setFontSize(18);
        doc.setTextColor(0, 0, 0);
        doc.text(data.code, codeX, valueY, { charSpace: 3 });

        addJapaneseFont(doc); // フォント戻す

        // 3. 誕生月 (必要な場合のみ表示)
        if (!isInvitation) {
            const monthX = margin + contentWidth - 40; // 右寄せ気味に

            doc.setFontSize(10);
            doc.setTextColor(100, 100, 100);
            doc.text("誕生月:", monthX, labelY);

            doc.setFontSize(14);
            doc.setTextColor(50, 50, 50);
            doc.text(`${data.birthMonth}月`, monthX, valueY);
        } else {
            // 招待の場合は「誕生月不要」の注釈を入れる
            doc.setFontSize(9);
            doc.setTextColor(150, 150, 150);
            const noteX = codeX;
            const noteY = valueY + 10;
            doc.text("※このコードの場合、誕生月の選択は不要です", noteX, noteY);
        }

        // --- 5. フッター ---
        doc.setFontSize(9);
        doc.setTextColor(150, 150, 150);
        doc.text("Attendance App System", pageWidth / 2, pageHeight - 10, { align: "center" });
    }

    return doc;
}