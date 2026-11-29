import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { CommunityReader } from "./rw-community";

export type PublicCommunityReader = CommunityReader & { photo_url: string | null };
const readerSchema = z.object({
  rank: z.number(), id: z.string().uuid(), display_name: z.string(), level: z.string(),
  validated: z.number(), average: z.number().nullable(), active_weeks: z.number(), progress: z.number(),
});

/** Public, no-input. A narrow SQL RPC authorizes every returned portrait and statistic. */
export const getRwCommunity = createServerFn({ method: "GET" }).handler(async (): Promise<PublicCommunityReader[]> => {
  const url = process.env['SUPABASE_URL'];
  const key = process.env['SUPABASE_PUBLISHABLE_KEY'];
  if (!url || !key) return [];
  const db = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: (input, init) => {
      const headers = new Headers(init?.headers);
      if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) headers.delete("Authorization");
      headers.set("apikey", key);
      return fetch(input, { ...init, headers });
    } },
  });
  const { data, error } = await db.rpc("rw_public_community");
  if (error) return [];
  const result = z.array(readerSchema).max(7).safeParse(data);
  if (!result.success || result.data.length === 0) return [];
  const ranked = result.data;
  // Admin access is solely for signing photos of profiles already authorized by the public RPC.
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: portraits, error: portraitError } = await supabaseAdmin.from("rw_learners")
    .select("id, photo_path").eq("community_visible", true).eq("is_active", true).in("id", ranked.map((r) => r.id));
  if (portraitError) return [];
  const photoOf = new Map((portraits ?? []).map((p) => [p.id, p.photo_path]));
  const paths = ranked.flatMap((r) => { const path = photoOf.get(r.id); return path ? [path] : []; });
  const signed = paths.length ? await supabaseAdmin.storage.from("rw-photos").createSignedUrls(paths, 300) : { data: [] };
  const urls = new Map((signed.data ?? []).flatMap((s) => s.path && s.signedUrl ? [[s.path, s.signedUrl] as const] : []));
  return ranked.filter((r) => photoOf.has(r.id)).map((r) => {
    const path = photoOf.get(r.id);
    return { ...r, photo_url: path ? urls.get(path) ?? null : null };
  });
});
