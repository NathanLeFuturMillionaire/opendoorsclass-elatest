import { z } from "zod";

export const REVIEW_PHOTO_MAX_BYTES = 2 * 1024 * 1024;
export const reviewCodeSchema = z.string().regex(/^[a-f0-9]{12}$/);
export const partnerReviewSchema = z.object({
  code: reviewCodeSchema,
  id: z.string().uuid(),
  visitor: z.string().uuid(),
  display_name: z.string().trim().min(2, "Indiquez votre prénom.").max(80).transform(v => v.replace(/[\u2014\u2013\u2011]/g, ", ")),
  rating: z.number().int().min(1, "Choisissez une note.").max(5),
  comment: z.string().trim().min(10, "Écrivez au moins 10 caractères.").max(2000).transform(v => v.replace(/[\u2014\u2013\u2011]/g, ", ")),
  would_recommend: z.boolean(),
  consent: z.literal(true, { message: "Votre accord de publication est nécessaire." }),
});
export function reviewPhotoType(bytes: Uint8Array): "image/jpeg" | "image/png" | "image/webp" | null {
  if (bytes.length < 12 || bytes.length > REVIEW_PHOTO_MAX_BYTES) return null;
  if (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) return "image/jpeg";
  if ([137, 80, 78, 71, 13, 10, 26, 10].every((n, i) => bytes[i] === n)) return "image/png";
  if (String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" && String.fromCharCode(...bytes.slice(8, 12)) === "WEBP") return "image/webp";
  return null;
}
export type PartnerReview = {
  id: string; display_name: string; rating: number; comment: string;
  would_recommend: boolean; created_at: string; photo_url: string | null;
};
export type PartnerReviewSummary = {
  total: number; average: number; recommendation_percent: number; rows: PartnerReview[];
};