"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import maplibregl, { Map as MapLibreMap, Marker } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { MapPin, Search, LocateFixed, Loader2 } from "lucide-react";
import { env } from "@/env";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogFooter,
} from "@/components/ui/dialog";

/**
 * プロバイダー非依存の共通位置情報契約。
 * iOS (MapKit) / Web (MapLibre) / 将来の Android で同じ座標を共有する。
 */
export type LocationValue = {
    name: string;
    address: string;
    latitude: number | null;
    longitude: number | null;
    url: string;
};

export const EMPTY_LOCATION: LocationValue = {
    name: "",
    address: "",
    latitude: null,
    longitude: null,
    url: "",
};

export function hasCoordinate(value: Pick<LocationValue, "latitude" | "longitude">): boolean {
    return typeof value.latitude === "number" && typeof value.longitude === "number";
}

const MAPTILER_KEY = env.NEXT_PUBLIC_MAPTILER_KEY;
// 東京駅付近をデフォルト中心に。
const DEFAULT_CENTER: [number, number] = [139.767, 35.681];

/** MapTiler キーがあれば MapTiler、なければ OSM ラスタにフォールバック。 */
function mapStyle(): maplibregl.StyleSpecification | string {
    if (MAPTILER_KEY) {
        return `https://api.maptiler.com/maps/streets-v2/style.json?key=${MAPTILER_KEY}`;
    }
    return {
        version: 8,
        sources: {
            osm: {
                type: "raster",
                tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"],
                tileSize: 256,
                attribution: "© OpenStreetMap contributors",
            },
        },
        layers: [{ id: "osm", type: "raster", source: "osm" }],
    };
}

type GeocodeHit = { name: string; address: string; latitude: number; longitude: number };

async function forwardGeocode(query: string): Promise<GeocodeHit[]> {
    const q = query.trim();
    if (!q) return [];
    try {
        if (MAPTILER_KEY) {
            const url = `https://api.maptiler.com/geocoding/${encodeURIComponent(q)}.json?key=${MAPTILER_KEY}&language=ja&limit=5`;
            const res = await fetch(url);
            if (!res.ok) return [];
            const json = await res.json();
            return (json.features ?? []).map((f: { text?: string; place_name?: string; center: [number, number] }) => ({
                name: f.text ?? f.place_name ?? q,
                address: f.place_name ?? "",
                longitude: f.center[0],
                latitude: f.center[1],
            }));
        }
        const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(q)}&format=jsonv2&addressdetails=1&limit=5&accept-language=ja`;
        const res = await fetch(url, { headers: { "Accept-Language": "ja" } });
        if (!res.ok) return [];
        const json = await res.json();
        return (json ?? []).map((f: { name?: string; display_name: string; lat: string; lon: string }) => ({
            name: f.name || f.display_name.split(",")[0],
            address: f.display_name,
            latitude: parseFloat(f.lat),
            longitude: parseFloat(f.lon),
        }));
    } catch {
        return [];
    }
}

async function reverseGeocode(lat: number, lng: number): Promise<{ name: string; address: string } | null> {
    try {
        if (MAPTILER_KEY) {
            const url = `https://api.maptiler.com/geocoding/${lng},${lat}.json?key=${MAPTILER_KEY}&language=ja&limit=1`;
            const res = await fetch(url);
            if (!res.ok) return null;
            const json = await res.json();
            const f = json.features?.[0];
            if (!f) return null;
            return { name: f.text ?? "", address: f.place_name ?? "" };
        }
        const url = `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=jsonv2&accept-language=ja`;
        const res = await fetch(url, { headers: { "Accept-Language": "ja" } });
        if (!res.ok) return null;
        const json = await res.json();
        if (!json?.display_name) return null;
        return { name: json.name || json.display_name.split(",")[0], address: json.display_name };
    } catch {
        return null;
    }
}

type Props = {
    value: LocationValue;
    onChange: (value: LocationValue) => void;
    open: boolean;
    onOpenChange: (open: boolean) => void;
};

