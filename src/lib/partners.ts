import { z } from "zod";

export const PARTNER_STATUSES = {
  draft: "Brouillon",
  application_received: "Candidature reçue",
  under_review: "En cours d’examen",
  approved: "Approuvé",
  active: "Actif",
  suspended: "Suspendu",
  rejected: "Refusé",
  terminated: "Terminé",
} as const;
export const PARTNER_MODELS = {
  referral: "Referral Partner",
  educational: "Educational Partner",
  institutional: "Institutional Partner",
  distribution: "Distribution Partner",
  strategic: "Strategic Partner",
} as const;
export const VERIFICATION_LABELS = {
  identity: "Identité vérifiée",
  contact: "Coordonnées vérifiées",
  address: "Adresse vérifiée",
  website: "Site Internet vérifié",
  documents: "Documents reçus et contrôlés",
} as const;
export const CATEGORY_GROUPS = [
  "Centres de langues",
  "Préparation aux examens",
  "Établissements éducatifs",
  "Entreprises et organisations",
] as const;
const clean = (v: string) => v.replace(/[\u2014\u2013\u2011]/g, ", ").trim();
const text = (max: number) => z.string().max(max).transform(clean);
const web = text(500).refine((v) => {
  if (!v) return true;
  try {
    const u = new URL(v);
    return ["http:", "https:"].includes(u.protocol) && !u.username && !u.password;
  } catch {
    return false;
  }
}, "Lien Internet invalide (https:// requis).");
const email = text(254).refine(
  (v) => !v || z.string().email().safeParse(v).success,
  "Adresse e-mail invalide.",
);
const phone = text(40).refine(
  (v) => !v || /^\+?[\d ()\.\-]{6,40}$/.test(v),
  "Numéro de téléphone invalide.",
);
export const partnerDetailsSchema = z
  .object({
    online: z.boolean().default(false),
    in_person: z.boolean().default(false),
    at_home: z.boolean().default(false),
    in_company: z.boolean().default(false),
    gallery_paths: z.array(z.string().max(500)).max(12).default([]),
    email,
    phone,
    whatsapp: phone,
    website: web,
    facebook: web,
    instagram: web,
    linkedin: web,
    neighborhood: text(120),
    address: text(500),
    latitude: z.number().min(-90).max(90).nullable(),
    longitude: z.number().min(-180).max(180).nullable(),
    representative: text(180),
    representative_email: email,
    representative_phone: phone,
    languages: text(500),
    training: text(2000),
    services: text(2000),
    hours: text(1000),
    complementary_terms: text(3000),
    required_documents: text(2000).optional(),
    enrollment_steps: text(2000).optional(),
    monthly_fee: text(120).optional(),
    registration_fee: text(120).optional(),
    fees_note: text(1000).optional(),
  })
  .refine(
    (v) => (v.latitude === null) === (v.longitude === null),
    "Renseignez ensemble latitude et longitude.",
  );
export const verificationSchema = z.object({
  identity: z.boolean(),
  contact: z.boolean(),
  address: z.boolean(),
  website: z.boolean(),
  documents: z.boolean(),
  notes: text(3000),
});
export const partnerSchema = z
  .object({
    id: z.string().uuid(),
    name: text(180).refine((v) => v.length >= 2, "Indiquez le nom officiel."),
    slug: z
      .string()
      .max(200)
      .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Adresse de fiche invalide."),
    commercial_name: text(180),
    short_description: text(350),
    description: text(12000),
    country: text(100),
    city: text(100),
    status: z.enum([
      "draft",
      "application_received",
      "under_review",
      "approved",
      "active",
      "suspended",
      "rejected",
      "terminated",
    ]),
    partnership_model: z.enum([
      "referral",
      "educational",
      "institutional",
      "distribution",
      "strategic",
    ]),
    details: partnerDetailsSchema,
    internal_notes: text(5000),
    joined_on: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .nullable(),
    logo_path: z.string().max(500).nullable(),
    cover_path: z.string().max(500).nullable(),
    public_visible: z.boolean(),
    featured: z.boolean(),
    sort_order: z.number().int().min(0).max(10000),
    verification: verificationSchema,
    verified: z.boolean(),
    archived_at: z.string().datetime().nullable(),
  })
  .superRefine((v, ctx) => {
    if (v.public_visible && (v.status !== "active" || v.archived_at))
      ctx.addIssue({
        code: "custom",
        message: "Seul un partenaire actif peut être présenté publiquement.",
      });
    if (v.featured && !v.public_visible)
      ctx.addIssue({
        code: "custom",
        message: "Activez la présentation publique avant la mise en avant.",
      });
    if (v.verified && !isPartnerVerified(v.verification))
      ctx.addIssue({
        code: "custom",
        message: "Complétez les cinq vérifications avant de confirmer le badge.",
      });
    for (const path of [v.logo_path, v.cover_path, ...v.details.gallery_paths])
      if (path && !path.startsWith(`${v.id}/`))
        ctx.addIssue({ code: "custom", message: "Ce média n’appartient pas à cette fiche." });
  });
export type PartnerInput = z.infer<typeof partnerSchema>;
export type PartnerDetails = z.infer<typeof partnerDetailsSchema>;
export type PartnerRecord = PartnerInput & {
  version: number;
  created_at: string;
  updated_at: string;
  verified_at: string | null;
  logo_url: string | null;
  cover_url: string | null;
  category_ids: string[];
};
export type PartnerCategory = { id: string; name: string; group_name: string; is_active: boolean };
export function isPartnerVerified(v: z.infer<typeof verificationSchema>) {
  return v.identity && v.contact && v.address && v.website && v.documents;
}
export function isPartnerPublic(
  v: Pick<PartnerInput, "status" | "public_visible" | "archived_at">,
) {
  return v.status === "active" && v.public_visible && !v.archived_at;
}
export function partnerStaffAccess(roles: string[]) {
  return roles.some((v) => v === "owner" || v === "admin");
}
export function partnerSlug(name: string) {
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}
export function emptyPartner(id: string): PartnerInput {
  return {
    id,
    name: "",
    slug: "",
    commercial_name: "",
    short_description: "",
    description: "",
    country: "",
    city: "",
    status: "draft",
    partnership_model: "educational",
    details: {
      gallery_paths: [],
      online: false,
      in_person: false,
      at_home: false,
      in_company: false,
      email: "",
      phone: "",
      whatsapp: "",
      website: "",
      facebook: "",
      instagram: "",
      linkedin: "",
      neighborhood: "",
      address: "",
      latitude: null,
      longitude: null,
      representative: "",
      representative_email: "",
      representative_phone: "",
      languages: "",
      training: "",
      services: "",
      hours: "",
      complementary_terms: "",
      required_documents: "",
      enrollment_steps: "",
      monthly_fee: "",
      registration_fee: "",
      fees_note: "",
    },
    internal_notes: "",
    joined_on: null,
    logo_path: null,
    cover_path: null,
    public_visible: false,
    featured: false,
    sort_order: 0,
    verification: {
      identity: false,
      contact: false,
      address: false,
      website: false,
      documents: false,
      notes: "",
    },
    verified: false,
    archived_at: null,
  };
}
export const partnerListSchema = z.object({
  search: text(100).default(""),
  status: z.string().default("all"),
  category: z.string().default("all"),
  country: text(100).default(""),
  archived: z.boolean().default(false),
  page: z.number().int().min(0).max(100000).default(0),
});
