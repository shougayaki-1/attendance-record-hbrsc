"use server";

import { uploadToDrive, deleteFromDrive, DriveFile } from "@/lib/google-drive";
import { requireManagerRole } from "@/lib/auth-check";
import { createClient } from "@/utils/supabase/server";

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

    try {
        const uploaded = await uploadToDrive(file);
        if (!uploaded) return { success: false, error: "アップロードに失敗しました" };

        return { success: true, file: uploaded };
    } catch (e: any) {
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
    } catch (e: any) {
        return { success: false, error: e.message };
    }
}