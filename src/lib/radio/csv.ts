import type { AirplayEventView } from './airplayQuery';
export function csvCell(value: string | number | null | undefined): string {
  let text = String(value ?? '');
  if (/^[\s\uFEFF]*[=+\-@]|^[\t\r\n]/.test(text)) text = "'" + text;
  return '"' + text.replaceAll('"', '""') + '"';
}
export function airplayCsv(events: AirplayEventView[]): string {
  const rows = events.map(e => [e.artistName, e.releaseTitle ?? e.rawTitle, e.stationName,
    e.country, e.observedAt, e.confidence].map(csvCell).join(','));
  return 'artist,release,station,country,observed_at,confidence\r\n' + rows.join('\r\n');
}
