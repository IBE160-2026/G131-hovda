/**
 * Sammenligner to ISO-tidspunkter som tid, ikke som tekst. PostgREST gir `…10:00:00+00:00` for et helt
 * sekund og `…10:00:00.5+00:00` ellers, og som tekst kommer det første etter det andre (retro Epic 4 G12,
 * Epic 5 H1). Negativ når `a` er før `b`, 0 når de er like, positiv når `a` er etter. Et ugyldig
 * tidspunkt kaster, som `osloDate` i `studyPlan.ts`, i stedet for å gi en vilkårlig rekkefølge.
 */
export function compareInstants(a: string, b: string): number {
  return toMs(a) - toMs(b);
}

function toMs(isoTimestamp: string): number {
  const ms = Date.parse(isoTimestamp);
  if (Number.isNaN(ms)) throw new Error(`Ugyldig tidspunkt: ${isoTimestamp}`);
  return ms;
}
