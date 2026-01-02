"use client";

import * as Sentry from "@sentry/nextjs";
import Head from "next/head";
import { useEffect, useState } from "react";

class SentryExampleFrontendError extends Error {
  constructor(message: string | undefined) {
    super(message);
    this.name = "SentryExampleFrontendError";
  }
}

export default function Page() {
  const [hasSentError, setHasSentError] = useState(false);
  const [isConnected, setIsConnected] = useState(true);

  useEffect(() => {
    // ★修正: Sentry.logger.info -> console.log
    console.log("Sentry example page loaded");
    setIsConnected(true);
  }, []);

  return (
    <div>
      <Head>
        <title>sentry-example-page</title>
      </Head>
      <main>
        <h1>sentry-example-page</h1>
        <button
          type="button"
          onClick={async () => {
            // ★修正: Sentry.logger.info -> console.log
            console.log("User clicked the button, throwing a sample error");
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