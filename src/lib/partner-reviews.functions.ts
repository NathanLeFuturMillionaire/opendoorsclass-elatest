import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Database } from "@/integrations/supabase/types";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { partnerStaffAccess } from "@/lib/partners";
import { partnerReviewSchema, reviewCodeSchema, reviewPhotoType, REVIEW_PHOTO_MAX_BYTES, type PartnerReviewSummary } from "@/lib/partner-reviews";

function publicClient() {
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !key) throw new Error("Avis temporairement indisponibles.");
  return createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: (input, init) => {
      const headers = new Headers(init?.headers);
      if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) headers.delete("Authorization");
      headers.set("apikey", key);
      return fetch(input, { ...init, headers });
    } },
  });
}
export const getPartnerReviewContext = createServerFn({ method: "GET" })
  .inputValidator((v: { code: string }) => z.object({ code: reviewCodeSchema }).parse(v))
  .handler(async ({ data }) => {
    const { data: result, error } = await publicClient().rpc("pn_review_context", { _code: data.code });
    if (error) throw new Error("Ce lien est temporairement indisponible.");
    if (!result) return null;
    return z.object({ name: z.string(), slug: z.string() }).parse(result);
  });

export const getPublicPartnerReviews = createServerFn({ method: "GET" })
  .inputValidator((v: { slug: string; page?: number }) => z.object({ slug: z.string().max(200), page: z.number().int().min(0).max(100000).default(0) }).parse(v))
  .handler(async ({ data }) => {
    const { data: result, error } = await publicClient().rpc("pn_public_reviews", { _slug: data.slug, _page: data.page });
    if (error) throw new Error("Les avis n’ont pas pu être chargés.");
    const r = result as unknown as Omit<PartnerReviewSummary, "rows"> & {
      code: string | null; rows: (Omit<PartnerReviewSummary["rows"][number], "photo_url"> & { photo_path: string })[];
    };
    if (!r.rows.length) return { ...r, rows: [] } as PartnerReviewSummary & { code: string | null };
    // The public RPC authorizes only approved portraits of currently public partners.
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: signed } = await supabaseAdmin.storage.from("partner-review-photos").createSignedUrls(r.rows.map(v => v.photo_path), 3600);
    const urls = new Map((signed ?? []).map(v => [v.path, v.signedUrl]));
    return { ...r, rows: r.rows.map(({ photo_path, ...v }) => ({ ...v, photo_url: urls.get(photo_path) ?? null })) };
  });

