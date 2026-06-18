export const dynamic = "force-static";

export function GET() {
    return Response.json({
        applinks: {
            apps: [],
            details: [{
                appID: "2Y7P9MQJ4W.jp.setb.attendance.app",
                components: [
                    { "/": "/public/*", comment: "公開出欠" },
                    { "/": "/invite/*", comment: "家族・メンバー招待" },
                    { "/": "/onboarding/*", comment: "連携フロー" },
                    { "/": "/super-admin/*", comment: "Web管理画面" },
                ],
            }],
        },
        webcredentials: { apps: ["2Y7P9MQJ4W.jp.setb.attendance.app"] },
    }, { headers: { "Content-Type": "application/json", "Cache-Control": "public, max-age=3600" } });
}
