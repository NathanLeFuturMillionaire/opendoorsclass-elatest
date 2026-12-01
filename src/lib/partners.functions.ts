import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { partnerListSchema, partnerSchema, partnerStaffAccess, type PartnerRecord } from "@/lib/partners";
import type { Database, Json } from "@/integrations/supabase/types";
import type { SupabaseClient } from "@supabase/supabase-js";

async function requireStaff(client: SupabaseClient<Database>, userId: string) {
 const {data,error} = await client.from("user_roles").select("role").eq("user_id",userId);
 if (error || !partnerStaffAccess((data ?? []).map((r) => r.role))) throw new Error("Accès réservé aux propriétaires et administrateurs.");
}
async function signMedia(client: SupabaseClient<Database>, path: string | null) {
 if (!path) return null;
 const {data,error} = await client.storage.from("partner-media").createSignedUrl(path,3600);
 return error ? null : data.signedUrl;
}
export const listPartners = createServerFn({method:"POST"}).middleware([requireSupabaseAuth]).inputValidator((v: z.input<typeof partnerListSchema>) => partnerListSchema.parse(v)).handler(async ({context,data}) => {
 await requireStaff(context.supabase,context.userId);
 let q = context.supabase.from("partners").select("*",{count:"exact"}).order("updated_at",{ascending:false});
 q = data.archived ? q.not("archived_at","is",null) : q.is("archived_at",null);
 if(data.search) q=q.ilike("name",`%${data.search.replace(/[%_\\]/g,"")}%`);
 if(data.status!=="all") q=q.eq("status",data.status);
 if(data.country) q=q.ilike("country",data.country);
 if(data.category!=="all") {
  const {data: links,error} = await context.supabase.from("partner_category_assignments").select("partner_id").eq("category_id",data.category);
  if(error) throw new Error("Impossible de charger les catégories.");
  const ids=(links ?? []).map((r)=>r.partner_id); if(!ids.length) return {rows:[],total:0}; q=q.in("id",ids);
 }
 const {data:rows,error,count}=await q.range(data.page*20,data.page*20+19);
 if(error) throw new Error("Impossible de charger les partenaires.");
 const ids=(rows ?? []).map((r)=>r.id);
 const {data:links,error:linkError}=ids.length ? await context.supabase.from("partner_category_assignments").select("partner_id,category_id").in("partner_id",ids) : {data:[],error:null};
 if(linkError) throw new Error("Impossible de charger les catégories des partenaires.");
 const results = await Promise.all((rows ?? []).map(async r => ({...r,details: r.details as PartnerRecord["details"],verification:r.verification as PartnerRecord["verification"],status:r.status as PartnerRecord["status"],partnership_model:r.partnership_model as PartnerRecord["partnership_model"],logo_url:await signMedia(context.supabase,r.logo_path),cover_url:null,category_ids:(links ?? []).filter(l=>l.partner_id===r.id).map(l=>l.category_id)})));
 return {rows:results,total:count ?? 0};
});
export const getPartner = createServerFn({method:"POST"}).middleware([requireSupabaseAuth]).inputValidator((v:{id:string})=>z.object({id:z.string().uuid()}).parse(v)).handler(async ({context,data})=>{
 await requireStaff(context.supabase,context.userId);
 const {data:row,error}=await context.supabase.from("partners").select("*").eq("id",data.id).single();
 if(error) throw new Error("Partenaire introuvable.");
 const {data:links,error:linkError}=await context.supabase.from("partner_category_assignments").select("category_id").eq("partner_id",row.id);
 if(linkError) throw new Error("Catégories indisponibles.");
 return {...row,details:row.details as PartnerRecord["details"],verification:row.verification as PartnerRecord["verification"],status:row.status as PartnerRecord["status"],partnership_model:row.partnership_model as PartnerRecord["partnership_model"],logo_url:await signMedia(context.supabase,row.logo_path),cover_url:await signMedia(context.supabase,row.cover_path),category_ids:(links ?? []).map(l=>l.category_id)};
});
export const savePartner = createServerFn({method:"POST"}).middleware([requireSupabaseAuth]).inputValidator((v:{partner:PartnerRecord | z.input<typeof partnerSchema>; category_ids:string[]; version:number})=>z.object({partner:partnerSchema,category_ids:z.array(z.string().uuid()).max(50),version:z.number().int().min(0)}).parse(v)).handler(async ({context,data})=>{
 await requireStaff(context.supabase,context.userId);
 const {data:id,error}=await context.supabase.rpc("pn_save_partner",{_data:data.partner as unknown as Json,_category_ids:data.category_ids,_version:data.version});
 if(error) { if(error.message.includes("changed") || error.message.includes("changé")) throw new Error("Cette fiche a changé. Fermez puis rouvrez la fiche avant de continuer."); if(error.code==="23505") throw new Error("Cette adresse de fiche est déjà utilisée."); throw new Error(error.message); }
 return {id};
});
export const getPartnerOverview = createServerFn({method:"GET"}).middleware([requireSupabaseAuth]).handler(async ({context})=>{
 await requireStaff(context.supabase,context.userId);
 const filters=["total","active","pending","verified","suspended","archived"] as const;
 const counts=await Promise.all(filters.map(async key=>{
  let q=context.supabase.from("partners").select("id",{head:true,count:"exact"});
  q=key==="archived"?q.not("archived_at","is",null):q.is("archived_at",null);
  if(key==="active")q=q.eq("status","active"); if(key==="pending")q=q.in("status",["application_received","under_review"]); if(key==="verified")q=q.eq("verified",true); if(key==="suspended")q=q.eq("status","suspended");
  const {count,error}=await q; if(error)throw new Error("Indicateurs indisponibles."); return [key,count ?? 0] as const;
 }));
 return Object.fromEntries(counts) as Record<typeof filters[number],number>;
});
export const listPartnerCategories = createServerFn({method:"GET"}).middleware([requireSupabaseAuth]).handler(async ({context})=>{
 await requireStaff(context.supabase,context.userId); const {data,error}=await context.supabase.from("partner_categories").select("id,name,group_name,is_active").order("group_name").order("name"); if(error)throw new Error("Catégories indisponibles."); return data;
});
export const savePartnerCategory = createServerFn({method:"POST"}).middleware([requireSupabaseAuth]).inputValidator((v:{id?:string;name:string;group_name:string;is_active:boolean})=>z.object({id:z.string().uuid().optional(),name:z.string().trim().min(2).max(100).transform(v=>v.replace(/[\u2014\u2013\u2011]/g,", ")),group_name:z.string().trim().min(2).max(100).transform(v=>v.replace(/[\u2014\u2013\u2011]/g,", ")),is_active:z.boolean()}).parse(v)).handler(async ({context,data})=>{
 await requireStaff(context.supabase,context.userId); const q=data.id?context.supabase.from("partner_categories").update({name:data.name,group_name:data.group_name,is_active:data.is_active}).eq("id",data.id):context.supabase.from("partner_categories").insert(data);
 const {error}=await q; if(error)throw new Error(error.code==="23505"?"Cette catégorie existe déjà.":"Enregistrement impossible."); return {ok:true};
});
export const listPartnerActivity = createServerFn({method:"POST"}).middleware([requireSupabaseAuth]).inputValidator((v:{partner_id?:string;page:number})=>z.object({partner_id:z.string().uuid().optional(),page:z.number().int().min(0).max(100000)}).parse(v)).handler(async ({context,data})=>{
 await requireStaff(context.supabase,context.userId); let q=context.supabase.from("partner_activity_logs").select("id,partner_id,entity_type,entity_id,action,actor_id,created_at,old_value,new_value",{count:"exact"}).order("created_at",{ascending:false}); if(data.partner_id)q=q.eq("partner_id",data.partner_id); const {data:rows,count,error}=await q.range(data.page*20,data.page*20+19); if(error)throw new Error("Journal indisponible.");return {rows:rows ?? [],total:count ?? 0};
});
export const getPartnerEventStats = createServerFn({method:"POST"}).middleware([requireSupabaseAuth]).inputValidator((v:{days:number})=>z.object({days:z.number().int().min(1).max(365)}).parse(v)).handler(async ({context,data})=>{
 await requireStaff(context.supabase,context.userId);
 const {data:rows,error}=await context.supabase.rpc("pn_event_stats",{_days:data.days});
 if(error)throw new Error("Statistiques indisponibles.");
 return (rows ?? []).map(r=>({partner_id:r.partner_id,partner_name:r.partner_name,event_type:r.event_type,total:Number(r.total),visitors:Number(r.visitors)}));
});
