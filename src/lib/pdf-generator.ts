import type { jsPDF } from "jspdf";

export type InviteData = {
    teamName: string;
    memberName: string;
    code: string;
    pin: string;
    url: string;
};

// ArrayBufferをBase64に変換するヘルパー関数
function arrayBufferToBase64(buffer: ArrayBuffer): string {
    // ブラウザ環境で window.btoa が使える場合
    if (typeof window !== 'undefined' && typeof window.btoa === 'function') {
        let binary = '';
        const bytes = new Uint8Array(buffer);
        const len = bytes.byteLength;
        for (let i = 0; i < len; i++) {
            // TypeScriptの厳格な設定(noUncheckedIndexedAccess)に対応するため非nullアサーションを使用
            // ループ範囲はbyteLengthで制限されているため、実行時にundefinedになることはない
            binary += String.fromCharCode(bytes[i]!);
        }
        return window.btoa(binary);
    } else {
        // Node.js環境用 (Bufferを使用)
        return Buffer.from(buffer).toString('base64');
    }
}

// フォントを動的に読み込んで登録する関数
async function loadAndRegisterFont(doc: jsPDF) {
    const fontName = "NotoSansJP";
    const fontFileName = "NotoSansJP-Bold.ttf";

    // 既に登録済みなら何もしない
    if (doc.existsFileInVFS(fontFileName)) {
        return;
    }

    try {
        // publicフォルダからフォントをフェッチ
        const response = await fetch(`/fonts/${fontFileName}`);
        if (!response.ok) {
            throw new Error("Failed to load font file");
        }
        const buffer = await response.arrayBuffer();
        const base64Font = arrayBufferToBase64(buffer);

        // jsPDFの仮想ファイルシステム(VFS)に登録
        doc.addFileToVFS(fontFileName, base64Font);
        doc.addFont(fontFileName, fontName, "normal");
        doc.setFont(fontName, "normal");
    } catch (e) {
        console.error("Font loading error:", e);
        // エラー時はデフォルトフォントを使用（日本語は文字化けするが処理は止めない）
    }
}

export async function generateInvitationPdf(invitations: InviteData[]) {
    // ライブラリの動的インポート
    const [
        { default: jsPDF },
        { default: QRCode },
    ] = await Promise.all([
        import("jspdf"),
        import("qrcode"),
    ]);

    const doc = new jsPDF();

    // フォントファイルをここで非同期読み込み
    await loadAndRegisterFont(doc);

    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const margin = 20;
    const contentWidth = pageWidth - (margin * 2);

    let validCount = 0;

    for (let i = 0; i < invitations.length; i++) {
        // 修正: 配列アクセス後にチェック
        const data = invitations[i];
        if (!data) continue;

        // 修正: 有効なデータの2件目以降で改ページを行う
        if (validCount > 0) doc.addPage();
        validCount++;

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
        // ★レイアウト調整: 位置を少し上にし、高さを確保
        const stepY = 70;
        const stepHeight = 105;

        doc.setFillColor(245, 247, 250);
        doc.setDrawColor(200, 200, 200);
        doc.roundedRect(margin, stepY, contentWidth, stepHeight, 3, 3, "FD");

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
        doc.text("スマホのカメラで読み取ってください。", pageWidth / 2, stepY + 90, { align: "center" });

        doc.setTextColor(34, 85, 204);
        doc.setFontSize(11);
        const linkText = "▼ または、ブラウザで開く";
        doc.text(linkText, pageWidth / 2, stepY + 98, { align: "center" });

        // --- 4. 連携情報 (手動入力欄) ---
        const infoY = stepY + stepHeight + 15;

        doc.setDrawColor(34, 85, 204);
        doc.setLineWidth(0.5);
        doc.line(margin, infoY, pageWidth - margin, infoY);

        doc.setFontSize(12);
        doc.setTextColor(34, 85, 204);
        doc.text("うまくいかない場合（手動入力）", margin, infoY + 8);

        doc.setFontSize(10);
        doc.setTextColor(50, 50, 50);
        doc.text("アプリの「メンバー連携」から以下の情報を入力してください。", margin, infoY + 15);

        // ★修正: ボックスを大きくし、2段レイアウトに変更
        const boxY = infoY + 20;
        const boxHeight = 55;

        doc.setFillColor(250, 250, 250);
        doc.rect(margin, boxY, contentWidth, boxHeight, "F");

        // 【1段目】対象メンバー (横幅いっぱい)
        const row1LabelY = boxY + 10;
        const row1ValueY = boxY + 18;

        doc.setFontSize(10);
        doc.setTextColor(100, 100, 100);
        doc.text("対象メンバー:", margin + 10, row1LabelY);

        doc.setFontSize(12); // フォントサイズ調整
        doc.setTextColor(50, 50, 50);
        // 名前が長い場合に折り返す処理
        const maxNameWidth = contentWidth - 20;
        const splitName = doc.splitTextToSize(data.memberName, maxNameWidth);
        doc.text(splitName, margin + 10, row1ValueY);

        // 【2段目】連携コード & PIN (左右配置)
        const row2LabelY = boxY + 32;
        const row2ValueY = boxY + 44;

        // 連携コード (左側)
        const codeX = margin + 10;
        doc.setFontSize(10);
        doc.setTextColor(100, 100, 100);
        doc.text("連携コード:", codeX, row2LabelY);

        doc.setFont("courier", "bold");
        doc.setFontSize(18);
        doc.setTextColor(0, 0, 0);
        doc.text(data.code, codeX, row2ValueY, { charSpace: 3 });

        // フォントを日本語に戻す
        doc.setFont("NotoSansJP", "normal");

        // 認証PIN (右側 - ずらす)
        const pinX = margin + 90;
        doc.setFontSize(10);
        doc.setTextColor(100, 100, 100);
        doc.text("認証PIN:", pinX, row2LabelY);

        doc.setFont("courier", "bold");
        doc.setFontSize(18);
        doc.setTextColor(0, 0, 0);
        doc.text(data.pin, pinX, row2ValueY, { charSpace: 3 });

        // 最後にフォントを戻す
        doc.setFont("NotoSansJP", "normal");

        // フッター
        doc.setFontSize(9);
        doc.setTextColor(150, 150, 150);
        doc.text("Attendance App System", pageWidth / 2, pageHeight - 10, { align: "center" });
    }

    return doc;
}