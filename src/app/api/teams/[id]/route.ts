import { requireBearerUser } from "@/server/api-auth";
import { apiErrorResponse, readJson } from "@/server/api-errors";
import { updateTeamConfigForUser, deleteTeamForUser } from "@/server/team-service";

type Context = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: Context) {
    try {
        const user = await requireBearerUser(request);
        const { id } = await params;
        await updateTeamConfigForUser(user.id, id, await readJson(request));
        return Response.json({ success: true });
    } catch (error) { return apiErrorResponse(error); }
}

export async function DELETE(request: Request, { params }: Context) {
    try {
        const user = await requireBearerUser(request);
        const { id } = await params;
        await deleteTeamForUser(user.id, id);
        return Response.json({ success: true });
    } catch (error) { return apiErrorResponse(error); }
}
