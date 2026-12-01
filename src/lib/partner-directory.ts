import { z } from "zod";
export const directoryFiltersSchema = z
  .object({
    search: z.string().max(100).default(""),
    country: z.string().max(100).default(""),
    city: z.string().max(100).default(""),
    neighborhood: z.string().max(100).default(""),
    language: z.string().max(100).default(""),
    category: z.string().max(100).default(""),
    mode: z.enum(["", "online", "in_person", "at_home", "in_company"]).default(""),
    verified: z.boolean().default(false),
    featured: z.boolean().default(false),
    page: z.number().int().min(0).max(100000).default(0),
    latitude: z.number().min(-90).max(90).optional(),
    longitude: z.number().min(-180).max(180).optional(),
    slug: z
      .string()
      .max(200)
      .regex(/^[a-z0-9-]*$/)
      .default(""),
  })
  .refine(
    (v) => (v.latitude === undefined) === (v.longitude === undefined),
    "Coordonnées incomplètes.",
  );
export type DirectoryFilters = z.input<typeof directoryFiltersSchema>;
export type PublicPartner = {
  id: string;
  slug: string;
  name: string;
  commercial_name: string;
  short_description: string;
  description: string;
  country: string;
  city: string;
  verified: boolean;
  featured: boolean;
  logo_url: string | null;
  cover_url: string | null;
  gallery_urls: string[];
  distance_km: number | null;
  categories: { id: string; name: string; group_name: string }[];
  details: {
    email: string | null;
    phone: string | null;
    whatsapp: string | null;
    website: string | null;
    facebook: string | null;
    instagram: string | null;
    linkedin: string | null;
    address: string | null;
    neighborhood: string | null;
    latitude: number | null;
    longitude: number | null;
    languages: string | null;
    training: string | null;
    services: string | null;
    hours: string | null;
    required_documents?: string | null;
    enrollment_steps?: string | null;
    monthly_fee?: string | null;
    registration_fee?: string | null;
    fees_note?: string | null;
    online: boolean;
    in_person: boolean;
    at_home?: boolean;
    in_company?: boolean;
  };
};
export type DirectoryResult = { rows: PublicPartner[]; total: number };
export function safePartnerUrl(value: string | null | undefined) {
  if (!value) return null;
  try {
    const u = new URL(value);
    return ["https:", "http:"].includes(u.protocol) && !u.username && !u.password ? u.href : null;
  } catch {
    return null;
  }
}
export function partnerPhone(value: string | null | undefined) {
  if (!value || !/^\+?[\d ()\.\-]{6,40}$/.test(value)) return null;
  return value.replace(/[^+\d]/g, "");
}
export function partnerCoordinates(p: PublicPartner) {
  const { latitude, longitude } = p.details;
  return typeof latitude === "number" &&
    typeof longitude === "number" &&
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    Math.abs(latitude) <= 90 &&
    Math.abs(longitude) <= 180
    ? { lat: latitude, lng: longitude }
    : null;
}
export function distanceKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const rad = (n: number) => (n * Math.PI) / 180;
  return (
    6371 *
    2 *
    Math.asin(
      Math.sqrt(
        Math.min(
          1,
          Math.sin(rad(b.lat - a.lat) / 2) ** 2 +
            Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2,
        ),
      ),
    )
  );
}
export const directoryMeta = (title: string, description: string) => [
  { title },
  { name: "description", content: description },
  { property: "og:title", content: title },
  { property: "og:description", content: description },
  { property: "og:type", content: "website" },
  { name: "twitter:card", content: "summary_large_image" },
];
