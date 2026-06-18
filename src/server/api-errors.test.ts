import { describe, expect, it } from "vitest";
import { ApiError, apiErrorResponse, readJson } from "./api-errors";

describe("API error contract", () => {
    it("maps validation errors to 422 JSON", async () => {
        const response = apiErrorResponse(new ApiError("入力エラー", 422, { name: ["必須です"] }));
        expect(response.status).toBe(422);
        await expect(response.json()).resolves.toEqual({
            error: "入力エラー",
            fieldErrors: { name: ["必須です"] },
        });
    });

    it("rejects malformed JSON as 422", async () => {
        const request = new Request("https://example.test/api", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: "{broken",
        });
        await expect(readJson(request)).rejects.toMatchObject({
            status: 422,
            message: "JSONの形式が正しくありません",
        });
    });
});
