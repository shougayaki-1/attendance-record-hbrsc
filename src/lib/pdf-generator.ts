import { addJapaneseFont } from "./pdf-font";

export type InviteData = {
    teamName: string;
    memberName: string;
    code: string;
    pin: string;
    url: string;
};

export async function generateInvitationPdf(invitations: InviteData[]) {
    // ★修正: ここで動的インポート
    const jsPDF = (await import("jspdf")).default;
    const QRCode = (await import("qrcode")).default;

    const doc = new jsPDF();
    addJapaneseFont(doc);

    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const margin = 20;
    const contentWidth = pageWidth - (margin * 2);

    for (let i = 0; i < invitations.length; i++) {
        if (i > 0) doc.addPage();

        const data = invitations[i];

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
            console.error(e);
        }

        doc.setFontSize(10);
        doc.setTextColor(80, 80, 80);
        doc.text("スマホのカメラで読み取ってください。", pageWidth / 2, stepY + 92, { align: "center" });

        doc.setTextColor(34, 85, 204);
        doc.setFontSize(11);
        const linkText = "▼ または、ブラウザで開く";
        doc.text(linkText, pageWidth / 2, stepY + 100, { align: "center" });

        // --- 4. 連携情報 (PIN表示に変更) ---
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

        const boxY = infoY + 25;
        const boxHeight = 45;

        doc.setFillColor(250, 250, 250);
        doc.rect(margin, boxY, contentWidth, boxHeight, "F");

        const labelY = boxY + 12;
        const valueY = boxY + 22;

        // 1. 対象メンバー
        doc.setFontSize(10);
        doc.setTextColor(100, 100, 100);
        doc.text("対象メンバー:", margin + 10, labelY);
        doc.setFontSize(14);
        doc.setTextColor(50, 50, 50);
        doc.text(data.memberName, margin + 10, valueY);

        // 2. 連携コード
        const codeX = margin + 60;
        doc.setFontSize(10);
        doc.setTextColor(100, 100, 100);
        doc.text("連携コード:", codeX, labelY);
        doc.setFont("courier", "bold");
        doc.setFontSize(18);
        doc.setTextColor(0, 0, 0);
        doc.text(data.code, codeX, valueY, { charSpace: 3 });

        // 3. PINコード
        addJapaneseFont(doc);
        const pinX = margin + 120;
        doc.setFontSize(10);
        doc.setTextColor(100, 100, 100);
        doc.text("認証PIN:", pinX, labelY);
        doc.setFont("courier", "bold");
        doc.setFontSize(18);
        doc.setTextColor(0, 0, 0);
        doc.text(data.pin, pinX, valueY, { charSpace: 3 });

        addJapaneseFont(doc);

        doc.setFontSize(9);
        doc.setTextColor(150, 150, 150);
        doc.text("Attendance App System", pageWidth / 2, pageHeight - 10, { align: "center" });
    }

    return doc;
}