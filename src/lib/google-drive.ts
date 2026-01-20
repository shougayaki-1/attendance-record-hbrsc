import { google } from 'googleapis';
import { Readable } from 'stream';

// 環境変数のチェックと取得
const getAuth = () => {
    const clientEmail = process.env.GOOGLE_CLIENT_EMAIL;
    const privateKey = process.env.GOOGLE_PRIVATE_KEY?.replace(/\\n/g, '\n');
    // なりすまし対象のメールアドレス
    const impersonateEmail = process.env.GOOGLE_IMPERSONATE_EMAIL;

    if (!clientEmail || !privateKey) {
        console.error("Google Drive Auth Error: Missing credentials (CLIENT_EMAIL or PRIVATE_KEY)");
        return null;
    }

    // 認証クライアントのオプション設定
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const authOptions: any = {
        credentials: {
            client_email: clientEmail,
            private_key: privateKey,
        },
        scopes: ['https://www.googleapis.com/auth/drive'],
    };

    // ★修正: impersonateEmail が空文字でなく、有効な値の場合のみ subject を設定
    if (impersonateEmail && impersonateEmail.trim().length > 0) {
        authOptions.clientOptions = { subject: impersonateEmail };
    }

    return new google.auth.GoogleAuth(authOptions);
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
    webViewLink: string;
    webContentLink: string;
    mimeType: string;
};

/**
 * Google Driveへファイルをアップロードする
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
            // 共有ドライブやなりすまし時のサポート用オプション
            supportsAllDrives: true,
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
                supportsAllDrives: true,
            });
        }

        return {
            id: uploadedFile.id!,
            name: uploadedFile.name!,
            webViewLink: uploadedFile.webViewLink!,
            webContentLink: uploadedFile.webContentLink!,
            mimeType: uploadedFile.mimeType!,
        };

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } catch (error: any) {
        console.error("Google Drive Upload Error:", error.message);
        
        if (error.response) {
            console.error("Drive API Response Data:", JSON.stringify(error.response.data, null, 2));
            
            if (error.response.data?.error === "unauthorized_client") {
                console.error("Hint: 'unauthorized_client' often means Domain-wide Delegation is not configured properly, or the impersonated email is invalid.");
                console.error("If you are NOT using Google Workspace, remove 'GOOGLE_IMPERSONATE_EMAIL' env var.");
            }
        }
        
        throw new Error("Google Driveへのアップロードに失敗しました。管理者に問い合わせてください。");
    }
}

/**
 * Google Driveからファイルを削除する
 */
export async function deleteFromDrive(fileId: string): Promise<boolean> {
    const drive = getDriveService();
    if (!drive) return false;

    try {
        await drive.files.delete({
            fileId,
            supportsAllDrives: true
        });
        return true;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } catch (error: any) {
        console.error("Google Drive Delete Error:", error.message);
        return false;
    }
}