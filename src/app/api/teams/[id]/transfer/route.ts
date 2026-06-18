import { requireBearerUser } from "@/server/api-auth";
import { apiErrorResponse, readJson } from "@/server/api-errors";
import { transferTeamOwnershipForUser } from "@/server/team-service";

type Context = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: Context) {
    try {
        const user = await requireBearerUser(request);
        const { id } = await params;
        await transferTeamOwnershipForUser(user.id, id, await readJson(request));
        return Response.json({ success: true });
    } catch (error) { return apiErrorResponse(error); }
}
