import { createFileRoute, ClientOnly, Link } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery, useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState, useEffect, useCallback } from "react";
import {
  Search,
  SlidersHorizontal,
  Navigation,
  ArrowLeft,
  ArrowRight,
  Building2,
  Loader2,
  Map,
  LayoutList,
  X,
  Network,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PublicPartnerCard } from "@/components/partners/public-partner-card";
import { PartnerMap } from "@/components/partners/partner-map";
import { getPublicPartners, getPublicPartnerCategories } from "@/lib/partner-directory.functions";
import { directoryMeta, type DirectoryFilters } from "@/lib/partner-directory";
const initial = queryOptions({
  queryKey: ["public-partners", {}],
  queryFn: () => getPublicPartners({ data: {} }),
  staleTime: 30000,
});
const cats = queryOptions({
  queryKey: ["public-partner-categories"],
  queryFn: () => getPublicPartnerCategories(),
  staleTime: 60000,
});
export const Route = createFileRoute("/partners/")({
  head: () => ({
    meta: directoryMeta(
      "Trouvez votre centre de formation | OpenDoorsClass Partner Network",
      "Découvrez les centres de langues et établissements éducatifs partenaires. Recherche par pays, ville, catégorie et proximité.",
    ),
    links: [{ rel: "canonical", href: "https://opendoorsclass-elatest.lovable.app/partners" }],
  }),
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(initial),
      context.queryClient.ensureQueryData(cats),
    ]),
  errorComponent: ({ reset }) => (
    <div className="px-4 py-20 text-center">
      <h1 className="text-2xl font-bold">Annuaire temporairement indisponible</h1>
      <Button className="mt-5" onClick={reset}>
        Réessayer
      </Button>
    </div>
  ),
  component: Directory,
});
function Directory() {
  const { data: first } = useSuspenseQuery(initial);
  const { data: categories } = useSuspenseQuery(cats);
  const fetch = useServerFn(getPublicPartners);
  const [filters, setFilters] = useState<DirectoryFilters>({});
  const [search, setSearch] = useState("");
  const [view, setView] = useState("results");
  const [selected, setSelected] = useState<string | null>(null);
  const [geoBusy, setGeoBusy] = useState(false);
  const [geoError, setGeoError] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => setFilters((p) => ({ ...p, search, page: 0 })), 300);
    return () => clearTimeout(timer);
  }, [search]);
  const {
    data = first,
    isFetching,
    error,
    refetch,
  } = useQuery({
    queryKey: ["public-partners", filters],
    queryFn: () => fetch({ data: filters }),
    staleTime: 30000,
  });
  const change = (key: keyof DirectoryFilters, value: string | boolean) => {
    setFilters((p) => ({ ...p, [key]: value, page: 0 }));
    setSelected(null);
  };
  const select = useCallback((id: string) => {
    setSelected(id);
    document
      .getElementById(`partner-${id}`)
      ?.scrollIntoView({ behavior: "auto", block: "nearest" });
  }, []);
  const near = () => {
    setGeoError("");
    if (!navigator.geolocation) {
      setGeoError("La géolocalisation est indisponible. Utilisez le pays et la ville.");
      return;
    }
    setGeoBusy(true);
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setFilters((f) => ({
          ...f,
          latitude: p.coords.latitude,
          longitude: p.coords.longitude,
          page: 0,
        }));
        setGeoBusy(false);
      },
      () => {
        setGeoBusy(false);
        setGeoError(
          "Localisation non autorisée ou indisponible. La recherche manuelle reste accessible.",
        );
      },
      { timeout: 10000, maximumAge: 60000 },
    );
  };
  const count = data.total;
  const page = filters.page ?? 0;
  const selectedPartner = data.rows.find((p) => p.id === selected);
  return (
    <>
      <section className="border-b border-border bg-brand-green-soft">
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
          <p className="flex items-center gap-2 text-xs font-bold uppercase text-brand-green">
            <Network className="size-4" />
            OpenDoorsClass Partner Network
          </p>
          <h1 className="mt-4 max-w-3xl text-3xl font-extrabold sm:text-4xl">
            Trouvez votre centre de formation
          </h1>
          <p className="mt-4 max-w-2xl leading-relaxed text-muted-foreground">
            Découvrez les établissements éducatifs, les centres de langues et les programmes de
            préparation aux examens.
          </p>
          <div className="mt-7 flex flex-col gap-3 sm:flex-row">
            <div className="relative max-w-xl flex-1">
              <Search className="absolute left-3 top-3 size-5 text-muted-foreground" />
              <Input
                aria-label="Rechercher un centre"
                className="h-11 bg-background pl-10"
                placeholder="Nom, langue, formation ou quartier"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <Button
              variant="outline"
              className="h-11 bg-background"
              onClick={near}
              disabled={geoBusy}
            >
              {geoBusy ? (
                <Loader2 className="mr-2 size-4 animate-spin" />
              ) : (
                <Navigation className="mr-2 size-4" />
              )}
              Centres près de moi
            </Button>
          </div>
          {geoError && (
            <p role="status" className="mt-3 text-sm text-muted-foreground">
              {geoError}
            </p>
          )}
          {filters.latitude !== undefined && (
            <Button
              className="mt-3"
              size="sm"
              variant="ghost"
              onClick={() => setFilters(({ latitude, longitude, ...f }) => ({ ...f, page: 0 }))}
            >
              <X className="mr-1 size-4" />
              Retirer la proximité
            </Button>
          )}
        </div>
      </section>
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <div className="flex items-center gap-2 text-sm font-semibold">
          <SlidersHorizontal className="size-4 text-brand-green" />
          Affiner la recherche
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {(
            [
              ["Pays", "country"],
              ["Ville", "city"],
              ["Quartier", "neighborhood"],
              ["Langue", "language"],
            ] as const
          ).map(([label, k]) => (
            <div key={k}>
              <Label className="mb-1.5 block text-xs" htmlFor={`filter-${k}`}>
                {label}
              </Label>
              <Input
                id={`filter-${k}`}
                maxLength={100}
                value={String(filters[k] ?? "")}
                onChange={(e) => change(k, e.target.value)}
              />
            </div>
          ))}
          <div>
            <Label className="mb-1.5 block text-xs">Catégorie</Label>
            <Select
              value={filters.category || "all"}
              onValueChange={(v) => change("category", v === "all" ? "" : v)}
            >
              <SelectTrigger aria-label="Catégorie de centre">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Toutes</SelectItem>
                {categories.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label className="mb-1.5 block text-xs">Mode de formation</Label>
            <Select
              value={filters.mode || "all"}
              onValueChange={(v) => change("mode", v === "all" ? "" : v)}
            >
              <SelectTrigger aria-label="Mode de formation">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tous</SelectItem>
                <SelectItem value="online">En ligne</SelectItem>
                <SelectItem value="in_person">En présentiel</SelectItem>
                <SelectItem value="at_home">À domicile</SelectItem>
                <SelectItem value="in_company">En entreprise</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-b border-border pb-5">
          <div className="flex items-center gap-2">
            <Switch
              id="verified-partners"
              checked={filters.verified ?? false}
              onCheckedChange={(v) => change("verified", v)}
            />
            <Label htmlFor="verified-partners">Partenaires vérifiés</Label>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setSearch("");
              setFilters({});
              setSelected(null);
            }}
          >
            Réinitialiser
          </Button>
        </div>
        <div className="my-5 flex items-center justify-between gap-3">
          <p aria-live="polite" className="text-sm font-semibold">
            {isFetching ? "Recherche en cours…" : `${count} centre${count > 1 ? "s" : ""}`}
          </p>
          <Tabs value={view} onValueChange={setView} className="lg:hidden">
            <TabsList>
              <TabsTrigger value="results">
                <LayoutList className="mr-1 size-4" />
                Résultats
              </TabsTrigger>
              <TabsTrigger value="map">
                <Map className="mr-1 size-4" />
                Carte
              </TabsTrigger>
            </TabsList>
          </Tabs>
        </div>
        {error ? (
          <div role="alert" className="py-12 text-center">
            <p>Impossible de charger cette recherche.</p>
            <Button className="mt-3" variant="outline" onClick={() => void refetch()}>
              Réessayer
            </Button>
          </div>
        ) : (
          <div className="grid gap-6 lg:grid-cols-[1fr_1fr]">
            <div className={`${view === "map" ? "hidden lg:block" : ""}`} aria-busy={isFetching}>
              {!data.rows.length ? (
                <div className="py-16 text-center">
                  <Building2 className="mx-auto size-12 text-brand-green" />
                  <h2 className="mt-5 text-xl font-bold">Aucun centre pour cette recherche</h2>
                  <p className="mx-auto mt-3 max-w-sm text-sm leading-relaxed text-muted-foreground">
                    Les établissements apparaissent ici après leur activation et l’autorisation de
                    leur présentation publique.
                  </p>
                  <Button
                    className="mt-5"
                    variant="outline"
                    onClick={() => {
                      setSearch("");
                      setFilters({});
                    }}
                  >
                    Effacer les filtres
                  </Button>
                </div>
              ) : (
                <div className="space-y-4">
                  {data.rows.map((p) => (
                    <div id={`partner-${p.id}`} key={p.id}>
                      <PublicPartnerCard
                        partner={p}
                        selected={selected === p.id}
                        onSelect={() => {
                          select(p.id);
                          setView("map");
                        }}
                      />
                    </div>
                  ))}
                </div>
              )}
              {count > 20 && (
                <div className="mt-5 flex justify-between">
                  <Button
                    variant="outline"
                    disabled={!page}
                    onClick={() => setFilters((p) => ({ ...p, page: page - 1 }))}
                  >
                    <ArrowLeft className="mr-2 size-4" />
                    Précédent
                  </Button>
                  <Button
                    variant="outline"
                    disabled={(page + 1) * 20 >= count}
                    onClick={() => setFilters((p) => ({ ...p, page: page + 1 }))}
                  >
                    Suivant
                    <ArrowRight className="ml-2 size-4" />
                  </Button>
                </div>
              )}
            </div>
            <div className={`${view === "results" ? "hidden lg:block" : ""}`}>
              <div className="sticky top-24 overflow-hidden rounded-lg border border-border">
                <ClientOnly fallback={<div className="h-[480px] bg-muted" />}>
                  <PartnerMap partners={data.rows} selected={selected} onSelect={select} />
                </ClientOnly>
                {selectedPartner && (
                  <div className="border-t border-border p-3">
                    <PublicPartnerCard partner={selectedPartner} selected />
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
        <section className="mt-12 border-t border-border pt-8">
          <p className="text-sm font-semibold">
            Growing Together. Creating Educational Opportunities.
          </p>
          <p className="mt-3 max-w-3xl text-sm leading-relaxed text-muted-foreground">
            OpenDoorsClass Partner Network rapproche les établissements de formation, les centres de
            langues et les organisations partageant une ambition commune : développer l’accès à
            l’éducation et aux compétences.
          </p>
          <Button variant="outline" asChild className="mt-4">
            <Link to="/contact">Parlons de votre établissement</Link>
          </Button>
        </section>
      </div>
    </>
  );
}