async function hash(value: string | Uint8Array) {
  const digest = await crypto.subtle.digest("SHA-256", typeof value === "string" ? new TextEncoder().encode(value) : new Uint8Array(value));
  return Array.from(new Uint8Array(digest), v => v.toString(16).padStart(2, "0")).join("");
}
export const submitPartnerReview = createServerFn({ method: "POST" })
  .inputValidator((v: FormData) => {
    if (!(v instanceof FormData)) throw new Error("Formulaire invalide.");
    return v;
  })
  .handler(async ({ data }) => {
    const parsed = partnerReviewSchema.safeParse({
      code: data.get("code"), id: data.get("id"), visitor: data.get("visitor"),
      display_name: data.get("display_name"), rating: Number(data.get("rating")), comment: data.get("comment"),
      would_recommend: data.get("would_recommend") === "true" ? true : data.get("would_recommend") === "false" ? false : undefined,
      consent: data.get("consent") === "true",
    });
    if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Complétez le formulaire." };
    const file = data.get("photo");
    if (!(file instanceof File) || !file.size || file.size > REVIEW_PHOTO_MAX_BYTES) return { ok: false, error: "Ajoutez une photo JPG, PNG ou WebP de 2 Mo maximum." };
    const bytes = new Uint8Array(await file.arrayBuffer());
    const type = reviewPhotoType(bytes);
    if (!type || type !== file.type) return { ok: false, error: "La photo doit être au format JPG, PNG ou WebP." };
    const request = getRequest();
    const origin = request.headers.get("origin");
    if (origin && origin !== new URL(request.url).origin) return { ok: false, error: "Envoi non autorisé." };
    // Never trust a browser-supplied network identifier. Hash the proxy address server-side.
    const ip = request.headers.get("cf-connecting-ip") ?? request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
    const v = parsed.data;
    const visitorHash = await hash(`partner-review:${v.visitor}`);
    const ipHash = await hash(`partner-review-network:${ip}`);
    // Only this validated, rate-limited submission flow can upload into the private bucket.
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: reservation, error } = await supabaseAdmin.rpc("pn_reserve_review", {
      _code: v.code, _id: v.id, _name: v.display_name, _rating: v.rating, _comment: v.comment,
      _recommend: v.would_recommend, _visitor: visitorHash, _ip: ipHash, _photo_hash: await hash(bytes),
    });
    if (error) {
      const message = ["Un avis a déjà été envoyé pour ce centre", "Trop d’envois. Réessayez demain", "Ce lien est indisponible", "Conservez la photo du premier envoi"].find(m => error.message.includes(m));
      return { ok: false, error: message ?? "Votre avis n’a pas pu être enregistré. Réessayez." };
    }
    const reserved = z.object({ done: z.boolean(), path: z.string().optional() }).parse(reservation);
    if (reserved.done) return { ok: true, error: "" };
    if (!reserved.path) return { ok: false, error: "Votre avis n’a pas pu être préparé." };
    const { error: uploadError } = await supabaseAdmin.storage.from("partner-review-photos").upload(reserved.path, bytes, { contentType: type, upsert: true });
    if (uploadError) return { ok: false, error: "La photo n’a pas pu être envoyée. Conservez le formulaire et réessayez." };
    const { error: finishError } = await supabaseAdmin.rpc("pn_finish_review", { _id: v.id, _visitor: visitorHash });
    if (finishError) return { ok: false, error: "La confirmation a échoué. Réessayez sans fermer cette page." };
    return { ok: true, error: "" };
  });

export const getPartnerReviewAdmin = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((v: { partner_id: string; page?: number }) => z.object({ partner_id: z.string().uuid(), page: z.number().int().min(0).default(0) }).parse(v))
  .handler(async ({ context, data }) => {
    const { data: roles, error: roleError } = await context.supabase.from("user_roles").select("role").eq("user_id", context.userId);
    if (roleError || !partnerStaffAccess((roles ?? []).map(v => v.role))) throw new Error("Accès réservé à l’administration.");
    const [links, reviews] = await Promise.all([
      context.supabase.from("partner_review_links").select("code").eq("partner_id", data.partner_id).maybeSingle(),
      context.supabase.from("partner_reviews").select("id,display_name,rating,comment,would_recommend,photo_path,status,created_at", { count: "exact" }).eq("partner_id", data.partner_id).neq("status", "uploading").order("created_at", { ascending: false }).range(data.page * 20, data.page * 20 + 19),
    ]);
    if (links.error || reviews.error) throw new Error("Les avis sont indisponibles.");
    const rows = await Promise.all((reviews.data ?? []).map(async ({ photo_path, ...v }) => {
      const { data: photo } = await context.supabase.storage.from("partner-review-photos").createSignedUrl(photo_path, 3600);
      return { ...v, photo_url: photo?.signedUrl ?? null };
    }));
    return { code: links.data?.code ?? null, rows, total: reviews.count ?? 0 };
  });

export const generatePartnerReviewLink = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((v: { partner_id: string }) => z.object({ partner_id: z.string().uuid() }).parse(v))
  .handler(async ({ context, data }) => {
    const { data: code, error } = await context.supabase.rpc("pn_generate_review_link", { _partner_id: data.partner_id });
    if (error) throw new Error("Impossible de générer le lien de ce partenaire.");
    return { code };
  });
export const moderatePartnerReview = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((v: { id: string; status: "approved" | "rejected" }) => z.object({ id: z.string().uuid(), status: z.enum(["approved", "rejected"]) }).parse(v))
  .handler(async ({ context, data }) => {
    const { error } = await context.supabase.rpc("pn_moderate_review", { _id: data.id, _status: data.status });
    if (error) throw new Error("La décision n’a pas pu être enregistrée.");
    return { ok: true };
  });