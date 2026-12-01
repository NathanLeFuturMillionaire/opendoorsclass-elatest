import { Link } from "@tanstack/react-router";
import { Building2, MapPin, ArrowUpRight, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { PublicPartner } from "@/lib/partner-directory";
export function PublicPartnerCard({
  partner: p,
  onSelect,
  selected = false,
}: {
  partner: PublicPartner;
  onSelect?: () => void;
  selected?: boolean;
}) {
  return (
    <article
      className={`rounded-lg border bg-card p-5 transition-colors ${selected ? "border-brand-green" : "border-border"}`}
    >
      <div className="flex items-start gap-4">
        <div className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border bg-muted">
          {p.logo_url ? (
            <img
              src={p.logo_url}
              alt={`Logo de ${p.name}`}
              loading="lazy"
              className="size-full object-contain p-2"
            />
          ) : (
            <Building2 className="size-7 text-brand-green" />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="break-words text-lg font-bold">{p.name}</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            {[p.city, p.country].filter(Boolean).join(" · ")}
          </p>
          {p.verified && (
            <p className="mt-2 flex items-center gap-1 text-xs font-semibold text-brand-green">
              <ShieldCheck className="size-3.5" />
              Verified OpenDoorsClass Partner
            </p>
          )}
        </div>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        {p.categories.slice(0, 3).map((c) => (
          <span key={c.id} className="text-xs font-medium text-brand-green">
            {c.name}
          </span>
        ))}
      </div>
      {p.short_description && (
        <p className="mt-3 line-clamp-3 text-sm leading-relaxed text-muted-foreground">
          {p.short_description}
        </p>
      )}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
        {onSelect && (
          <Button size="sm" variant="ghost" onClick={onSelect}>
            <MapPin className="mr-1 size-4" />
            {p.distance_km !== null ? `${p.distance_km.toFixed(1)} km` : "Localiser"}
          </Button>
        )}
        <Button asChild variant="outline" size="sm">
          <Link to="/partners/$slug" params={{ slug: p.slug }}>
            Voir la fiche
            <ArrowUpRight className="ml-2 size-4" />
          </Link>
        </Button>
      </div>
    </article>
  );
}
