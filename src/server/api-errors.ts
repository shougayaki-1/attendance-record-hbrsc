export class ApiError extends Error {
    constructor(
        message: string,
        public readonly status: 401 | 403 | 404 | 422 | 500,
        public readonly fieldErrors?: Record<string, string[]>
    ) {
        super(message);
    }
}

export function apiErrorResponse(error: unknown) {
    if (error instanceof ApiError) {
        return Response.json(
            { error: error.message, fieldErrors: error.fieldErrors },
            { status: error.status }
        );
    }
    console.error("API error", error);
    return Response.json({ error: "処理中にエラーが発生しました" }, { status: 500 });
}

export async function readJson(request: Request): Promise<unknown> {
    try {
        return await request.json();
    } catch {
        throw new ApiError("JSONの形式が正しくありません", 422);
    }
}
