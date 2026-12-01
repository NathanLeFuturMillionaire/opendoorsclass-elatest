import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useRef } from "react";
import { Building2, ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getPublicPartners } from "@/lib/partner-directory.functions";
export function PartnerShowcase() {
  const track = useRef<HTMLDivElement>(null);
  const { data } = useQuery({
    queryKey: ["featured-public-partners"],
    queryFn: () => getPublicPartners({ data: { featured: true } }),
    staleTime: 30000,
  });
  if (!data?.rows.length) return null;
  return (
    <section className="border-y border-border bg-brand-green-soft/40 py-12">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase text-brand-green">Partner Network</p>
            <h2 className="mt-2 text-2xl font-bold sm:text-3xl">Nos partenaires éducatifs</h2>
            <p className="mt-3 text-sm text-muted-foreground">
              Découvrez les établissements et organisations qui grandissent avec OpenDoorsClass.
            </p>
          </div>
          <Button variant="outline" asChild>
            <Link to="/partners">
              Explorer les partenaires
              <ArrowRight className="ml-2 size-4" />
            </Link>
          </Button>
        </div>
        <div ref={track} className="mt-8 flex snap-x snap-mandatory gap-5 overflow-x-auto pb-4">
          {data.rows.map((p) => (
            <Link
              key={p.id}
              to="/partners/$slug"
              params={{ slug: p.slug }}
              className="flex min-h-36 w-52 shrink-0 snap-start flex-col items-center justify-center gap-4 rounded-lg border border-border bg-card p-5 text-center transition-colors hover:border-brand-green"
            >
              {p.logo_url ? (
                <img
                  src={p.logo_url}
                  alt={`Logo ${p.name}`}
                  className="h-14 w-36 object-contain"
                  loading="lazy"
                />
              ) : (
                <Building2 className="size-10 text-brand-green" />
              )}
              <span className="text-sm font-semibold">{p.name}</span>
            </Link>
          ))}
        </div>
        {data.rows.length > 1 && (
          <div className="mt-3 flex justify-end gap-2">
            <Button
              size="icon"
              variant="outline"
              aria-label="Partenaires précédents"
              onClick={() => track.current?.scrollBy({ left: -456, behavior: "instant" })}
            >
              <ChevronLeft className="size-4" />
            </Button>
            <Button
              size="icon"
              variant="outline"
              aria-label="Partenaires suivants"
              onClick={() => track.current?.scrollBy({ left: 456, behavior: "instant" })}
            >
              <ChevronRight className="size-4" />
            </Button>
          </div>
        )}
      </div>
    </section>
  );
}
