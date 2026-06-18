import { requireBearerUser } from "@/server/api-auth";
import { apiErrorResponse, readJson } from "@/server/api-errors";
import { deleteEventForUser, updateEventForUser } from "@/server/event-service";

type Context = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: Context) {
    try {
        const user = await requireBearerUser(request);
        const { id } = await params;
        return Response.json({ success: true, ...await updateEventForUser(user.id, id, await readJson(request)) });
    } catch (error) { return apiErrorResponse(error); }
}

export async function DELETE(request: Request, { params }: Context) {
    try {
        const user = await requireBearerUser(request);
        const { id } = await params;
        return Response.json({ success: true, ...await deleteEventForUser(user.id, id) });
    } catch (error) { return apiErrorResponse(error); }
}
