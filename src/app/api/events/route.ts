import { requireBearerUser } from "@/server/api-auth";
import { apiErrorResponse, readJson } from "@/server/api-errors";
import { createEventForUser } from "@/server/event-service";

export async function POST(request: Request) {
    try {
        const user = await requireBearerUser(request);
        const result = await createEventForUser(user.id, await readJson(request));
        return Response.json({ success: true, ...result }, { status: 201 });
    } catch (error) { return apiErrorResponse(error); }
}
