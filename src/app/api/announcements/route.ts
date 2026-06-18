import { requireBearerUser } from "@/server/api-auth";
import { apiErrorResponse, readJson } from "@/server/api-errors";
import { createAnnouncementForUser } from "@/server/announcement-service";

export async function POST(request: Request) {
    try {
        const user = await requireBearerUser(request);
        const result = await createAnnouncementForUser(user.id, await readJson(request));
        return Response.json({ success: true, ...result }, { status: 201 });
    } catch (error) { return apiErrorResponse(error); }
}
