import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { PartnerReviewForm } from "@/components/partners/partner-review-form";
import { getPartnerReviewContext } from "@/lib/partner-reviews.functions";
import { reviewCodeSchema } from "@/lib/partner-reviews";
import { directoryMeta } from "@/lib/partner-directory";

const options = (code: string) => queryOptions({ queryKey: ["partner-review-context", code], queryFn: () => getPartnerReviewContext({ data: { code } }) });
export const Route = createFileRoute("/avis/$code")({
  loader: async ({ context, params }) => {
    if (!reviewCodeSchema.safeParse(params.code).success) throw notFound();
    const centre = await context.queryClient.ensureQueryData(options(params.code));
    if (!centre) throw notFound();
    return centre;
  },
  head: ({ loaderData }) => ({ meta: [
    ...directoryMeta(loaderData ? `Votre avis sur ${loaderData.name} | OpenDoorsClass` : "Lien d’avis indisponible | OpenDoorsClass", "Partagez votre expérience dans un centre partenaire OpenDoorsClass : photo, note sur cinq étoiles, commentaire et recommandation."),
    { name: "robots", content: "noindex, nofollow" },
  ] }),
  notFoundComponent: () => <div className="mx-auto max-w-xl px-4 py-20 text-center"><h1 className="text-2xl font-bold">Ce lien d’avis n’est pas disponible</h1><p className="mt-3 text-muted-foreground">Le centre n’est pas encore publié ou ce lien n’existe pas.</p><Button asChild variant="outline" className="mt-6"><Link to="/partners">Voir les centres</Link></Button></div>,
  errorComponent: ({ reset }) => <div className="px-4 py-20 text-center"><h1 className="text-2xl font-bold">Formulaire temporairement indisponible</h1><Button className="mt-5" onClick={reset}>Réessayer</Button></div>,
  component: ReviewPage,
});
function ReviewPage() {
  const { code } = Route.useParams();
  const { data } = useSuspenseQuery(options(code));
  if (!data) return null;
  return <PartnerReviewForm key={code} code={code} centre={data} />;
}