import { ApiError, apiErrorResponse, readJson } from "@/server/api-errors";
import { requireBearerUser } from "@/server/api-auth";
import { requireManager } from "@/server/permissions";
import { deleteFromDrive, uploadToDrive } from "@/lib/google-drive";

const ALLOWED = new Set([
    "image/jpeg", "image/png", "image/gif", "image/webp", "application/pdf", "text/plain", "text/csv",
    "application/msword", "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/vnd.ms-excel", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "application/vnd.ms-powerpoint", "application/vnd.openxmlformats-officedocument.presentationml.presentation", "application/zip",
]);

export async function POST(request: Request) {
    try {
        const user = await requireBearerUser(request);
        const form = await request.formData();
        const teamId = String(form.get("teamId") ?? "");
        const file = form.get("file");
        await requireManager(user.id, teamId);
        if (!(file instanceof File)) throw new ApiError("ファイルがありません", 422);
        if (file.size > 50 * 1024 * 1024) throw new ApiError("ファイルサイズは50MB以下にしてください", 422);
        if (!ALLOWED.has(file.type)) throw new ApiError("このファイル形式はアップロードできません", 422);
        const uploaded = await uploadToDrive(file);
        if (!uploaded) throw new ApiError("アップロードに失敗しました", 500);
        return Response.json({ success: true, file: uploaded });
    } catch (error) { return apiErrorResponse(error); }
}

export async function DELETE(request: Request) {
    try {
        const user = await requireBearerUser(request);
        const body = await readJson(request) as { teamId?: string; fileId?: string };
        if (!body.teamId || !body.fileId) throw new ApiError("入力内容に誤りがあります", 422);
        await requireManager(user.id, body.teamId);
        if (!(await deleteFromDrive(body.fileId))) throw new ApiError("削除に失敗しました", 500);
        return Response.json({ success: true });
    } catch (error) { return apiErrorResponse(error); }
}