export function LocationPickerDialog({ value, onChange, open, onOpenChange }: Props) {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const mapRef = useRef<MapLibreMap | null>(null);
    const markerRef = useRef<Marker | null>(null);

    const [draft, setDraft] = useState<LocationValue>(value);
    const [query, setQuery] = useState("");
    const [results, setResults] = useState<GeocodeHit[]>([]);
    const [searching, setSearching] = useState(false);
    const [geoError, setGeoError] = useState<string | null>(null);

    // ダイアログを開くたびに親の値で初期化。
    useEffect(() => {
        if (open) {
            setDraft(value);
            setQuery("");
            setResults([]);
            setGeoError(null);
        }
    }, [open, value]);

    // placeMarker -> applyCoordinate -> placeMarker の循環を避けるため ref 経由で呼ぶ。
    const applyCoordinateRef = useRef<(lat: number, lng: number) => void>(() => {});

    const placeMarker = useCallback((lng: number, lat: number) => {
        const map = mapRef.current;
        if (!map) return;
        if (!markerRef.current) {
            markerRef.current = new maplibregl.Marker({ draggable: true, color: "#2563eb" })
                .setLngLat([lng, lat])
                .addTo(map);
            markerRef.current.on("dragend", () => {
                const ll = markerRef.current!.getLngLat();
                applyCoordinateRef.current(ll.lat, ll.lng);
            });
        } else {
            markerRef.current.setLngLat([lng, lat]);
        }
    }, []);

    // 座標確定時: マーカー移動 + 逆ジオコーディングで住所/名称を補完。
    const applyCoordinate = useCallback(async (lat: number, lng: number) => {
        placeMarker(lng, lat);
        setDraft(prev => ({ ...prev, latitude: lat, longitude: lng }));
        const geo = await reverseGeocode(lat, lng);
        if (geo) {
            setDraft(prev => ({
                ...prev,
                latitude: lat,
                longitude: lng,
                address: geo.address || prev.address,
                name: prev.name || geo.name,
            }));
        }
    }, [placeMarker]);

    applyCoordinateRef.current = applyCoordinate;

    // マップ初期化 (ダイアログが開いている間だけ)。
    useEffect(() => {
        if (!open || !containerRef.current || mapRef.current) return;
        const start: [number, number] = hasCoordinate(value)
            ? [value.longitude as number, value.latitude as number]
            : DEFAULT_CENTER;
        const map = new maplibregl.Map({
            container: containerRef.current,
            style: mapStyle(),
            center: start,
            zoom: hasCoordinate(value) ? 15 : 10,
        });
        map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");
        const geolocate = new maplibregl.GeolocateControl({
            positionOptions: { enableHighAccuracy: true },
            trackUserLocation: false,
        });
        map.addControl(geolocate, "top-right");
        geolocate.on("geolocate", (e: GeolocationPosition) => {
            applyCoordinate(e.coords.latitude, e.coords.longitude);
        });
        geolocate.on("error", () => {
            setGeoError("現在地を取得できませんでした。地図のタップや検索で指定してください。");
        });
        map.on("click", (e) => {
            applyCoordinate(e.lngLat.lat, e.lngLat.lng);
        });
        map.on("load", () => {
            if (hasCoordinate(value)) {
                placeMarker(value.longitude as number, value.latitude as number);
            }
        });
        mapRef.current = map;

        return () => {
            map.remove();
            mapRef.current = null;
            markerRef.current = null;
        };
    }, [open, value, applyCoordinate, placeMarker]);

    const runSearch = useCallback(async () => {
        if (!query.trim()) return;
        setSearching(true);
        setResults(await forwardGeocode(query));
        setSearching(false);
    }, [query]);

    const selectResult = (hit: GeocodeHit) => {
        setDraft(prev => ({
            ...prev,
            name: hit.name || prev.name,
            address: hit.address,
            latitude: hit.latitude,
            longitude: hit.longitude,
        }));
        setResults([]);
        const map = mapRef.current;
        if (map) {
            map.flyTo({ center: [hit.longitude, hit.latitude], zoom: 15 });
            placeMarker(hit.longitude, hit.latitude);
        }
    };

    const confirm = () => {
        onChange(draft);
        onOpenChange(false);
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-w-lg p-0 gap-0 overflow-hidden">
                <DialogHeader className="p-4 pb-2">
                    <DialogTitle className="flex items-center gap-2 text-base">
                        <MapPin className="h-4 w-4 text-primary" /> 場所を選択
                    </DialogTitle>
                </DialogHeader>

                <div className="px-4 pb-2">
                    <div className="relative">
                        <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
                        <Input
                            value={query}
                            onChange={(e) => setQuery(e.target.value)}
                            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); runSearch(); } }}
                            placeholder="施設名・住所で検索"
                            className="pl-8 pr-10 h-10 rounded-lg"
                        />
                        <button
                            type="button"
                            onClick={runSearch}
                            className="absolute right-1.5 top-1.5 h-7 px-2 rounded-md text-xs text-primary hover:bg-primary/10"
                        >
                            {searching ? <Loader2 className="h-4 w-4 animate-spin" /> : "検索"}
                        </button>
                    </div>
                    {results.length > 0 && (
                        <div className="mt-1 max-h-40 overflow-auto rounded-lg border bg-white shadow-sm">
                            {results.map((hit, i) => (
                                <button
                                    key={i}
                                    type="button"
                                    onClick={() => selectResult(hit)}
                                    className="block w-full text-left px-3 py-2 hover:bg-slate-50 border-b last:border-0"
                                >
                                    <div className="text-sm font-medium truncate">{hit.name}</div>
                                    <div className="text-xs text-slate-500 truncate">{hit.address}</div>
                                </button>
                            ))}
                        </div>
                    )}
                </div>

                <div className="relative">
                    <div ref={containerRef} className="h-64 w-full bg-slate-100" />
                    <div className="pointer-events-none absolute bottom-2 left-1/2 -translate-x-1/2 rounded-full bg-black/55 px-3 py-1 text-[11px] text-white">
                        地図をタップ／ピンをドラッグで指定
                    </div>
                </div>

                {geoError && (
                    <p className="px-4 pt-2 text-xs text-amber-600 flex items-center gap-1">
                        <LocateFixed className="h-3 w-3" /> {geoError}
                    </p>
                )}

                <div className="px-4 py-3 space-y-2">
                    <Input
                        value={draft.name}
                        onChange={(e) => setDraft(prev => ({ ...prev, name: e.target.value }))}
                        placeholder="場所の名称"
                        className="h-9 rounded-lg text-sm"
                    />
                    <Input
                        value={draft.address}
                        onChange={(e) => setDraft(prev => ({ ...prev, address: e.target.value }))}
                        placeholder="住所"
                        className="h-9 rounded-lg text-sm"
                    />
                    {hasCoordinate(draft) && (
                        <p className="text-[11px] text-slate-400">
                            緯度 {draft.latitude!.toFixed(6)} / 経度 {draft.longitude!.toFixed(6)}
                        </p>
                    )}
                </div>

                <DialogFooter className="px-4 pb-4 gap-2 sm:gap-2">
                    <Button type="button" variant="outline" onClick={() => onOpenChange(false)} className="rounded-lg">
                        キャンセル
                    </Button>
                    <Button type="button" onClick={confirm} className="rounded-lg">
                        この場所に決定
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}

