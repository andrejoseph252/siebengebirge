// The weather of the hills. Two fixed spots stand for the area, one by the Rhine and one on its highest hill, so the phone never tells anyone where it is.
// Pure functions, tested in test/. The forecast is that of the German Weather Service, by way of open-meteo.com.
import { toMin, toTime, plusDays, germanDay, germanTime } from './plan.js';
import { sunrise, sunset } from './sun.js';

export const LOW = 55, HIGH = 460; // the heights of the two spots
export const ASK = `https://api.open-meteo.com/v1/forecast?latitude=50.675,50.6817&longitude=7.19,7.2486&elevation=${LOW},${HIGH}&hourly=temperature_2m,precipitation,snowfall,weather_code,cloud_cover,wind_gusts_10m&models=dwd_icon_seamless&timezone=Europe%2FBerlin&forecast_days=8`;
export const WET = .1; // millimeters in an hour

/** One entry for each hour of the clock. Rain, snow and gusts are given for the hour that has passed, so they are moved to the hour in which they fall. */
export function readSky(json, at = Date.now()) {
  if (!Array.isArray(json) || json.length < 2 || !json[0].hourly?.time?.length) throw new Error('no forecast');
  const [a, b] = json.map(p => p.hourly), hours = {}, max = (k, i) => Math.max(a[k][i], b[k][i]);
  for (let i = 0; i < a.time.length - 1; i++) {
    if ([a, b].some(p => p.temperature_2m[i] == null || p.precipitation[i + 1] == null || p.cloud_cover[i] == null)) continue;
    const code = [a.weather_code[i], b.weather_code[i], a.weather_code[i + 1], b.weather_code[i + 1]];
    hours[a.time[i].slice(0, 13)] = { lo: a.temperature_2m[i], hi: b.temperature_2m[i], rain: max('precipitation', i + 1), snow: max('snowfall', i + 1), cloud: (a.cloud_cover[i] + b.cloud_cover[i]) / 2, gust: Math.round(max('wind_gusts_10m', i + 1)), fog: code[0] === 45 || code[0] === 48, storm: code.some(c => c >= 95) };
  }
  if (!Object.keys(hours).length) throw new Error('no forecast'); return { at, hours };
}
const two = n => String(n).padStart(2, '0');
export const hourOf = (sky, day, h) => sky?.hours[`${h > 23 ? plusDays(day, 1) : day}T${two(h % 24)}`] || null;
export const KIND = { sun: 'Sunny', part: 'Some sun', cloud: 'Cloudy', fog: 'Fog', drizzle: 'Light rain', rain: 'Rain', snow: 'Snow', storm: 'Thunderstorm' };
export const isWet = h => h.rain >= WET - 1e-9;
export const kindOf = h => h.storm ? 'storm' : isWet(h) ? h.snow > 0 ? 'snow' : h.rain < .5 ? 'drizzle' : 'rain' : h.fog ? 'fog' : h.cloud < 25 ? 'sun' : h.cloud < 70 ? 'part' : 'cloud';
/** Sunrise and sunset in minutes of the German day. */
export const light = day => ({ rise: toMin(germanTime(sunrise(day))), set: toMin(germanTime(sunset(day))) });
/** The hours that have daylight in them, each with its number. */
export function dayHours(sky, day, from = 0) { const { rise, set } = light(day), out = []; for (let h = Math.floor(Math.max(rise, from) / 60); h * 60 < set; h++) { const x = hourOf(sky, day, h); if (x) out.push({ h, ...x }); } return out; }
/** What a walker wants to know first: on the way, how long it stays dry. For a day ahead, or in the rain, the longest dry time. from: the minute of the day it starts to matter. */
export function outlook(sky, day, from = 0) {
  const l = dayHours(sky, day, from); if (!l.length) return ''; const wet = l.map(isWet), late = from > light(day).rise, end = late ? 'until dark' : 'all day', word = l.some((h, i) => wet[i] && !(h.snow > 0)) ? 'Rain' : 'Snow', at = i => `${l[i].h}:00`;
  if (!wet.includes(true)) return `Dry ${end}`; if (!wet.includes(false)) return `${word} ${end}`;
  if (!wet[0] && late) return `Dry until ${at(wet.indexOf(true))}`;
  let best = [0, 0]; for (let i = 0; i < l.length; i++) { let j = i; while (wet[j] === false) j++; if (j - i > best[1] - best[0]) best = [i, j]; }
  if (best[1] - best[0] < 2) return `${word} on and off`; // an hour alone between showers is no dry spell
  return !best[0] ? `Dry until ${at(best[1])}` : best[1] === l.length ? `Dry from ${at(best[0])}` : `Dry ${at(best[0])} to ${at(best[1])}`;
}
export function dayTemps(sky, day) { const l = dayHours(sky, day); return l.length ? { min: Math.round(Math.min(...l.map(h => h.hi))), max: Math.round(Math.max(...l.map(h => h.lo))) } : null; }
/** The day that matters now: today, and tomorrow once the light is nearly gone. */
export function nextDay(now = new Date()) { const day = germanDay(now), m = toMin(germanTime(now)), { rise, set } = light(day); return m > set - 45 ? { day: plusDays(day, 1), when: 'Tomorrow' } : m < rise ? { day, when: 'Today' } : { day, when: '', from: m }; }
/** The few words on the opening screen. */
export function glance(sky, now = new Date()) {
  const n = nextDay(now), said = outlook(sky, n.day, n.from), l = dayHours(sky, n.day, n.from); if (!said) return null;
  if (n.from != null) return { ...n, kind: kindOf(l[0]), t: `${Math.round(l[0].lo)}°`, said };
  const c = {}; for (const h of l) { const k = kindOf(h); c[k] = (c[k] || 0) + 1; } return { ...n, kind: Object.entries(c).sort((a, b) => b[1] - a[1])[0][0], t: `${n.when}, ${dayTemps(sky, n.day).max}°`, said };
}
/** The days with a forecast for their whole daylight. */
export const days = (sky, now = new Date()) => { const d0 = germanDay(now), out = []; for (let i = 0; i < 9; i++) { const d = plusDays(d0, i), { rise, set } = light(d); if (hourOf(sky, d, Math.floor(rise / 60)) && hourOf(sky, d, Math.floor((set - 1) / 60))) out.push(d); } return out; };
/** The weather at a height, at a minute counted from the start of a day. */
export function at(sky, day, min, z = LOW) {
  const h = hourOf(sky, day, Math.floor(min / 60)), n = hourOf(sky, day, Math.floor(min / 60) + 1) || h; if (!h) return null; const u = min % 60 / 60, lo = h.lo + (n.lo - h.lo) * u, hi = h.hi + (n.hi - h.hi) * u;
  return { ...h, t: lo + (hi - lo) * Math.max(0, Math.min(1, (z - LOW) / (HIGH - LOW))), lo, hi };
}
/** A walk through the weather. where: meters after a number of minutes. Gives the wet stretches in meters, and the hours of the clock on the way. */
export function onTheWay(sky, day, t0, minutes, where, len) {
  const wet = [], marks = [], end = t0 + minutes; let known = true, gust = 0;
  for (let h = Math.floor(t0 / 60); h * 60 < end; h++) {
    const x = hourOf(sky, day, h); if (!x) { known = false; break; } gust = Math.max(gust, x.gust);
    const a = where(Math.max(0, h * 60 - t0)), b = Math.min(len, where(Math.min(minutes, h * 60 + 60 - t0))); if (isWet(x)) { const l = wet.at(-1); if (l && a - l.b < 1) { l.b = b; l.snow &&= x.snow > 0; } else wet.push({ a, b, snow: x.snow > 0 }); }
    if (h * 60 >= t0) marks.push({ h, at: a });
  }
  if (!known) return null; const sum = wet.reduce((n, w) => n + w.b - w.a, 0), word = wet.length && wet.every(w => w.snow) ? 'Snow' : 'Rain', k = m => `${(m / 1000).toFixed(1)} km`;
  const said = !wet.length ? 'Dry the whole way' : sum > len * .95 ? `${word} the whole way` : wet.length > 1 ? `${word} on and off` : wet[0].a < 50 ? `${word} for the first ${k(wet[0].b)}` : wet[0].b > len - 50 ? `${word} from ${k(wet[0].a)} on` : `${word} between ${k(wet[0].a)} and ${k(wet[0].b)}`;
  return { wet, marks, said, gust };
}
export const clockAt = m => toTime(m).replace(/^0/, '');
