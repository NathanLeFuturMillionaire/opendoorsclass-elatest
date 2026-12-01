import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import {
  ArrowLeft,
  Building2,
  ShieldCheck,
  MapPin,
  Phone,
  Globe,
  MessageCircle,
  Mail,
  Clock,
  ExternalLink,
  ClipboardList,
  FileText,
  CheckCircle2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { getPublicPartners } from "@/lib/partner-directory.functions";
import {
  directoryMeta,
  safePartnerUrl,
  partnerPhone,
  partnerCoordinates,
} from "@/lib/partner-directory";
import { useEffect } from "react";
import { trackPartnerEvent } from "@/lib/partner-tracking";
import { PartnerPublicReviews } from "@/components/partners/partner-reviews";
const profileOptions = (slug: string) =>
  queryOptions({
    queryKey: ["public-partner", slug],
    queryFn: () => getPublicPartners({ data: { slug } }),
    staleTime: 0,
  });
export const Route = createFileRoute("/partners/$slug")({
  loader: async ({ context, params }) => {
    const result = await context.queryClient.ensureQueryData(profileOptions(params.slug));
    if (!result.rows[0]) throw notFound();
    return result.rows[0];
  },
  head: ({ loaderData }) => ({
    meta: [
      ...directoryMeta(
        loaderData
          ? `${loaderData.name} | OpenDoorsClass Partner Network`
          : "Établissement indisponible | OpenDoorsClass",
        loaderData?.short_description ||
          "Découvrez les établissements partenaires du réseau éducatif OpenDoorsClass.",
      ),
      ...(!loaderData ? [{ name: "robots", content: "noindex" }] : []),
      ...(loaderData?.cover_url?.startsWith("https://")
        ? [
            { property: "og:image", content: loaderData.cover_url },
            { name: "twitter:image", content: loaderData.cover_url },
          ]
        : []),
    ],
  }),
  notFoundComponent: () => (
    <div className="mx-auto max-w-3xl px-4 py-20 text-center">
      <Building2 className="mx-auto size-10 text-brand-green" />
      <h1 className="mt-4 text-2xl font-bold">Cet établissement n’est pas disponible</h1>
      <Button asChild variant="outline" className="mt-5">
        <Link to="/partners">Retour à l’annuaire</Link>
      </Button>
    </div>
  ),
  errorComponent: ({ reset }) => (
    <div className="py-20 text-center">
      <h1 className="text-xl font-bold">Fiche temporairement indisponible</h1>
      <Button className="mt-4" onClick={reset}>
        Réessayer
      </Button>
    </div>
  ),
  component: Profile,
});
function Profile() {
  const { slug } = Route.useParams();
  const { data } = useSuspenseQuery(profileOptions(slug));
  const p = data.rows[0];
  const trackedId = p?.id;
  useEffect(() => {
    if (trackedId) trackPartnerEvent(trackedId, "profile_view");
  }, [trackedId]);
  if (!p) return null;
  const d = p.details;
  const pid = p.id;
  const lines = (v?: string | null) =>
    (v ?? "").split("\n").map((l) => l.replace(/^[\s\-*•\d.)]+/, "").trim()).filter(Boolean);
  const docs = lines(d.required_documents);
  const steps = lines(d.enrollment_steps);
  const website = safePartnerUrl(d.website);
  const phone = partnerPhone(d.phone);
  const whatsapp = partnerPhone(d.whatsapp);
  const coords = partnerCoordinates(p);
  const directions = coords
    ? `https://www.google.com/maps/dir/?api=1&destination=${coords.lat},${coords.lng}`
    : null;
  const email = d.email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email) ? d.email : null;
  return (
    <>
      <div className="mx-auto max-w-6xl px-4 py-5 sm:px-6">
        <Button asChild variant="ghost" size="sm">
          <Link to="/partners">
            <ArrowLeft className="mr-2 size-4" />
            Tous les centres
          </Link>
        </Button>
      </div>
      {p.cover_url && (
        <div className="mx-auto max-w-6xl">
          <img src={p.cover_url} alt={p.name} className="h-56 w-full object-cover sm:h-80" />
        </div>
      )}
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <header className="flex flex-wrap items-center gap-5 border-b border-border pb-8">
          <div className="flex size-24 items-center justify-center rounded-lg border border-border bg-card">
            {p.logo_url ? (
              <img
                src={p.logo_url}
                alt={`Logo ${p.name}`}
                className="size-full object-contain p-3"
              />
            ) : (
              <Building2 className="size-10 text-brand-green" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold uppercase text-brand-green">
              OpenDoorsClass Partner Network
            </p>
            <h1 className="mt-2 break-words text-3xl font-bold sm:text-4xl">{p.name}</h1>
            <p className="mt-3 text-muted-foreground">
              {[p.city, p.country].filter(Boolean).join(" · ")}
            </p>
            {p.verified && (
              <p className="mt-3 flex items-center gap-2 text-sm font-semibold text-brand-green">
                <ShieldCheck className="size-5" />
                Verified OpenDoorsClass Partner
              </p>
            )}
          </div>
        </header>
        <div className="grid gap-10 pt-8 lg:grid-cols-[1fr_320px]">
          <div>
            <div className="flex flex-wrap gap-3">
              {p.categories.map((c) => (
                <span key={c.id} className="text-sm font-semibold text-brand-green">
                  {c.name}
                </span>
              ))}
            </div>
            {p.short_description && (
              <p className="mt-5 text-lg leading-relaxed">{p.short_description}</p>
            )}
            {p.description && (
              <section className="mt-7">
                <h2 className="text-xl font-bold">Présentation</h2>
                <p className="mt-3 whitespace-pre-wrap leading-relaxed text-muted-foreground">
                  {p.description}
                </p>
              </section>
            )}
            {(d.monthly_fee || d.registration_fee || d.fees_note || docs.length > 0 || steps.length > 0) && (
              <section className="mt-8 overflow-hidden rounded-2xl border border-brand-green/25 bg-card shadow-sm">
                <div className="border-b border-border bg-brand-green/5 px-5 py-4">
                  <h2 className="flex items-center gap-2 text-xl font-bold">
                    <ClipboardList className="size-5 text-brand-green" />
                    Inscription et tarifs
                  </h2>
                </div>
                {(d.monthly_fee || d.registration_fee) && (
                  <div className="grid gap-px bg-border sm:grid-cols-2">
                    {d.monthly_fee && (
                      <div className="bg-card p-5">
                        <p className="text-xs font-semibold uppercase text-muted-foreground">Mensualité</p>
                        <p className="mt-1 text-2xl font-extrabold text-brand-green">{d.monthly_fee}</p>
                      </div>
                    )}
                    {d.registration_fee && (
                      <div className="bg-card p-5">
                        <p className="text-xs font-semibold uppercase text-muted-foreground">Frais d’inscription</p>
                        <p className="mt-1 text-2xl font-extrabold">{d.registration_fee}</p>
                      </div>
                    )}
                  </div>
                )}
                <div className="space-y-6 p-5">
                  {d.fees_note && (
                    <p className="whitespace-pre-wrap rounded-lg bg-muted/50 p-3 text-sm text-muted-foreground">{d.fees_note}</p>
                  )}
                  {docs.length > 0 && (
                    <div>
                      <h3 className="flex items-center gap-2 font-semibold">
                        <FileText className="size-4 text-brand-green" />
                        Pièces à fournir
                      </h3>
                      <ul className="mt-3 grid gap-2 sm:grid-cols-2">
                        {docs.map((doc) => (
                          <li key={doc} className="flex items-start gap-2 text-sm">
                            <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-brand-green" />
                            <span className="min-w-0">{doc}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {steps.length > 0 && (
                    <div>
                      <h3 className="font-semibold">Modalités d’inscription</h3>
                      <ol className="mt-3 space-y-3">
                        {steps.map((step, i) => (
                          <li key={`${i}-${step}`} className="flex items-start gap-3 text-sm">
                            <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-brand-green text-xs font-bold text-brand-green-foreground">
                              {i + 1}
                            </span>
                            <span className="min-w-0 pt-0.5">{step}</span>
                          </li>
                        ))}
                      </ol>
                    </div>
                  )}
                </div>
              </section>
            )}
            {(
              [
                ["Formations proposées", "training"],
                ["Langues enseignées", "languages"],
                ["Services disponibles", "services"],
              ] as const
            ).map(([label, k]) =>
              d[k] ? (
                <section key={k} className="mt-8 border-t border-border pt-6">
                  <h2 className="text-xl font-bold">{label}</h2>
                  <p className="mt-3 whitespace-pre-wrap leading-relaxed text-muted-foreground">
                    {d[k]}
                  </p>
                </section>
              ) : null,
            )}
            {p.gallery_urls.length > 0 && (
              <section className="mt-8 border-t border-border pt-6">
                <h2 className="text-xl font-bold">Galerie photos</h2>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  {p.gallery_urls.map((url, i) => (
                    <a key={url} href={url} target="_blank" rel="noopener noreferrer">
                      <img
                        src={url}
                        alt={`${p.name}, photo ${i + 1}`}
                        loading="lazy"
                        className="aspect-video w-full rounded-lg object-cover"
                      />
                    </a>
                  ))}
                </div>
              </section>
            )}
            {(d.online || d.in_person || d.at_home || d.in_company) && (
              <p className="mt-6 text-sm font-semibold">
                {[
                  d.online ? "Formation en ligne" : "",
                  d.in_person ? "Formation en présentiel" : "",
                  d.at_home ? "Formation à domicile" : "",
                  d.in_company ? "Formation en entreprise" : "",
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            )}
            <PartnerPublicReviews key={p.slug} slug={p.slug} />
          </div>
          <aside className="space-y-6">
            <h2 className="text-lg font-bold">Contacter l’établissement</h2>
            <div className="flex flex-col gap-3">
              {website && (
                <Button
                  asChild
                  className="bg-brand-green text-brand-green-foreground hover:bg-brand-green/90"
                >
                  <a href={website} onClick={() => trackPartnerEvent(pid, "website")} target="_blank" rel="noopener noreferrer">
                    <Globe className="mr-2 size-4" />
                    Visiter le site
                  </a>
                </Button>
              )}
              {phone && (
                <Button asChild variant="outline">
                  <a href={`tel:${phone}`} onClick={() => trackPartnerEvent(pid, "phone")}>
                    <Phone className="mr-2 size-4" />
                    Appeler
                  </a>
                </Button>
              )}
              {whatsapp && (
                <Button asChild variant="outline">
                  <a
                    href={`https://wa.me/${whatsapp.replace(/\D/g, "")}`}
                    onClick={() => trackPartnerEvent(pid, "whatsapp")}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <MessageCircle className="mr-2 size-4" />
                    Contacter sur WhatsApp
                  </a>
                </Button>
              )}
              {email && (
                <Button asChild variant="outline">
                  <a href={`mailto:${email}`} onClick={() => trackPartnerEvent(pid, "email")}>
                    <Mail className="mr-2 size-4" />
                    Envoyer un e-mail
                  </a>
                </Button>
              )}
              {directions && (
                <Button asChild variant="outline">
                  <a href={directions} onClick={() => trackPartnerEvent(pid, "directions")} target="_blank" rel="noopener noreferrer">
                    <MapPin className="mr-2 size-4" />
                    Itinéraire
                  </a>
                </Button>
              )}
              {!website && !phone && !whatsapp && !email && (
                <p className="text-sm text-muted-foreground">
                  Coordonnées de contact non renseignées.
                </p>
              )}
            </div>
            {d.address && (
              <section className="border-t border-border pt-5">
                <h3 className="flex items-center gap-2 font-semibold">
                  <MapPin className="size-4 text-brand-green" />
                  Adresse
                </h3>
                <p className="mt-2 whitespace-pre-wrap text-sm text-muted-foreground">
                  {[d.address, d.neighborhood, p.city, p.country].filter(Boolean).join(", ")}
                </p>
              </section>
            )}
            {d.hours && (
              <section className="border-t border-border pt-5">
                <h3 className="flex items-center gap-2 font-semibold">
                  <Clock className="size-4 text-brand-green" />
                  Horaires
                </h3>
                <p className="mt-2 whitespace-pre-wrap text-sm text-muted-foreground">{d.hours}</p>
              </section>
            )}
            <div className="flex flex-wrap gap-3">
              {(
                [
                  ["Facebook", "facebook"],
                  ["Instagram", "instagram"],
                  ["LinkedIn", "linkedin"],
                ] as const
              ).map(([label, k]) => {
                const url = safePartnerUrl(d[k]);
                return url ? (
                  <a
                    key={k}
                    href={url}
                    onClick={() => trackPartnerEvent(pid, "social")}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-1 text-sm text-brand-green underline"
                  >
                    {label}
                    <ExternalLink className="size-3" />
                  </a>
                ) : null;
              })}
            </div>
          </aside>
        </div>
      </div>
    </>
  );
}
