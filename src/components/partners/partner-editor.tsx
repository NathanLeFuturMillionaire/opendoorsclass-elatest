import { useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import {
  Building2,
  Camera,
  Eye,
  Loader2,
  Save,
  ShieldCheck,
  Archive,
  RotateCcw,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { supabase } from "@/integrations/supabase/client";
import {
  emptyPartner,
  partnerSlug,
  partnerSchema,
  isPartnerVerified,
  PARTNER_STATUSES,
  PARTNER_MODELS,
  VERIFICATION_LABELS,
  type PartnerInput,
  type PartnerDetails,
  type PartnerRecord,
  type PartnerCategory,
} from "@/lib/partners";
import { savePartner } from "@/lib/partners.functions";
import { PartnerReviewAdmin } from "@/components/partners/partner-review-admin";

export function PartnerEditor({
  person,
  categories,
  onClose,
  onSaved,
}: {
  person: PartnerRecord | null;
  categories: PartnerCategory[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const [f, setF] = useState<PartnerInput>(() => person ?? emptyPartner(crypto.randomUUID()));
  const [categoryIds, setCategoryIds] = useState(person?.category_ids ?? []);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [tab, setTab] = useState("general");
  const [logo, setLogo] = useState(person?.logo_url ?? null);
  const [cover, setCover] = useState(person?.cover_url ?? null);
  const logoInput = useRef<HTMLInputElement>(null);
  const coverInput = useRef<HTMLInputElement>(null);
  const galleryInput = useRef<HTMLInputElement>(null);
  const save = useServerFn(savePartner);
  const update = <K extends keyof PartnerInput>(k: K, value: PartnerInput[K]) =>
    setF((p) => ({ ...p, [k]: value }));
  const detail = <K extends keyof PartnerDetails>(k: K, value: PartnerDetails[K]) =>
    setF((p) => ({ ...p, details: { ...p.details, [k]: value } }));
  async function upload(file: File | undefined, kind: "logo" | "cover" | "gallery") {
    if (!file) return;
    if (kind === "gallery" && (f.details.gallery_paths ?? []).length >= 12)
      return toast.error("La galerie contient déjà 12 images.");
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type))
      return toast.error("Choisissez une image JPG, PNG ou WebP.");
    if (file.size > 5 * 1024 * 1024) return toast.error("Image trop lourde (5 Mo maximum).");
    setUploading(true);
    try {
      const ext = file.type === "image/jpeg" ? "jpg" : file.type === "image/png" ? "png" : "webp";
      const path = `${f.id}/${kind}-${crypto.randomUUID()}.${ext}`;
      const { error: err } = await supabase.storage
        .from("partner-media")
        .upload(path, file, { contentType: file.type });
      if (err) throw err;
      const { data, error: signError } = await supabase.storage
        .from("partner-media")
        .createSignedUrl(path, 3600);
      if (signError) throw signError;
      if (kind === "gallery")
        setF((p) => ({
          ...p,
          details: { ...p.details, gallery_paths: [...(p.details.gallery_paths ?? []), path] },
        }));
      else {
        update(kind === "logo" ? "logo_path" : "cover_path", path);
        if (kind === "logo") setLogo(data.signedUrl);
        else setCover(data.signedUrl);
      }
    } catch {
      toast.error("Envoi de l’image impossible. Réessayez.");
    } finally {
      setUploading(false);
    }
  }
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const result = partnerSchema.safeParse(f);
    if (!result.success) {
      setError(result.error.issues.map((i) => i.message).join(" "));
      return;
    }
    setBusy(true);
    try {
      await save({
        data: { partner: result.data, category_ids: categoryIds, version: person?.version ?? 0 },
      });
      toast.success("Fiche partenaire enregistrée.");
      onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Enregistrement impossible.");
    } finally {
      setBusy(false);
    }
  }
  const field = (
    label: string,
    k: keyof Pick<PartnerInput, "name" | "slug" | "commercial_name" | "country" | "city">,
    required = false,
  ) => (
    <div className="space-y-1.5">
      <Label htmlFor={`pn-${k}`}>{label}</Label>
      <Input
        id={`pn-${k}`}
        required={required}
        maxLength={k === "slug" ? 200 : 180}
        value={f[k]}
        onChange={(e) => {
          update(k, e.target.value);
          if (k === "name" && !person) update("slug", partnerSlug(e.target.value));
        }}
      />
    </div>
  );
  const contactField = (
    label: string,
    k: keyof Pick<
      PartnerDetails,
      | "email"
      | "phone"
      | "whatsapp"
      | "website"
      | "facebook"
      | "instagram"
      | "linkedin"
      | "neighborhood"
      | "address"
      | "representative"
      | "representative_email"
      | "representative_phone"
    >,
    type = "text",
  ) => (
    <div className="space-y-1.5">
      <Label htmlFor={`pn-${k}`}>{label}</Label>
      <Input
        id={`pn-${k}`}
        type={type}
        value={f.details[k]}
        onChange={(e) => detail(k, e.target.value)}
      />
    </div>
  );
  return (
    <Dialog
      open
      onOpenChange={(o) => {
        if (!o && !busy && !uploading) onClose();
      }}
    >
      <DialogContent className="max-h-[92dvh] w-[calc(100%-1rem)] overflow-y-auto rounded-lg p-4 sm:max-w-3xl sm:p-6">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Building2 className="size-5 text-brand-green" />
            {person ? "Fiche partenaire" : "Ajouter un partenaire"}
          </DialogTitle>
          <DialogDescription>
            {person ? person.name : "OpenDoorsClass Partner Network"}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="min-w-0 space-y-5">
          <Tabs value={tab} onValueChange={setTab}>
            <div className="overflow-x-auto">
              <TabsList className="w-max">
                <TabsTrigger value="general">Établissement</TabsTrigger>
                <TabsTrigger value="contacts">Coordonnées</TabsTrigger>
                <TabsTrigger value="services">Formations</TabsTrigger>
                <TabsTrigger value="verification">Vérification</TabsTrigger>
                <TabsTrigger value="internal">Gestion</TabsTrigger>
                <TabsTrigger value="reviews">Avis et lien</TabsTrigger>
                <TabsTrigger value="preview">
                  <Eye className="mr-1 size-4" />
                  Aperçu
                </TabsTrigger>
              </TabsList>
            </div>
            <TabsContent value="general" className="space-y-5 pt-3">
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex size-20 items-center justify-center overflow-hidden rounded-lg border border-border bg-muted">
                  {logo ? (
                    <img
                      src={logo}
                      alt="Logo du partenaire"
                      className="size-full object-contain p-2"
                    />
                  ) : (
                    <Building2 className="size-7 text-muted-foreground" />
                  )}
                </div>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => logoInput.current?.click()}
                  disabled={uploading}
                >
                  <Camera className="mr-2 size-4" />
                  Logo
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => coverInput.current?.click()}
                  disabled={uploading}
                >
                  <Camera className="mr-2 size-4" />
                  Couverture
                </Button>
                {uploading && <Loader2 className="size-4 animate-spin" />}
                <input
                  ref={logoInput}
                  aria-label="Importer le logo"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  hidden
                  onChange={(e) => void upload(e.target.files?.[0], "logo")}
                />
                <input
                  ref={coverInput}
                  aria-label="Importer la couverture"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  hidden
                  onChange={(e) => void upload(e.target.files?.[0], "cover")}
                />
              </div>
              {cover && (
                <img
                  src={cover}
                  alt="Couverture du partenaire"
                  className="h-36 w-full rounded-lg object-cover"
                />
              )}
              <div className="grid gap-4 sm:grid-cols-2">
                {field("Nom officiel", "name", true)}
                {field("Nom commercial", "commercial_name")}
                {field("Adresse de la fiche", "slug", true)}
                <div className="space-y-1.5">
                  <Label htmlFor="pn-joined">Date d’intégration</Label>
                  <Input
                    id="pn-joined"
                    type="date"
                    value={f.joined_on ?? ""}
                    onChange={(e) => update("joined_on", e.target.value || null)}
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="pn-short">Description courte</Label>
                <Textarea
                  id="pn-short"
                  maxLength={350}
                  value={f.short_description}
                  onChange={(e) => update("short_description", e.target.value)}
                  rows={2}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="pn-description">Présentation détaillée</Label>
                <Textarea
                  id="pn-description"
                  maxLength={12000}
                  value={f.description}
                  onChange={(e) => update("description", e.target.value)}
                  rows={5}
                />
              </div>
              <fieldset className="space-y-3">
                <legend className="mb-2 text-sm font-semibold">Catégories</legend>
                <div className="grid gap-3 sm:grid-cols-2">
                  {categories
                    .filter((c) => c.is_active || categoryIds.includes(c.id))
                    .map((c) => (
                      <label key={c.id} className="flex items-center gap-2 text-sm">
                        <Checkbox
                          checked={categoryIds.includes(c.id)}
                          disabled={!c.is_active && !categoryIds.includes(c.id)}
                          onCheckedChange={(v) =>
                            setCategoryIds((p) =>
                              v ? [...p, c.id] : p.filter((id) => id !== c.id),
                            )
                          }
                        />
                        {c.name}
                        {!c.is_active && (
                          <span className="text-xs text-muted-foreground">(inactive)</span>
                        )}
                      </label>
                    ))}
                </div>
              </fieldset>
            </TabsContent>
            <TabsContent value="contacts" className="space-y-5 pt-3">
              <div className="grid gap-4 sm:grid-cols-2">
                {contactField("E-mail professionnel", "email", "email")}
                {contactField("Téléphone", "phone", "tel")}
                {contactField("WhatsApp", "whatsapp", "tel")}
                {contactField("Site Internet", "website", "url")}
                {field("Pays", "country")}
                {field("Ville", "city")}
                {contactField("Quartier", "neighborhood")}
                {contactField("Adresse physique", "address")}
                {(["latitude", "longitude"] as const).map((k) => (
                  <div key={k} className="space-y-1.5">
                    <Label htmlFor={`pn-${k}`}>{k === "latitude" ? "Latitude" : "Longitude"}</Label>
                    <Input
                      id={`pn-${k}`}
                      type="number"
                      step="any"
                      value={f.details[k] ?? ""}
                      onChange={(e) =>
                        detail(k, e.target.value === "" ? null : Number(e.target.value))
                      }
                    />
                  </div>
                ))}
                {contactField("Facebook", "facebook", "url")}
                {contactField("Instagram", "instagram", "url")}
                {contactField("LinkedIn", "linkedin", "url")}
              </div>
            </TabsContent>
            <TabsContent value="services" className="space-y-4 pt-3">
              <div className="space-y-3">
                <Label>Galerie photos</Label>
                <div className="flex flex-wrap items-center gap-3">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={uploading || (f.details.gallery_paths ?? []).length >= 12}
                    onClick={() => galleryInput.current?.click()}
                  >
                    <Camera className="mr-2 size-4" />
                    Ajouter une photo
                  </Button>
                  <span className="text-xs text-muted-foreground">
                    {(f.details.gallery_paths ?? []).length} / 12
                  </span>
                  <input
                    ref={galleryInput}
                    type="file"
                    hidden
                    accept="image/jpeg,image/png,image/webp"
                    aria-label="Importer une photo de galerie"
                    onChange={(e) => void upload(e.target.files?.[0], "gallery")}
                  />
                </div>
                {(f.details.gallery_paths ?? []).map((path, i) => (
                  <div
                    key={path}
                    className="flex items-center justify-between border-b border-border py-2 text-sm"
                  >
                    <span>Photo {i + 1}</span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        detail(
                          "gallery_paths",
                          (f.details.gallery_paths ?? []).filter((p) => p !== path),
                        )
                      }
                    >
                      Retirer
                    </Button>
                  </div>
                ))}
              </div>
              <div className="flex flex-wrap gap-5">
                {(
                  [
                    ["Formation en ligne", "online"],
                    ["Formation en présentiel", "in_person"],
                    ["Formation à domicile", "at_home"],
                    ["Formation en entreprise", "in_company"],
                  ] as const
                ).map(([label, k]) => (
                  <div key={k} className="flex items-center gap-2">
                    <Switch
                      id={`pn-${k}`}
                      checked={f.details[k] ?? false}
                      onCheckedChange={(v) => detail(k, v)}
                    />
                    <Label htmlFor={`pn-${k}`}>{label}</Label>
                  </div>
                ))}
              </div>
              {(
                [
                  ["Langues enseignées", "languages"],
                  ["Formations proposées", "training"],
                  ["Services disponibles", "services"],
                  ["Horaires", "hours"],
                ] as const
              ).map(([label, k]) => (
                <div key={k} className="space-y-1.5">
                  <Label htmlFor={`pn-${k}`}>{label}</Label>
                  <Textarea
                    id={`pn-${k}`}
                    rows={3}
                    value={f.details[k]}
                    onChange={(e) => detail(k, e.target.value)}
                  />
                </div>
              ))}
              <div className="space-y-4 rounded-xl border border-border bg-muted/30 p-4">
                <div>
                  <h3 className="font-semibold">Inscription et tarifs</h3>
                  <p className="text-xs text-muted-foreground">Affiché sur la fiche publique du partenaire. Laissez vide ce que l’établissement n’a pas communiqué.</p>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  {(
                    [
                      ["Mensualité", "monthly_fee", "Ex. 25 000 FCFA par mois"],
                      ["Frais d’inscription", "registration_fee", "Ex. 10 000 FCFA"],
                    ] as const
                  ).map(([label, k, ph]) => (
                    <div key={k} className="space-y-1.5">
                      <Label htmlFor={`pn-${k}`}>{label}</Label>
                      <Input id={`pn-${k}`} placeholder={ph} maxLength={120} value={f.details[k] ?? ""} onChange={(e) => detail(k, e.target.value)} />
                    </div>
                  ))}
                </div>
                {(
                  [
                    ["Autres précisions sur les tarifs", "fees_note", "Réductions, paiement trimestriel, matériel inclus...", 2],
                    ["Pièces à fournir (une par ligne)", "required_documents", "Copie de la pièce d’identité\nDeux photos d’identité", 4],
                    ["Modalités d’inscription (une étape par ligne)", "enrollment_steps", "Passer au secrétariat\nPasser le test de niveau\nRégler les frais d’inscription", 4],
                  ] as const
                ).map(([label, k, ph, rows]) => (
                  <div key={k} className="space-y-1.5">
                    <Label htmlFor={`pn-${k}`}>{label}</Label>
                    <Textarea id={`pn-${k}`} rows={rows} placeholder={ph.replace(/\\n/g, "\n")} value={f.details[k] ?? ""} onChange={(e) => detail(k, e.target.value)} />
                  </div>
                ))}
              </div>
            </TabsContent>
            <TabsContent value="verification" className="space-y-5 pt-3">
              <div className="flex items-center gap-3 border-b border-border pb-4">
                <ShieldCheck className="size-8 text-brand-green" />
                <div>
                  <h3 className="font-semibold">Vérification administrative</h3>
                  <p className="text-sm text-muted-foreground">
                    {person?.verified_at
                      ? `Dernière vérification : ${new Date(person.verified_at).toLocaleDateString("fr-FR")}`
                      : "Pas encore vérifié"}
                  </p>
                </div>
              </div>
              {Object.entries(VERIFICATION_LABELS).map(([key, label]) => {
                const k = key as keyof typeof VERIFICATION_LABELS;
                return (
                  <label key={k} className="flex items-center gap-3 text-sm">
                    <Checkbox
                      checked={f.verification[k]}
                      onCheckedChange={(v) =>
                        setF((p) => ({
                          ...p,
                          verified: false,
                          verification: { ...p.verification, [k]: v === true },
                        }))
                      }
                    />
                    {label}
                  </label>
                );
              })}
              <div className="space-y-1.5">
                <Label htmlFor="pn-verification-notes">
                  Observations et références des documents
                </Label>
                <Textarea
                  id="pn-verification-notes"
                  value={f.verification.notes}
                  onChange={(e) =>
                    update("verification", { ...f.verification, notes: e.target.value })
                  }
                />
              </div>
              <div className="flex items-center justify-between gap-4 border-t border-border pt-4">
                <Label htmlFor="pn-verified" className="leading-relaxed">
                  Je confirme les vérifications et l’attribution du badge
                </Label>
                <Switch
                  id="pn-verified"
                  checked={f.verified}
                  disabled={!isPartnerVerified(f.verification)}
                  onCheckedChange={(v) => update("verified", v)}
                />
              </div>
            </TabsContent>
            <TabsContent value="internal" className="space-y-5 pt-3">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>Statut</Label>
                  <Select
                    value={f.status}
                    onValueChange={(v) =>
                      setF((p) => ({
                        ...p,
                        status: v as PartnerInput["status"],
                        ...(v !== "active" ? { public_visible: false, featured: false } : {}),
                      }))
                    }
                  >
                    <SelectTrigger aria-label="Statut du partenaire">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {Object.entries(PARTNER_STATUSES).map(([v, l]) => (
                        <SelectItem key={v} value={v}>
                          {l}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Formule principale</Label>
                  <Select
                    value={f.partnership_model}
                    onValueChange={(v) =>
                      update("partnership_model", v as PartnerInput["partnership_model"])
                    }
                  >
                    <SelectTrigger aria-label="Formule de partenariat">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {Object.entries(PARTNER_MODELS).map(([v, l]) => (
                        <SelectItem key={v} value={v}>
                          {l}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                {contactField("Responsable ou représentant", "representative")}
                {contactField("E-mail du représentant", "representative_email", "email")}
                {contactField("Téléphone du représentant", "representative_phone", "tel")}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="pn-terms">Modalités complémentaires du partenariat</Label>
                <Textarea
                  id="pn-terms"
                  value={f.details.complementary_terms}
                  onChange={(e) => detail("complementary_terms", e.target.value)}
                  rows={3}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="pn-notes">Notes internes</Label>
                <Textarea
                  id="pn-notes"
                  value={f.internal_notes}
                  onChange={(e) => update("internal_notes", e.target.value)}
                  rows={3}
                />
              </div>
              <div className="flex items-center justify-between gap-3 border-t border-border pt-4">
                <Label htmlFor="pn-public">Autoriser la présentation publique</Label>
                <Switch
                  id="pn-public"
                  checked={f.public_visible}
                  disabled={f.status !== "active" || !!f.archived_at}
                  onCheckedChange={(v) =>
                    setF((p) => ({ ...p, public_visible: v, ...(!v ? { featured: false } : {}) }))
                  }
                />
              </div>
              <div className="flex items-center justify-between gap-3">
                <Label htmlFor="pn-featured">Mettre en avant sur l’accueil</Label>
                <Switch
                  id="pn-featured"
                  checked={f.featured}
                  disabled={!f.public_visible}
                  onCheckedChange={(v) => update("featured", v)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="pn-order">Ordre de présentation</Label>
                <Input
                  id="pn-order"
                  type="number"
                  min={0}
                  max={10000}
                  value={f.sort_order}
                  onChange={(e) => update("sort_order", Number(e.target.value))}
                />
              </div>
              {person && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    if (
                      !confirm(
                        f.archived_at
                          ? "Restaurer cette fiche ?"
                          : "Archiver ce partenaire et masquer sa présentation ?",
                      )
                    )
                      return;
                    setF((p) => ({
                      ...p,
                      archived_at: p.archived_at ? null : new Date().toISOString(),
                      public_visible: false,
                      featured: false,
                    }));
                  }}
                >
                  {f.archived_at ? (
                    <RotateCcw className="mr-2 size-4" />
                  ) : (
                    <Archive className="mr-2 size-4" />
                  )}
                  {f.archived_at ? "Restaurer la fiche" : "Archiver la fiche"}
                </Button>
              )}
            </TabsContent>
            <TabsContent value="reviews" className="pt-3">
              {person ? <PartnerReviewAdmin partnerId={person.id} isPublic={person.status === "active" && person.public_visible && !person.archived_at} /> : <p className="py-5 text-sm text-muted-foreground">Enregistrez d’abord le partenaire pour générer son lien et recevoir ses avis.</p>}
            </TabsContent>
            <TabsContent value="preview" className="space-y-5 pt-3">
              {cover && (
                <img src={cover} alt={f.name} className="h-44 w-full rounded-lg object-cover" />
              )}
              <div className="flex items-center gap-4">
                {logo ? (
                  <img
                    src={logo}
                    alt={f.name}
                    className="size-16 rounded-lg border border-border object-contain p-2"
                  />
                ) : (
                  <Building2 className="size-12 text-brand-green" />
                )}
                <div>
                  <h2 className="text-xl font-bold">{f.name || "Nom de l’établissement"}</h2>
                  <p className="text-sm text-muted-foreground">
                    {[f.city, f.country].filter(Boolean).join(" · ") ||
                      "Localisation non renseignée"}
                  </p>
                </div>
                {f.verified && isPartnerVerified(f.verification) && (
                  <ShieldCheck className="ml-auto size-6 text-brand-green" />
                )}
              </div>
              <p className="text-muted-foreground">{f.short_description}</p>
              <p className="whitespace-pre-wrap text-sm">{f.description}</p>
              <div className="flex flex-wrap gap-2">
                {categories
                  .filter((c) => categoryIds.includes(c.id))
                  .map((c) => (
                    <span key={c.id} className="text-sm text-brand-green">
                      {c.name}
                    </span>
                  ))}
              </div>
              {f.details.training && (
                <section>
                  <h3 className="font-semibold">Formations</h3>
                  <p className="whitespace-pre-wrap text-sm text-muted-foreground">
                    {f.details.training}
                  </p>
                </section>
              )}
              {f.details.address && <p className="text-sm">{f.details.address}</p>}
              {f.details.hours && <p className="whitespace-pre-wrap text-sm">{f.details.hours}</p>}
            </TabsContent>
          </Tabs>
          {error && (
            <p role="alert" className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">
              {error}
            </p>
          )}
          <div className="flex flex-wrap justify-end gap-2 border-t border-border pt-4">
            <Button type="button" variant="outline" disabled={busy || uploading} onClick={onClose}>
              Annuler
            </Button>
            <Button
              type="submit"
              className="bg-brand-green text-brand-green-foreground hover:bg-brand-green/90"
              disabled={busy || uploading}
            >
              {busy ? (
                <Loader2 className="mr-2 size-4 animate-spin" />
              ) : (
                <Save className="mr-2 size-4" />
              )}
              Enregistrer
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
