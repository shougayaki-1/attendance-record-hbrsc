"use client";

import { useEffect, useRef } from "react";
import { markEventAsReadPublic } from "@/actions/public-actions";

export function MarkPublicEventRead({ eventId, memberId }: { eventId: string, memberId: string }) {
    const processed = useRef(false);

    useEffect(() => {
        if (processed.current) return;
        processed.current = true;

        markEventAsReadPublic(eventId, memberId).catch(console.error);
    }, [eventId, memberId]);

    return null;
}