import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { BarChart3 } from "lucide-react";
import { getPartnerEventStats } from "@/lib/partners.functions";
import { PARTNER_EVENT_LABELS, type PartnerEventType } from "@/lib/partner-tracking";
import { Button } from "@/components/ui/button";

const TYPES = Object.keys(PARTNER_EVENT_LABELS) as PartnerEventType[];
const PERIODS = [7, 30, 90, 365] as const;

export function PartnerStats() {
  const [days, setDays] = useState<number>(30);
  const fetchStats = useServerFn(getPartnerEventStats);
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ["partner-event-stats", days],
    queryFn: () => fetchStats({ data: { days } }),
  });
  const rows = data ?? [];
  const totals = Object.fromEntries(
    TYPES.map((t) => [t, rows.filter((r) => r.event_type === t).reduce((a, r) => a + r.total, 0)]),
  ) as Record<PartnerEventType, number>;
  const partners = [...new Map(rows.map((r) => [r.partner_id, r.partner_name])).entries()].map(
    ([id, name]) => {
      const counts = Object.fromEntries(
        TYPES.map((t) => [t, rows.find((r) => r.partner_id === id && r.event_type === t)?.total ?? 0]),
      ) as Record<PartnerEventType, number>;
      const contacts = TYPES.filter((t) => t !== "profile_view").reduce((a, t) => a + counts[t], 0);
      return { id, name, counts, contacts };
    },
  ).sort((a, b) => b.contacts - a.contacts);
  const max = Math.max(1, ...TYPES.map((t) => totals[t]));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-2">
        {PERIODS.map((p) => (
          <Button key={p} size="sm" variant={days === p ? "default" : "outline"} onClick={() => setDays(p)}>
            {p === 365 ? "12 mois" : `${p} jours`}
          </Button>
        ))}
      </div>
      {isPending ? (
        <p className="text-sm text-muted-foreground">Chargement des statistiques...</p>
      ) : isError ? (
        <div className="text-sm">
          Statistiques indisponibles.{" "}
          <Button variant="link" onClick={() => void refetch()}>Réessayer</Button>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
            {TYPES.map((t) => (
              <div key={t} className="rounded-xl border border-border bg-card p-4 shadow-sm">
                <p className="text-xs text-muted-foreground">{PARTNER_EVENT_LABELS[t]}</p>
                <p className="mt-1 text-2xl font-bold">{totals[t]}</p>
              </div>
            ))}
          </div>
          <section className="rounded-xl border border-border bg-card p-5">
            <h2 className="mb-4 flex items-center gap-2 font-bold">
              <BarChart3 className="size-4 text-brand-green" />
              Répartition des actions
            </h2>
            <div className="space-y-2">
              {TYPES.map((t) => (
                <div key={t} className="grid grid-cols-[8rem_minmax(0,1fr)_3rem] items-center gap-3 text-sm">
                  <span className="truncate">{PARTNER_EVENT_LABELS[t]}</span>
                  <div className="h-3 rounded-full bg-muted">
                    <div className="h-3 rounded-full bg-brand-green" style={{ width: `${(totals[t] / max) * 100}%` }} />
                  </div>
                  <span className="text-right font-semibold">{totals[t]}</span>
                </div>
              ))}
            </div>
          </section>
          <section className="overflow-x-auto rounded-xl border border-border bg-card">
            <table className="w-full min-w-[720px] text-sm">
              <thead className="bg-muted/50 text-left text-xs text-muted-foreground">
                <tr>
                  <th className="p-3">Partenaire</th>
                  {TYPES.map((t) => <th key={t} className="p-3 text-right">{PARTNER_EVENT_LABELS[t]}</th>)}
                </tr>
              </thead>
              <tbody>
                {partners.length === 0 ? (
                  <tr><td colSpan={TYPES.length + 1} className="p-6 text-center text-muted-foreground">Aucun clic enregistré sur cette période.</td></tr>
                ) : partners.map((p) => (
                  <tr key={p.id} className="border-t border-border">
                    <td className="p-3 font-medium">{p.name}</td>
                    {TYPES.map((t) => <td key={t} className="p-3 text-right">{p.counts[t]}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
          <p className="text-xs text-muted-foreground">Un même visiteur qui répète la même action en moins de 30 minutes n’est compté qu’une fois.</p>
        </>
      )}
    </div>
  );
}
