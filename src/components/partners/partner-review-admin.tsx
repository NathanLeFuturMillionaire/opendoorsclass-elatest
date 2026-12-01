import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Copy, Link2, ExternalLink, Check, EyeOff, Loader2, ArrowLeft, ArrowRight } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { getPartnerReviewAdmin, generatePartnerReviewLink, moderatePartnerReview } from "@/lib/partner-reviews.functions";
import { ReviewStars } from "./partner-reviews";

export function PartnerReviewAdmin({ partnerId, isPublic }: { partnerId: string; isPublic: boolean }) {
  const [page, setPage] = useState(0);
  const [busy, setBusy] = useState<string | null>(null);
  const qc = useQueryClient();
  const fetch = useServerFn(getPartnerReviewAdmin);
  const generate = useServerFn(generatePartnerReviewLink);
  const moderate = useServerFn(moderatePartnerReview);
  const { data, error, isFetching, refetch } = useQuery({ queryKey: ["partner-review-admin", partnerId, page], queryFn: () => fetch({ data: { partner_id: partnerId, page } }) });
  const url = data?.code ? `https://opendoorsclass-elatest.lovable.app/avis/${data.code}` : "";
  async function generateLink() {
    setBusy("link");
    try { await generate({ data: { partner_id: partnerId } }); await refetch(); toast.success("Lien prêt à partager."); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Lien indisponible."); }
    finally { setBusy(null); }
  }
  async function decision(id: string, status: "approved" | "rejected") {
    setBusy(id);
    try { await moderate({ data: { id, status } }); await refetch(); await qc.invalidateQueries({ queryKey: ["partner-public-reviews"] }); toast.success(status === "approved" ? "Avis publié." : "Avis masqué."); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Enregistrement impossible."); }
    finally { setBusy(null); }
  }
  return <div className="space-y-6">
    <section className="space-y-3 border-b border-border pb-5">
      <h3 className="flex items-center gap-2 font-bold"><Link2 className="size-5 text-brand-green" />Lien d’avis du centre</h3>
      {!isPublic && <p className="text-sm text-muted-foreground">Le formulaire sera accessible lorsque le partenaire sera actif et publié.</p>}
      {url ? <><p className="break-all rounded-lg bg-muted p-3 text-sm font-semibold">{url}</p><div className="flex flex-wrap gap-2"><Button type="button" variant="outline" onClick={async () => { try { await navigator.clipboard.writeText(url); toast.success("Lien copié."); } catch { toast.error("Copie impossible. Sélectionnez le lien ci-dessus."); } }}><Copy className="mr-2 size-4" />Copier le lien</Button><Button asChild type="button" variant="outline"><a href={url} target="_blank" rel="noopener noreferrer"><ExternalLink className="mr-2 size-4" />Ouvrir</a></Button></div></> : <Button type="button" disabled={!!busy || isFetching} onClick={() => void generateLink()}><Link2 className="mr-2 size-4" />Générer le lien</Button>}
    </section>
    <section><h3 className="font-bold">Avis reçus{data ? ` (${data.total})` : ""}</h3>
      {error ? <div role="alert" className="py-4"><p className="text-sm text-destructive">Chargement impossible.</p><Button type="button" variant="outline" className="mt-2" onClick={() => void refetch()}>Réessayer</Button></div> : isFetching ? <Loader2 className="my-5 size-5 animate-spin" /> : !data?.rows.length ? <p className="py-5 text-sm text-muted-foreground">Aucun avis reçu pour ce centre.</p> : <div className="mt-3 divide-y divide-border">
        {data.rows.map(r => <article key={r.id} className="space-y-3 py-5">
          <div className="flex flex-wrap items-center gap-3">{r.photo_url && <img src={r.photo_url} alt={`Portrait de ${r.display_name}`} className="size-12 rounded-full object-cover" />}<div className="min-w-0 flex-1"><h4 className="break-words font-semibold">{r.display_name}</h4><ReviewStars rating={r.rating} /></div><span className={`text-xs font-semibold ${r.status === "approved" ? "text-brand-green" : "text-muted-foreground"}`}>{r.status === "approved" ? "Publié" : r.status === "rejected" ? "Masqué" : "À valider"}</span></div>
          <p className="whitespace-pre-wrap break-words text-sm">{r.comment}</p><p className="text-xs text-muted-foreground">{r.would_recommend ? "Recommande le centre" : "Ne recommande pas le centre"} · {new Date(r.created_at).toLocaleDateString("fr-FR")}</p>
          <div className="flex gap-2"><Button type="button" size="sm" disabled={!!busy || r.status === "approved"} onClick={() => void decision(r.id, "approved")}><Check className="mr-2 size-4" />Publier</Button><Button type="button" size="sm" variant="outline" disabled={!!busy || r.status === "rejected"} onClick={() => void decision(r.id, "rejected")}><EyeOff className="mr-2 size-4" />Masquer</Button></div>
        </article>)}
      </div>}
      {!!data && data.total > 20 && <div className="flex justify-end gap-2"><Button type="button" variant="outline" size="icon" aria-label="Avis précédents" disabled={!page} onClick={() => setPage(v => v - 1)}><ArrowLeft className="size-4" /></Button><Button type="button" variant="outline" size="icon" aria-label="Avis suivants" disabled={(page + 1) * 20 >= data.total} onClick={() => setPage(v => v + 1)}><ArrowRight className="size-4" /></Button></div>}
    </section>
  </div>;
}