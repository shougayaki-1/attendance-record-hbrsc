import { requireBearerUser } from "@/server/api-auth";
import { apiErrorResponse, readJson } from "@/server/api-errors";
import { updateAttendanceForUser } from "@/server/attendance-service";

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
    try {
        const user = await requireBearerUser(request);
        const { id } = await params;
        const attendance = await updateAttendanceForUser(user.id, id, await readJson(request));
        return Response.json({ success: true, attendance });
    } catch (error) {
        return apiErrorResponse(error);
    }
}
