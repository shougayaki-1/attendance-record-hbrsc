"use client";

import { useEffect, useRef } from "react";
import { markPublicEventAsRead } from "@/actions/public-actions";

export function MarkPublicEventRead({ token }: { token: string }) {
    const processed = useRef(false);

    useEffect(() => {
        if (processed.current) return;
        processed.current = true;

        markPublicEventAsRead(token).catch(console.error);
    }, [token]);

    return null;
}