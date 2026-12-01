import { supabase } from "@/integrations/supabase/client";

export type PartnerEventType =
  | "profile_view"
  | "whatsapp"
  | "phone"
  | "email"
  | "website"
  | "directions"
  | "social";

export const PARTNER_EVENT_LABELS: Record<PartnerEventType, string> = {
  profile_view: "Vues de fiche",
  whatsapp: "WhatsApp",
  phone: "Appels",
  email: "E-mails",
  website: "Site web",
  directions: "Itinéraires",
  social: "Réseaux sociaux",
};

function visitorKey(): string {
  try {
    const k = "odc-pn-visitor";
    let v = sessionStorage.getItem(k);
    if (!v) {
      v = crypto.randomUUID();
      sessionStorage.setItem(k, v);
    }
    return v;
  } catch {
    return crypto.randomUUID();
  }
}

/** Records a real visitor action on a public partner profile. Never blocks navigation. */
export function trackPartnerEvent(partnerId: string, type: PartnerEventType) {
  if (typeof window === "undefined") return;
  void supabase
    .rpc("pn_track_event", { _partner_id: partnerId, _event_type: type, _visitor_key: visitorKey() })
    .then(() => undefined, () => undefined);
}
