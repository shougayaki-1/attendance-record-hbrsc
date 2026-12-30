"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import type { LocationValue } from "./location-picker";
import { Button } from "@/components/ui/button";
import { MapPin, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

export type { LocationValue } from "./location-picker";

const MapDialog = dynamic(() => import("./location-picker").then((mod) => mod.LocationPickerDialog), {
    ssr: false,
    loading: () => <p role="status" className="text-sm py-2 text-muted-foreground">地図を読み込み中…</p>,
});

const MapPreview = dynamic(() => import("./location-picker").then((mod) => mod.LocationMapPreview), {
    ssr: false,
    loading: () => <p role="status" className="flex gap-2 text-sm text-muted-foreground"><Loader2 className="w-4 h-4 animate-spin" />地図を読み込み中…</p>,
});

export function LocationPickerDialog(props: {
    value: LocationValue;
    onChange: (value: LocationValue) => void;
    open: boolean;
    onOpenChange: (open: boolean) => void;
}) {
    return props.open ? <MapDialog {...props} /> : null;
}

export function LocationMapPreview({ value, className }: {
    value: Pick<LocationValue, "name" | "latitude" | "longitude" | "url">;
    className?: string;
}) {
    const [open, setOpen] = useState(false);
    if (typeof value.latitude !== 'number' || typeof value.longitude !== 'number') return null;
    const externalUrl = value.url || `https://www.google.com/maps/search/?api=1&query=${value.latitude},${value.longitude}`;
    return <div className={cn("space-y-2", className)}>
        {open ? <MapPreview value={value} /> : <div className="flex flex-wrap gap-3 items-center">
            <Button variant="outline" size="sm" type="button" onClick={() => setOpen(true)}>
                <MapPin className="h-4 w-4 mr-1" />地図を表示
            </Button>
            <a href={externalUrl} target="_blank" rel="noopener noreferrer" className="text-sm text-primary underline">外部地図で開く</a>
        </div>}
    </div>;
}
