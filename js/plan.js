// Getting to a walk and timing it. Pure functions, tested in test/. The hills are in Germany, so every clock time is German time.
import { cumulative, nearestOnLine, slice, climb, walkingMinutes } from './geo.js';

const ZONE = 'Europe/Berlin';
// Setting up a date format takes a phone longer than a whole screen, so each is made once.
const DAY = new Intl.DateTimeFormat('sv-SE', { timeZone: ZONE }), TIME = new Intl.DateTimeFormat('en-GB', { timeZone: ZONE, hour: '2-digit', minute: '2-digit' });
export const germanDay = (d = new Date()) => DAY.format(d); // 2026-12-27
export const germanTime = d => TIME.format(d);
/** The moment a German day and clock time stand for, whatever zone the phone is in. */
export function moment(day, time) {
  const want = Date.parse(`${day}T${time}:00Z`); let t = want;
  for (let i = 0; i < 2; i++) t += want - Date.parse(`${germanDay(new Date(t))}T${germanTime(new Date(t))}:00Z`);
  return new Date(t);
}
export const toMin = t => +t.slice(0, 2) * 60 + +t.slice(3, 5);
export const toTime = m => { m = Math.round(m) % 1440; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };
/** Weekday of a date, Sunday is 0. */
export const weekday = day => new Date(day + 'T12:00:00Z').getUTCDay();
export const plusDays = (day, n) => new Date(Date.parse(day + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);

/** A round walk, begun where the way from the stop meets it. */
export function startAt(pts, p) {
  const cum = cumulative(pts), len = cum.at(-1), at = nearestOnLine(pts, cum, p).at; if (at < 30 || at > len - 30) return pts;
  return [...slice(pts, cum, at, len), ...slice(pts, cum, 0, at).slice(1)];
}
/** The whole way from stop to stop. a and b are the walks from the stop to the start and to the end of the route. */
export function fromStop(pts, loop, a, b) {
  if (loop) return [...a, ...startAt(pts, a.at(-1)), ...[...a].reverse()];
  return [...(a || []), ...pts, ...(b ? [...b].reverse() : [])];
}
/** Minutes of walking until d metres along a line. f holds its heights z at distances d. */
export function minutesTo(f, d) {
  let i = f.d.findIndex(x => x >= d); if (i < 0) i = f.d.length - 1; const c = climb(f.z.slice(0, i + 1)); return walkingMinutes(d, c.up, c.down);
}
/** One calendar entry, readable by every calendar app. */
export function toIcs({ id, title, where, text, from, to }) {
  const t = d => d.toISOString().replace(/[-:]|\.\d+/g, ''), e = s => s.replace(/([\\;,])/g, '\\$1').replace(/\n/g, '\\n');
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Siebengebirge//EN', 'BEGIN:VEVENT', `UID:${id}@siebengebirge`, `DTSTAMP:${t(new Date())}`, `DTSTART:${t(from)}`, `DTEND:${t(to)}`, `SUMMARY:${e(title)}`, `LOCATION:${e(where)}`, `DESCRIPTION:${e(text)}`, 'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n');
}
