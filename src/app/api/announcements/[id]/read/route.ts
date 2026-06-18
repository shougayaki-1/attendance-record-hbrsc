import { requireBearerUser } from "@/server/api-auth";
import { apiErrorResponse } from "@/server/api-errors";
import { announcementReadStatus, markAnnouncementReadForUser } from "@/server/read-status-service";

type Context = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: Context) {
    try {
        const user = await requireBearerUser(request);
        await markAnnouncementReadForUser(user.id, (await params).id);
        return Response.json({ success: true });
    } catch (error) { return apiErrorResponse(error); }
}

export async function GET(request: Request, { params }: Context) {
    try {
        const user = await requireBearerUser(request);
        return Response.json({ users: await announcementReadStatus(user.id, (await params).id) });
    } catch (error) { return apiErrorResponse(error); }
}
