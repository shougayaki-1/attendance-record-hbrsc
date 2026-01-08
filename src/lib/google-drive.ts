import { google } from 'googleapis';
import { Readable } from 'stream';

// 環境変数のチェックと取得
const getAuth = () => {
    const clientEmail = process.env.GOOGLE_CLIENT_EMAIL;
    const privateKey = process.env.GOOGLE_PRIVATE_KEY?.replace(/\\n/g, '\n'); // 改行コードの修正

    if (!clientEmail || !privateKey) {
        console.error("Google Drive Auth Error: Missing credentials");
        return null;
    }

    return new google.auth.GoogleAuth({
        credentials: {
            client_email: clientEmail,
            private_key: privateKey,
        },
        scopes: ['https://www.googleapis.com/auth/drive.file'],
    });
};

const getDriveService = () => {
    const auth = getAuth();
    if (!auth) return null;
    return google.drive({ version: 'v3', auth });
};

// ファイル情報の型
export type DriveFile = {
    id: string;
    name: string;
    webViewLink: string; // プレビュー用URL
    webContentLink: string; // ダウンロード用URL
    mimeType: string;
};

/**
 * Google Driveへファイルをアップロードする
 * @param file アップロードするファイル
 * @param folderId 保存先フォルダID (環境変数または引数)
 */
export async function uploadToDrive(
    file: File,
    folderId: string = process.env.GOOGLE_DRIVE_FOLDER_ID || ""
): Promise<DriveFile | null> {
    const drive = getDriveService();
    if (!drive || !folderId) {
        throw new Error("Google Drive configuration is missing");
    }

    try {
        const buffer = Buffer.from(await file.arrayBuffer());
        const stream = new Readable();
        stream.push(buffer);
        stream.push(null);

        const fileMetadata = {
            name: file.name,
            parents: [folderId],
        };

        const media = {
            mimeType: file.type,
            body: stream,
        };

        const response = await drive.files.create({
            requestBody: fileMetadata,
            media: media,
            fields: 'id, name, webViewLink, webContentLink, mimeType',
        });

        const uploadedFile = response.data;

        if (uploadedFile.id) {
            // 権限設定: リンクを知っている全員が閲覧可能 (reader)
            await drive.permissions.create({
                fileId: uploadedFile.id,
                requestBody: {
                    role: 'reader',
                    type: 'anyone',
                },
            });
        }

        return {
            id: uploadedFile.id!,
            name: uploadedFile.name!,
            webViewLink: uploadedFile.webViewLink!,
            webContentLink: uploadedFile.webContentLink!,
            mimeType: uploadedFile.mimeType!,
        };

    } catch (error) {
        console.error("Google Drive Upload Error:", error);
        throw error;
    }
}

/**
 * Google Driveからファイルを削除する
 */
export async function deleteFromDrive(fileId: string): Promise<boolean> {
    const drive = getDriveService();
    if (!drive) return false;

    try {
        await drive.files.delete({ fileId });
        return true;
    } catch (error) {
        console.error("Google Drive Delete Error:", error);
        return false;
    }
}