import { useEffect, useRef, useState } from "react";
import { MapPin } from "lucide-react";
import { partnerCoordinates, type PublicPartner } from "@/lib/partner-directory";
type MapsApi = {
  Map: new (el: HTMLElement, options: object) => any;
  Marker: new (options: object) => any;
  LatLngBounds: new () => any;
  event: { clearInstanceListeners: (v: any) => void };
};
let apiPromise: Promise<MapsApi> | null = null;
function loadMap() {
  if (apiPromise) return apiPromise;
  apiPromise = new Promise((resolve, reject) => {
    const key = import.meta.env["VITE_LOVABLE_CONNECTOR_GOOGLE_MAPS_BROWSER_KEY"];
    if (!key) {
      reject(new Error("Carte non configurée"));
      return;
    }
    const w = window as unknown as { google?: { maps: MapsApi }; odcPartnerMapReady?: () => void };
    if (w.google?.maps) {
      resolve(w.google.maps);
      return;
    }
    w.odcPartnerMapReady = () => {
      if (w.google?.maps) resolve(w.google.maps);
      else reject(new Error("Carte indisponible"));
    };
    const s = document.createElement("script");
    s.src = `https://maps.googleapis.com/maps/api/js?key=${key}&loading=async&callback=odcPartnerMapReady&language=fr&channel=${import.meta.env["VITE_LOVABLE_CONNECTOR_GOOGLE_MAPS_TRACKING_ID"] ?? ""}`;
    s.async = true;
    s.onerror = () => reject(new Error("Carte indisponible"));
    document.head.appendChild(s);
  });
  return apiPromise;
}
export function PartnerMap({
  partners,
  selected,
  onSelect,
}: {
  partners: PublicPartner[];
  selected: string | null;
  onSelect: (id: string) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const map = useRef<any>(null);
  const markers = useRef<Map<string, any>>(new Map());
  const [error, setError] = useState("");
  const [ready, setReady] = useState(false);
  const points = partners.filter((p) => partnerCoordinates(p));
  useEffect(() => {
    setReady(false);
    if (!points.length) return;
    let active = true;
    loadMap()
      .then((api) => {
        if (!active || !ref.current) return;
        map.current = new api.Map(ref.current, {
          zoom: 9,
          center: partnerCoordinates(points[0]),
          clickableIcons: false,
          mapTypeControl: false,
          streetViewControl: false,
        });
        setReady(true);
      })
      .catch(() => {
        if (active) setError("La carte est indisponible. La liste des centres reste accessible.");
      });
    return () => {
      active = false;
      markers.current.forEach((m) => m.setMap(null));
      markers.current.clear();
      map.current = null;
    };
  }, [points.length > 0]);
  useEffect(() => {
    if (!ready || !map.current) return;
    let active = true;
    loadMap().then((api) => {
      if (!active) return;
      markers.current.forEach((m) => {
        api.event.clearInstanceListeners(m);
        m.setMap(null);
      });
      markers.current.clear();
      const bounds = new api.LatLngBounds();
      for (const p of points) {
        const position = partnerCoordinates(p);
        if (!position) continue;
        const marker = new api.Marker({ map: map.current, position, title: p.name });
        marker.addListener("click", () => onSelect(p.id));
        markers.current.set(p.id, marker);
        bounds.extend(position);
      }
      if (points.length > 1) map.current.fitBounds(bounds);
      else if (points[0]) map.current.setCenter(partnerCoordinates(points[0]));
    });
    return () => {
      active = false;
    };
  }, [ready, partners, onSelect]);
  useEffect(() => {
    if (!selected) return;
    const marker = markers.current.get(selected);
    if (marker) {
      map.current?.panTo(marker.getPosition());
      markers.current.forEach((m, id) => m.setOpacity(id === selected ? 1 : 0.6));
    }
  }, [selected, ready, partners]);
  if (!points.length || error)
    return (
      <div className="flex h-[480px] items-center justify-center bg-muted p-8 text-center">
        <div>
          <MapPin className="mx-auto mb-4 size-9 text-brand-green" />
          <p className="max-w-sm text-sm text-muted-foreground">
            {error || "Aucun centre géolocalisé dans cette sélection."}
          </p>
        </div>
      </div>
    );
  return <div ref={ref} className="h-[480px] w-full" aria-label="Carte des centres partenaires" />;
}
