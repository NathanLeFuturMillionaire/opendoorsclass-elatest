import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Camera, Star, CheckCircle2, Loader2, ArrowLeft, Building2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { partnerReviewSchema, REVIEW_PHOTO_MAX_BYTES } from "@/lib/partner-reviews";
import { submitPartnerReview } from "@/lib/partner-reviews.functions";

export function PartnerReviewForm({ code, centre }: { code: string; centre: { name: string; slug: string } }) {
  const [name, setName] = useState("");
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [recommend, setRecommend] = useState("");
  const [consent, setConsent] = useState(false);
  const [photo, setPhoto] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [identity, setIdentity] = useState<{ visitor: string; id: string } | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const send = useServerFn(submitPartnerReview);
  useEffect(() => {
    let visitor: string = crypto.randomUUID();
    let id: string = crypto.randomUUID();
    try {
      visitor = localStorage.getItem("pn-review-visitor") || visitor;
      id = localStorage.getItem(`pn-review-request:${code}`) || id;
      localStorage.setItem("pn-review-visitor", visitor);
      localStorage.setItem(`pn-review-request:${code}`, id);
    } catch { /* Submission still works when browser storage is unavailable. */ }
    setIdentity({ visitor, id });
  }, [code]);
  useEffect(() => {
    if (!photo) { setPreview(""); return; }
    const url = URL.createObjectURL(photo);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);
  async function choose(file?: File) {
    if (!file) return;
    if (!file.size || file.size > REVIEW_PHOTO_MAX_BYTES || !["image/jpeg", "image/png", "image/webp"].includes(file.type)) { setError("Choisissez une photo JPG, PNG ou WebP de 2 Mo maximum."); return; }
    try {
      const image = await createImageBitmap(file);
      image.close();
      setPhoto(file); setError("");
    } catch { setError("Cette image ne peut pas être lue. Choisissez une autre photo."); }
  }
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy || !identity) return;
    const parsed = partnerReviewSchema.safeParse({ code, ...identity, display_name: name, rating, comment, would_recommend: recommend === "yes" ? true : recommend === "no" ? false : undefined, consent });
    if (!parsed.success) { setError(parsed.error.issues[0]?.message ?? "Complétez le formulaire."); return; }
    if (!photo) { setError("Votre photo de profil est obligatoire."); return; }
    setBusy(true); setError("");
    try {
      const form = new FormData();
      for (const [k, v] of Object.entries(parsed.data)) form.set(k, String(v));
      form.set("photo", photo);
      const result = await send({ data: form });
      if (!result.ok) { setError(result.error); return; }
      setDone(true);
    } catch { setError("L’envoi a échoué. Vos informations sont conservées, réessayez."); }
    finally { setBusy(false); }
  }
  return <>
    <header className="border-b border-border bg-brand-green-soft px-4 py-10 sm:py-14">
      <div className="mx-auto max-w-3xl"><p className="flex items-center gap-2 text-xs font-bold uppercase text-brand-green"><Building2 className="size-4" />OpenDoorsClass Partner Network</p><h1 className="mt-4 break-words text-2xl font-extrabold sm:text-3xl">{centre.name}</h1><p className="mt-3 font-semibold">Votre expérience compte</p></div>
    </header>
    <div className="mx-auto max-w-3xl px-4 py-8 sm:py-12">
      {done ? <div className="py-8 text-center" role="status"><CheckCircle2 className="mx-auto size-14 text-brand-green" /><h2 className="mt-5 text-2xl font-bold">Merci pour votre avis !</h2><p className="mt-3 text-muted-foreground">Votre avis a été reçu. Il apparaîtra sur la fiche du centre après validation.</p><Button asChild className="mt-6"><Link to="/partners/$slug" params={{ slug: centre.slug }}>Voir la fiche du centre</Link></Button></div> : <form onSubmit={submit} className="space-y-8">
        <fieldset disabled={busy} className="space-y-8">
          <div className="flex flex-wrap items-center gap-5">
            <Button type="button" variant="outline" aria-label="Ajouter une photo de profil" className="size-24 shrink-0 overflow-hidden rounded-full p-0" onClick={() => input.current?.click()}>{preview ? <img src={preview} alt="Votre photo de profil" className="size-full object-cover" /> : <Camera className="size-7 text-brand-green" />}</Button>
            <div><Label htmlFor="partner-review-photo" className="font-semibold">Photo de profil obligatoire</Label><p className="mt-1 text-xs text-muted-foreground">JPG, PNG ou WebP · 2 Mo maximum</p><Button type="button" variant="ghost" size="sm" className="mt-2" onClick={() => input.current?.click()}>{photo ? "Changer la photo" : "Choisir ma photo"}</Button></div>
            <input ref={input} id="partner-review-photo" type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={e => void choose(e.target.files?.[0])} />
          </div>
          <div className="space-y-2"><Label htmlFor="partner-review-name">Votre prénom public</Label><Input id="partner-review-name" autoComplete="given-name" required minLength={2} maxLength={80} value={name} onChange={e => setName(e.target.value)} /></div>
          <div><p id="review-rating-label" className="font-semibold">Quelle note donnez-vous au centre ?</p><div role="radiogroup" aria-labelledby="review-rating-label" className="mt-3 flex gap-2" onKeyDown={e => { if (e.key === "ArrowRight" || e.key === "ArrowUp") { e.preventDefault(); setRating(v => Math.min(5, v + 1)); } if (e.key === "ArrowLeft" || e.key === "ArrowDown") { e.preventDefault(); setRating(v => Math.max(1, v - 1)); } }}>
            {[1, 2, 3, 4, 5].map(n => <Button key={n} type="button" variant="ghost" size="icon" role="radio" aria-label={`${n} étoile${n > 1 ? "s" : ""}`} aria-checked={rating === n} className="size-11" onClick={() => setRating(n)}><Star className={`size-9 ${n <= rating ? "fill-brand-yellow text-brand-yellow" : "text-muted-foreground/50"}`} /></Button>)}
          </div><p className="mt-2 text-sm text-muted-foreground">{rating ? `${rating} sur 5` : "Choisissez de 1 à 5 étoiles"}</p></div>
          <div className="space-y-2"><Label htmlFor="partner-review-comment">Votre commentaire</Label><Textarea id="partner-review-comment" required minLength={10} maxLength={2000} rows={5} value={comment} onChange={e => setComment(e.target.value)} /><p className="text-right text-xs text-muted-foreground">{comment.length} / 2 000</p></div>
          <div><p id="review-recommend-label" className="font-semibold">Recommanderiez-vous ce centre ?</p><RadioGroup aria-labelledby="review-recommend-label" value={recommend} onValueChange={setRecommend} className="mt-3 flex flex-wrap gap-6"><div className="flex items-center gap-2"><RadioGroupItem value="yes" id="pn-review-yes" /><Label htmlFor="pn-review-yes">Oui</Label></div><div className="flex items-center gap-2"><RadioGroupItem value="no" id="pn-review-no" /><Label htmlFor="pn-review-no">Non</Label></div></RadioGroup></div>
          <div className="flex items-start gap-3 border-t border-border pt-5"><Checkbox id="pn-review-consent" checked={consent} onCheckedChange={v => setConsent(v === true)} /><Label htmlFor="pn-review-consent" className="text-sm leading-relaxed">J’ai fréquenté ce centre et j’accepte la publication de mon prénom, de ma photo et de mon avis sur sa fiche après validation.</Label></div>
        </fieldset>
        {error && <p role="alert" className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
        <Button type="submit" disabled={busy || !identity} className="w-full bg-brand-green text-brand-green-foreground hover:bg-brand-green/90">{busy && <Loader2 className="mr-2 size-4 animate-spin" />}{busy ? "Envoi en cours" : "Envoyer mon avis"}</Button>
      </form>}
      <Button asChild variant="ghost" size="sm" className="mt-6"><Link to="/partners/$slug" params={{ slug: centre.slug }}><ArrowLeft className="mr-2 size-4" />Retour au centre</Link></Button>
    </div>
  </>;
}