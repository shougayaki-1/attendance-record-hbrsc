import { requireBearerUser } from "@/server/api-auth";
import { apiErrorResponse } from "@/server/api-errors";
import { eventReadStatus, markEventReadForUser } from "@/server/read-status-service";

type Context = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: Context) {
    try {
        const user = await requireBearerUser(request);
        return Response.json({ success: true, count: await markEventReadForUser(user.id, (await params).id) });
    } catch (error) { return apiErrorResponse(error); }
}

export async function GET(request: Request, { params }: Context) {
    try {
        const user = await requireBearerUser(request);
        return Response.json({ members: await eventReadStatus(user.id, (await params).id) });
    } catch (error) { return apiErrorResponse(error); }
}
