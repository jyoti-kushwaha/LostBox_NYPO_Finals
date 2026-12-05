"use client";

import "leaflet/dist/leaflet.css";
import type { LeafletMouseEvent, Map as LeafletMap, Marker } from "leaflet";
import { useEffect, useRef, useState } from "react";
import { LoaderCircle, LocateFixed, Trash2 } from "lucide-react";

export interface Pin {
  lat: number;
  lng: number;
}

type Leaflet = typeof import("leaflet");

function parseCenter(value: string | undefined): Pin | null {
  const [lat, lng] = (value ?? "").split(",").map(Number);
  return Number.isFinite(lat) && Number.isFinite(lng) && value ? { lat, lng } : null;
}

/** Where the map opens before anyone drops a pin. Override with NEXT_PUBLIC_MAP_CENTER="lat,lng". */
const DEFAULT_CENTER: Pin = parseCenter(process.env.NEXT_PUBLIC_MAP_CENTER) ?? { lat: 28.6139, lng: 77.209 };

const round = (n: number) => Math.round(n * 1e6) / 1e6;

function pinIcon(L: Leaflet) {
  return L.divIcon({ className: "map-pin", html: "<span></span>", iconSize: [28, 28], iconAnchor: [14, 28] });
}

function useLeafletMap(
  container: React.RefObject<HTMLDivElement | null>,
  initial: Pin | null,
  interactive: boolean,
  onPick: (pin: Pin) => void,
) {
  const [map, setMap] = useState<{ L: Leaflet; map: LeafletMap } | null>(null);
  const initialRef = useRef(initial);
  const onPickRef = useRef(onPick);

  useEffect(() => {
    onPickRef.current = onPick;
  }, [onPick]);

  useEffect(() => {
    let cancelled = false;
    let created: LeafletMap | null = null;
    void import("leaflet").then((L) => {
      if (cancelled || !container.current) return;
      const start = initialRef.current ?? DEFAULT_CENTER;
      created = L.map(container.current, {
        center: [start.lat, start.lng],
        zoom: initialRef.current ? 17 : 13,
        scrollWheelZoom: false,
      });
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
        referrerPolicy: "strict-origin-when-cross-origin",
      }).addTo(created);
      if (interactive) {
        created.on("click", (event: LeafletMouseEvent) =>
          onPickRef.current({ lat: round(event.latlng.lat), lng: round(event.latlng.lng) }),
        );
      }
      setMap({ L, map: created });
    });
    return () => {
      cancelled = true;
      created?.remove();
    };
  }, [container, interactive]);

  return map;
}

function useMarker(
  leaflet: { L: Leaflet; map: LeafletMap } | null,
  pin: Pin | null,
  draggable: boolean,
  onMove: (pin: Pin) => void,
) {
  const marker = useRef<Marker | null>(null);
  const onMoveRef = useRef(onMove);

  useEffect(() => {
    onMoveRef.current = onMove;
  }, [onMove]);

  useEffect(() => {
    if (!leaflet) return;
    if (!pin) {
      marker.current?.remove();
      marker.current = null;
      return;
    }
    if (marker.current) {
      marker.current.setLatLng([pin.lat, pin.lng]);
      return;
    }
    const created = leaflet.L.marker([pin.lat, pin.lng], {
      icon: pinIcon(leaflet.L),
      draggable,
      keyboard: draggable,
      title: "Map pin",
    }).addTo(leaflet.map);
    if (draggable) {
      created.on("dragend", () => {
        const at = created.getLatLng();
        onMoveRef.current({ lat: round(at.lat), lng: round(at.lng) });
      });
    }
    marker.current = created;
  }, [leaflet, pin, draggable]);

  useEffect(() => () => {
    marker.current?.remove();
    marker.current = null;
  }, [leaflet]);
}

/** Map for dropping an optional pin while posting. */
export function PinPicker({ value, onChange }: { value: Pin | null; onChange: (pin: Pin | null) => void }) {
  const container = useRef<HTMLDivElement>(null);
  const leaflet = useLeafletMap(container, value, true, onChange);
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);
  useMarker(leaflet, value, true, onChange);

  const useMyLocation = () => {
    if (!("geolocation" in navigator)) {
      setGeoError("This browser can't share your location. Tap the map instead.");
      return;
    }
    setLocating(true);
    setGeoError(null);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const pin = { lat: round(position.coords.latitude), lng: round(position.coords.longitude) };
        onChange(pin);
        leaflet?.map.setView([pin.lat, pin.lng], 17);
        setLocating(false);
      },
      (error) => {
        setGeoError(
          error.code === error.PERMISSION_DENIED
            ? "Location permission was blocked. Tap the map to drop the pin instead."
            : "Couldn't find your location. Tap the map to drop the pin instead.",
        );
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  };

  return (
    <div className="animate-pop space-y-3">
      <div
        ref={container}
        className="isolate h-64 overflow-hidden rounded-xl border border-line bg-surface-2 sm:h-72"
        role="application"
        aria-label="Map. Tap or click to drop a pin where the item was."
      />
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={useMyLocation} className="btn btn-quiet min-h-10 text-sm" disabled={locating}>
          {locating ? <LoaderCircle className="size-4 animate-spin" aria-hidden /> : <LocateFixed className="size-4" aria-hidden />}
          Use my location
        </button>
        {value ? (
          <button type="button" onClick={() => onChange(null)} className="btn min-h-10 text-sm text-ink-2 hover:text-ink">
            <Trash2 className="size-4" aria-hidden />
            Remove pin
          </button>
        ) : (
          <span className="text-sm text-muted">Tap the map to drop a pin. Drag it to adjust.</span>
        )}
      </div>
      {geoError ? <p className="text-sm text-lost-ink">{geoError}</p> : null}
    </div>
  );
}

/** Read-only map showing where an item was lost or found. */
export function PinMap({ pin, label }: { pin: Pin; label: string }) {
  const container = useRef<HTMLDivElement>(null);
  const leaflet = useLeafletMap(container, pin, false, () => undefined);
  useMarker(leaflet, pin, false, () => undefined);
  return (
    <div
      ref={container}
      className="isolate h-56 overflow-hidden rounded-2xl border border-line bg-surface-2"
      role="img"
      aria-label={label}
    />
  );
}