/** イベント詳細などで使う読み取り専用の地図プレビュー + 外部地図リンク。 */
export function LocationMapPreview({
    value,
    className,
}: {
    value: Pick<LocationValue, "name" | "latitude" | "longitude" | "url">;
    className?: string;
}) {
    const containerRef = useRef<HTMLDivElement | null>(null);

    useEffect(() => {
        if (!containerRef.current || !hasCoordinate(value)) return;
        const map = new maplibregl.Map({
            container: containerRef.current,
            style: mapStyle(),
            center: [value.longitude as number, value.latitude as number],
            zoom: 15,
            interactive: false,
            attributionControl: false,
        });
        const marker = new maplibregl.Marker({ color: "#2563eb" })
            .setLngLat([value.longitude as number, value.latitude as number])
            .addTo(map);
        return () => { marker.remove(); map.remove(); };
    }, [value]);

    if (!hasCoordinate(value)) return null;

    const externalUrl = value.url
        || `https://www.google.com/maps/search/?api=1&query=${value.latitude},${value.longitude}`;

    return (
        <div className={cn("space-y-2", className)}>
            <div ref={containerRef} className="h-40 w-full overflow-hidden rounded-xl border" />
            <a
                href={externalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
            >
                <MapPin className="h-3.5 w-3.5" /> 地図で開く
            </a>
        </div>
    );
}
