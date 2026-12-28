/** Sunset and sunrise as a Date for a day such as 2026-12-26 and a place, or null. Standard sunrise equation, good to a couple of minutes. */
export const sunset = (day, lat, lon) => edge(day, 1, lat, lon), sunrise = (day, lat, lon) => edge(day, -1, lat, lon);
function edge(day, side, lat = 50.67, lon = 7.23) {
  const rad = Math.PI / 180, noon = Date.parse(day + 'T12:00:00Z') / 864e5 + 2440587.5;
  const n = Math.round(noon - 2451545 + .0008), J = n - lon / 360, M = (357.5291 + .98560028 * J) % 360;
  const C = 1.9148 * Math.sin(M * rad) + .02 * Math.sin(2 * M * rad) + .0003 * Math.sin(3 * M * rad), L = (M + C + 180 + 102.9372) % 360;
  const T = 2451545 + J + .0053 * Math.sin(M * rad) - .0069 * Math.sin(2 * L * rad), sd = Math.sin(L * rad) * Math.sin(23.44 * rad);
  const cw = (Math.sin(-.833 * rad) - Math.sin(lat * rad) * sd) / (Math.cos(lat * rad) * Math.cos(Math.asin(sd)));
  if (Math.abs(cw) > 1) return null;
  return new Date((T + side * Math.acos(cw) / rad / 360 - 2440587.5) * 864e5);
}

/** Where the sun stands at a moment, in degrees: above the horizon with the bending of the air, and round from north by east. Good to about a hundredth of a degree. */
export function sunAt(t, lat = 50.67, lon = 7.23) {
  const R = Math.PI / 180, d = +t / 864e5 + 2440587.5 - 2451545, M = (357.5291 + .98560028 * d) * R, L = (280.4665 + .98564736 * d) * R + (1.9148 * Math.sin(M) + .02 * Math.sin(2 * M)) * R, tilt = 23.439 * R;
  const dec = Math.asin(Math.sin(tilt) * Math.sin(L)), ra = Math.atan2(Math.cos(tilt) * Math.sin(L), Math.cos(L)), H = (280.46062 + 360.98564737 * d + lon) * R - ra, p = lat * R;
  const a = Math.asin(Math.sin(p) * Math.sin(dec) + Math.cos(p) * Math.cos(dec) * Math.cos(H)) / R, az = Math.atan2(-Math.sin(H), Math.tan(dec) * Math.cos(p) - Math.sin(p) * Math.cos(H)) / R;
  return { alt: a + (a > -1 ? .0167 / Math.tan((a + 10.3 / (a + 5.11)) * R) : 0), az: (az + 360) % 360 };
}
