"use client";

import Head from "next/head";
import { useEffect, useState } from "react";

// Sentry関連のインポートは必要に応じてコメントアウトまたは有効化
// import * as Sentry from "@sentry/nextjs";

class SentryExampleFrontendError extends Error {
  constructor(message: string | undefined) {
    super(message);
    this.name = "SentryExampleFrontendError";
  }
}

export default function Page() {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const [hasSentError, setHasSentError] = useState(false);
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const [isConnected, setIsConnected] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line no-console
    console.log("Sentry example page loaded");
    setIsConnected(true);
  }, []);

  return (
    <div className="p-8">
      <Head>
        <title>Sentry Example Page</title>
      </Head>
      <main className="space-y-4">
        <h1 className="text-2xl font-bold">Sentry Example Page</h1>
        <button
          type="button"
          className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700"
          onClick={async () => {
            // eslint-disable-next-line no-console
            console.log("User clicked the button, throwing a sample error");
            /* 
            // Sentryテスト用のコード（必要ならコメントアウト解除）
            await Sentry.startSpan(
              {
                name: "Example Frontend/Backend Span",
                op: "test",
              },
              async () => {
                const res = await fetch("/api/sentry-example-api");
                if (!res.ok) {
                  setHasSentError(true);
                }
              },
            );
            */
            throw new SentryExampleFrontendError(
              "This error is raised on the frontend of the example page.",
            );
          }}
        >
          <span>Throw Sample Error</span>
        </button>
      </main>
    </div>
  );
}