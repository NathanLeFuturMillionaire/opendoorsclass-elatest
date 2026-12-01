import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Star, ThumbsUp, MessageSquareQuote, ArrowLeft, ArrowRight, Loader2, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getPublicPartnerReviews } from "@/lib/partner-reviews.functions";

export function ReviewStars({ rating }: { rating: number }) {
  return <span className="inline-flex shrink-0 gap-0.5 text-brand-yellow" aria-label={`${rating} sur 5 étoiles`}>
    {[1, 2, 3, 4, 5].map(n => <Star key={n} aria-hidden className={`size-4 ${n <= rating ? "fill-current" : "text-muted-foreground/35"}`} />)}
  </span>;
}
export function PartnerPublicReviews({ slug }: { slug: string }) {
  const [page, setPage] = useState(0);
  const { data, error, isFetching, refetch } = useQuery({ queryKey: ["partner-public-reviews", slug, page], queryFn: () => getPublicPartnerReviews({ data: { slug, page } }) });
  return <section className="mt-10 border-t border-border pt-8" aria-labelledby="partner-reviews-title">
    <div className="flex flex-wrap items-center justify-between gap-4">
      <h2 id="partner-reviews-title" className="flex items-center gap-2 text-xl font-bold"><MessageSquareQuote className="size-5 text-brand-green" />Avis des apprenants</h2>
      {data?.code && <Button asChild variant="outline" size="sm"><Link to="/avis/$code" params={{ code: data.code }}>Donner mon avis</Link></Button>}
    </div>
    {error ? <div role="alert" className="py-6"><p className="text-sm text-muted-foreground">Les avis n’ont pas pu être chargés.</p><Button variant="outline" className="mt-3" onClick={() => void refetch()}>Réessayer</Button></div> : isFetching ? <Loader2 className="my-8 size-5 animate-spin text-brand-green" aria-label="Chargement des avis" /> : !data?.total ? <p className="py-6 text-sm text-muted-foreground">Aucun avis publié pour le moment.</p> : <>
      <div className="my-6 flex flex-wrap items-center gap-6 border-y border-border py-5">
        <div className="flex items-center gap-3"><span className="text-4xl font-extrabold tabular-nums">{data.average.toLocaleString("fr-FR")}</span><div><ReviewStars rating={Math.round(data.average)} /><p className="mt-1 text-xs text-muted-foreground">sur 5 · {data.total} avis</p></div></div>
        <div className="flex items-center gap-2 text-sm text-brand-green"><ThumbsUp className="size-5" /><span><strong>{data.recommendation_percent} %</strong> recommandent ce centre</span></div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {data.rows.map(r => <article key={r.id} className="min-w-0 rounded-lg border border-border bg-card p-5">
          <div className="flex items-center gap-3">
            {r.photo_url ? <img src={r.photo_url} alt={`Portrait de ${r.display_name}`} loading="lazy" className="size-12 shrink-0 rounded-full object-cover" /> : <UserRound className="size-12 shrink-0 rounded-full bg-muted p-3 text-muted-foreground" />}
            <div className="min-w-0"><h3 className="break-words font-semibold">{r.display_name}</h3><p className="mt-0.5 text-xs text-muted-foreground">{new Date(r.created_at).toLocaleDateString("fr-FR")}</p></div>
          </div>
          <div className="mt-4"><ReviewStars rating={r.rating} /></div>
          <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-relaxed">{r.comment}</p>
          <p className={`mt-4 text-xs font-semibold ${r.would_recommend ? "text-brand-green" : "text-muted-foreground"}`}>{r.would_recommend ? "Recommande ce centre" : "Ne recommande pas ce centre"}</p>
        </article>)}
      </div>
      {data.total > 6 && <div className="mt-5 flex items-center justify-between"><span className="text-xs text-muted-foreground">Page {page + 1} sur {Math.ceil(data.total / 6)}</span><div className="flex gap-2"><Button variant="outline" size="icon" aria-label="Avis précédents" disabled={!page} onClick={() => setPage(v => v - 1)}><ArrowLeft className="size-4" /></Button><Button variant="outline" size="icon" aria-label="Avis suivants" disabled={(page + 1) * 6 >= data.total} onClick={() => setPage(v => v + 1)}><ArrowRight className="size-4" /></Button></div></div>}
    </>}
  </section>;
}