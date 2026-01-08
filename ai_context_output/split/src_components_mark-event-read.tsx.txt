"use client";

import { useEffect, useRef } from "react";
import { markEventAsRead } from "@/actions/read-actions";

export function MarkEventRead({ eventId }: { eventId: string }) {
    const processed = useRef(false);

    useEffect(() => {
        if (processed.current) return;
        processed.current = true;

        markEventAsRead(eventId).catch(console.error);
    }, [eventId]);

    return null;
}