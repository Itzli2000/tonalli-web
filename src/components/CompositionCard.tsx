import { useState } from 'react';
import { Link } from 'react-router';
import type { Body } from '@/api/body';
import { comparedWeeks, spanOf, type ComparisonKind } from '@/change';
import { CompositionLines } from '@/charts/CompositionLines';
import { isDrawn } from '@/charts/is-drawn';
import { ComparisonTable } from '@/components/ComparisonTable';
import { HollowDotNote } from '@/components/HollowDotNote';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Empty, EmptyContent, EmptyDescription } from '@/components/ui/empty';
import { formatShortPastDay, weekStart } from '@/dates';
import { useKeepPeriod } from '@/hooks/use-period';
import { oneDecimal } from '@/numbers';

type Mass = Body['composition']['fatMass'];

interface CompositionCardProps {
  composition: Body['composition'];
  /** Whether the period goes by days, and not by complete weeks. */
  byDays?: boolean;
  stages: Body['stages'];
  /** null without "Comparar". */
  comparisonKind: ComparisonKind | null;
  asOf: string;
  /** Whether the CSV of the scale was ever uploaded. */
  uploaded: boolean;
  /** The first day with muscle mass in the whole history; null without any. */
  muscleMassSince: string | null;
  animate: boolean;
}

/** How fat and muscle mass changed in the period. Before the first upload, only an invitation. */
export function CompositionCard({ uploaded, ...report }: CompositionCardProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>Composición</h2>
        </CardTitle>
        <CardDescription>Masa grasa y masa muscular, en kg</CardDescription>
      </CardHeader>
      {uploaded ? <Masses {...report} /> : <Invitation byDays={report.byDays} />}
    </Card>
  );
}

function Invitation({ byDays }: { byDays?: boolean }) {
  const keep = useKeepPeriod();
  return (
    <Empty className="gap-3">
      <EmptyDescription>Aquí verás si lo que baja es grasa o músculo{byDays ? '' : ', semana a semana'}.</EmptyDescription>
      <EmptyContent>
        <Button asChild variant="link" className="h-auto min-h-11 px-0 whitespace-normal">
          <Link to={keep('/ajustes')}>Sube tu CSV de la báscula en Ajustes</Link>
        </Button>
      </EmptyContent>
    </Empty>
  );
}

function Masses({ composition: { fatMass, muscleMass }, byDays = false, stages, comparisonKind, asOf, muscleMassSince, animate }: Omit<CompositionCardProps, 'uploaded'>) {
  const [stagesNote, setStagesNote] = useState<string | null>(null);
  const csvStart = csvStartOf(muscleMass.series, muscleMassSince, byDays);
  const hollow = [fatMass, muscleMass].some(({ series }) => series?.points.some(({ value, lowConfidence }) => value !== null && lowConfidence));
  return (
    <CardContent>
      <dl className="grid grid-cols-2 gap-3">
        <Headline name="Masa grasa" metric={fatMass} byDays={byDays} />
        <Headline name="Masa muscular" metric={muscleMass} byDays={byDays} />
      </dl>
      <CompositionLines fatMass={fatMass} muscleMass={muscleMass} byDays={byDays} stages={stages} animate={animate} onStagesNote={setStagesNote} />
      {comparisonKind && <Compared fatMass={fatMass} muscleMass={muscleMass} kind={comparisonKind} byDays={byDays} asOf={asOf} />}
      <div className="flex flex-col gap-1.5 text-[13px] leading-normal text-muted-foreground">
        <p>La masa grasa sale de tu peso y tu grasa en Salud; la muscular, del CSV de tu báscula.</p>
        {csvStart && <p>Tu CSV empieza {byDays ? 'el' : 'la semana del'} {formatShortPastDay(csvStart, asOf)}: antes no hay masa muscular.</p>}
        {/* The bands are under the muscle chart: without it there are none. */}
        {stages.length > 0 && isDrawn(muscleMass) && <p>{['Abajo, tus etapas.', stagesNote].filter(Boolean).join(' ')}</p>}
        {hollow && <HollowDotNote readings="pesajes" />}
      </div>
    </CardContent>
  );
}

/** The first day with muscle mass, or the Monday of its week, when the chart has something before it; null otherwise. */
function csvStartOf(series: Mass['series'], since: string | null, byDays: boolean): string | null {
  if (!series || !since || since > series.range.to) return null;
  const start = byDays ? since : weekStart(since);
  return start > series.range.from ? start : null;
}

/**
 * The change of one mass in the period, in words: not signs or colors. The API gives no change with one week of data,
 * or one day by days, and then its value is the headline. Without a week with data, its latest is older.
 */
function Headline({ name, metric, byDays }: { name: string; metric: Mass; byDays: boolean }) {
  const { latest, change } = metric;
  const value = latest && isDrawn(metric) ? `${oneDecimal.format(latest.value)} kg` : null;
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <dt className="text-[13px] text-muted-foreground">{name}</dt>
      <dd className="text-[22px] leading-tight font-semibold tabular-nums">{change ? changeWords(change.delta) : (value ?? 'Sin datos')}</dd>
      {value && (
        <dd className="text-[13px] leading-normal text-muted-foreground tabular-nums">
          {change ? (
            <>
              <span className="block">En {spanOf(change)}</span>
              <span className="block">Ahora {value}</span>
            </>
          ) : (
            `${byDays ? 'Un solo día' : 'Una sola semana'} con datos en este periodo`
          )}
        </dd>
      )}
    </div>
  );
}

const changeWords = (delta: number) => (delta === 0 ? 'Igual' : `${oneDecimal.format(Math.abs(delta))} kg ${delta < 0 ? 'menos' : 'más'}`);

/** Before, now and change of both masses. */
function Compared({ fatMass, muscleMass, kind, byDays, asOf }: { fatMass: Mass; muscleMass: Mass; kind: ComparisonKind; byDays: boolean; asOf: string }) {
  const masses = [
    { name: 'Masa grasa', comparison: fatMass.comparison },
    { name: 'Masa muscular', comparison: muscleMass.comparison },
  ];
  const rows = masses.flatMap(({ name, comparison }) => {
    if (comparison?.status !== 'ok') return [];
    const { before, now, change, beforeRange, nowRange } = comparison;
    return before === null || now === null || change === null ? [] : [{ name, before, now, change, beforeRange, nowRange }];
  });
  // In first against last each mass has its own weeks. The head says them only when they are the same.
  const weeks = rows.map((row) => comparedWeeks(kind, { status: 'ok', ...row }, asOf));
  const sameWeeks = new Set(weeks.map(({ before, now }) => `${before} ${now}`)).size === 1;
  return (
    <>
      <ComparisonTable
        caption="Composición"
        kind={kind}
        figures={byDays ? 'Promedio' : undefined}
        asOf={asOf}
        status={rows.length > 0 ? 'ok' : 'no_data_to_compare'}
        beforeRange={sameWeeks ? rows[0].beforeRange : null}
        nowRange={sameWeeks ? rows[0].nowRange : null}
        rows={rows.map((row, i) => ({
          ...row,
          note: !sameWeeks && weeks[i].before ? `${weeks[i].before} contra ${weeks[i].now}` : undefined,
        }))}
        format={(value) => `${oneDecimal.format(value)}\u00a0kg`}
      />
      {rows.length === 1 && (
        <p className="text-[13px] leading-normal text-muted-foreground">
          {masses.find(({ name }) => name !== rows[0].name)!.name}: sin datos para comparar.
        </p>
      )}
    </>
  );
}
