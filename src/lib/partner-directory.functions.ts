import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import type { Database, Json } from "@/integrations/supabase/types";
import {
  directoryFiltersSchema,
  type DirectoryFilters,
  type DirectoryResult,
  type PublicPartner,
} from "@/lib/partner-directory";

export const getPublicPartners = createServerFn({ method: "GET" })
  .inputValidator((v: DirectoryFilters) => directoryFiltersSchema.parse(v))
  .handler(async ({ data }) => {
    const url = process.env["SUPABASE_URL"];
    const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
    if (!url || !key) throw new Error("Annuaire temporairement indisponible.");
    const db = createClient<Database>(url, key, {
      auth: { persistSession: false },
      global: {
        fetch: (input, init) => {
          const h = new Headers(init?.headers);
          if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`)
            h.delete("Authorization");
          h.set("apikey", key);
          return fetch(input, { ...init, headers: h });
        },
      },
    });
    const { data: result, error } = await db.rpc("pn_public_directory_v2", {
      _filters: data as Json,
    });
    if (error) throw new Error("Annuaire temporairement indisponible.");
    const publicData = result as unknown as {
      rows: (PublicPartner & {
        logo_path: string | null;
        cover_path: string | null;
        gallery_paths: string[];
      })[];
      total: number;
    };
    if (!publicData.rows.length) return { rows: [], total: publicData.total } as DirectoryResult;
    // The narrow public RPC authorizes only media belonging to currently visible partners.
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const paths = [
      ...new Set(
        publicData.rows.flatMap((p) =>
          [p.logo_path, ...(data.slug ? [p.cover_path, ...p.gallery_paths] : [])].filter(
            (v): v is string => !!v && v.startsWith(`${p.id}/`),
          ),
        ),
      ),
    ];
    const signed = paths.length
      ? await supabaseAdmin.storage.from("partner-media").createSignedUrls(paths, 3600)
      : { data: [] };
    const urls = new Map(
      (signed.data ?? []).flatMap((v) =>
        v.path && v.signedUrl ? [[v.path, v.signedUrl] as const] : [],
      ),
    );
    return {
      total: publicData.total,
      rows: publicData.rows.map(({ logo_path, cover_path, gallery_paths, ...p }) => ({
        ...p,
        logo_url: logo_path ? (urls.get(logo_path) ?? null) : null,
        cover_url: cover_path ? (urls.get(cover_path) ?? null) : null,
        gallery_urls: gallery_paths.flatMap((path) =>
          urls.get(path) ? [urls.get(path) as string] : [],
        ),
      })),
    } as DirectoryResult;
  });
export const getPublicPartnerCategories = createServerFn({ method: "GET" }).handler(async () => {
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !key) throw new Error("Catégories indisponibles.");
  const db = createClient<Database>(url, key, {
    auth: { persistSession: false },
    global: {
      fetch: (input, init) => {
        const h = new Headers(init?.headers);
        if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`)
          h.delete("Authorization");
        h.set("apikey", key);
        return fetch(input, { ...init, headers: h });
      },
    },
  });
  const { data, error } = await db.rpc("pn_public_categories");
  if (error) throw new Error("Catégories indisponibles.");
  return data as unknown as { id: string; name: string; group_name: string }[];
});
