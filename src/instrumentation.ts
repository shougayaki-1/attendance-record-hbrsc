// import * as Sentry from "@sentry/nextjs";

export async function register() {
  /*
  if (process.env.NEXT_RUNTIME === "nodejs") {
    await import("../sentry.server.config");
  }

  if (process.env.NEXT_RUNTIME === "edge") {
    await import("../sentry.edge.config");
  }
  */
}

// export const onRequestError = Sentry.captureRequestError;
// 代わりのダミー関数をエクスポートしておく（ビルドエラー回避）
export const onRequestError = async (err: any, request: any, context: any) => {
  console.error("Request Error:", err);
};