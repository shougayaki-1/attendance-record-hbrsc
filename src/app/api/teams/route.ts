import { requireBearerUser } from "@/server/api-auth";
import { apiErrorResponse, readJson } from "@/server/api-errors";
import { createTeamForUser } from "@/server/team-service";

export async function POST(request: Request) {
    try {
        const user = await requireBearerUser(request);
        const teamId = await createTeamForUser(user.id, await readJson(request));
        return Response.json({ success: true, teamId }, { status: 201 });
    } catch (error) {
        return apiErrorResponse(error);
    }
}
