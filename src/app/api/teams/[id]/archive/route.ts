import { requireBearerUser } from "@/server/api-auth";
import { apiErrorResponse, readJson } from "@/server/api-errors";
import { listArchivableMembers, archiveMembersForUser } from "@/server/team-service";

type Context = { params: Promise<{ id: string }> };

// 卒業/進級でアーカイブ対象になるメンバー一覧を返す。
export async function GET(request: Request, { params }: Context) {
    try {
        const user = await requireBearerUser(request);
        const { id } = await params;
        const members = await listArchivableMembers(user.id, id);
        return Response.json({ success: true, members });
    } catch (error) { return apiErrorResponse(error); }
}

// 指定メンバーを一括アーカイブする。
export async function POST(request: Request, { params }: Context) {
    try {
        const user = await requireBearerUser(request);
        const { id } = await params;
        const count = await archiveMembersForUser(user.id, id, await readJson(request));
        return Response.json({ success: true, count });
    } catch (error) { return apiErrorResponse(error); }
}
