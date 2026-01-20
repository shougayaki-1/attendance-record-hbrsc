"use server";

import { uploadToDrive, deleteFromDrive, DriveFile } from "@/lib/google-drive";
import { requireManagerRole } from "@/lib/auth-check";
import { createClient } from "@/utils/supabase/server";

// 許可するMIMEタイプのリスト
const ALLOWED_MIME_TYPES = [
    "image/jpeg",
    "image/png",
    "image/gif",
    "image/webp",
    "application/pdf",
    "text/plain",
    "text/csv",
    "application/msword", // doc
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document", // docx
    "application/vnd.ms-excel", // xls
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", // xlsx
    "application/vnd.ms-powerpoint", // ppt
    "application/vnd.openxmlformats-officedocument.presentationml.presentation", // pptx
    "application/zip",
];

export async function uploadFileAction(formData: FormData, teamId: string): Promise<{ success: boolean, file?: DriveFile, error?: string }> {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) return { success: false, error: "Unauthorized" };

    // 権限チェック
    if (!(await requireManagerRole(supabase, teamId, user.id))) {
        return { success: false, error: "権限がありません" };
    }

    const file = formData.get("file") as File;
    if (!file) return { success: false, error: "ファイルがありません" };

    // バリデーション: サイズチェック (50MB)
    if (file.size > 50 * 1024 * 1024) {
        return { success: false, error: "ファイルサイズは50MB以下にしてください" };
    }

    // バリデーション: タイプチェック
    if (!ALLOWED_MIME_TYPES.includes(file.type)) {
        console.warn(`Blocked upload of prohibited file type: ${file.type}`);
        return { success: false, error: "このファイル形式はアップロードできません" };
    }

    try {
        const uploaded = await uploadToDrive(file);
        if (!uploaded) return { success: false, error: "アップロードに失敗しました" };

        return { success: true, file: uploaded };
    } catch (e: any) { // eslint-disable-line @typescript-eslint/no-explicit-any
        console.error("Upload Action Error:", e);
        return { success: false, error: e.message || "アップロードエラー" };
    }
}

export async function deleteFileAction(fileId: string, teamId: string): Promise<{ success: boolean, error?: string }> {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) return { success: false, error: "Unauthorized" };

    if (!(await requireManagerRole(supabase, teamId, user.id))) {
        return { success: false, error: "権限がありません" };
    }

    try {
        const success = await deleteFromDrive(fileId);
        if (!success) return { success: false, error: "削除に失敗しました" };
        return { success: true };
    } catch (e: any) { // eslint-disable-line @typescript-eslint/no-explicit-any
        return { success: false, error: e.message };
    }
}