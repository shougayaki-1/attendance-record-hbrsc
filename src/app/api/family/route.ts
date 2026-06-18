import { requireBearerUser } from "@/server/api-auth";
import { apiErrorResponse, readJson } from "@/server/api-errors";
import { createFamilyForUser, deleteFamilyForUser, getFamilyForUser, mutateFamilyForUser } from "@/server/family-service";

export async function GET(request: Request) {
    try { return Response.json({ family: await getFamilyForUser((await requireBearerUser(request)).id) }); }
    catch (error) { return apiErrorResponse(error); }
}
export async function POST(request: Request) {
    try { return Response.json({ success: true, family: await createFamilyForUser((await requireBearerUser(request)).id) }); }
    catch (error) { return apiErrorResponse(error); }
}
export async function PATCH(request: Request) {
    try { return Response.json(await mutateFamilyForUser((await requireBearerUser(request)).id, await readJson(request))); }
    catch (error) { return apiErrorResponse(error); }
}
export async function DELETE(request: Request) {
    try { return Response.json(await deleteFamilyForUser((await requireBearerUser(request)).id)); }
    catch (error) { return apiErrorResponse(error); }
}
