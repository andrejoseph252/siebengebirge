/** Sunset as a Date for a day and place, or null. Standard sunrise equation, good to a couple of minutes. */
export function sunset(date, lat = 50.67, lon = 7.23) {
  const rad = Math.PI / 180, day = Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 864e5) + 2440587.5 + .5;
  const n = Math.round(day - 2451545 + .0008), J = n - lon / 360, M = (357.5291 + .98560028 * J) % 360;
  const C = 1.9148 * Math.sin(M * rad) + .02 * Math.sin(2 * M * rad) + .0003 * Math.sin(3 * M * rad), L = (M + C + 180 + 102.9372) % 360;
  const T = 2451545 + J + .0053 * Math.sin(M * rad) - .0069 * Math.sin(2 * L * rad), sd = Math.sin(L * rad) * Math.sin(23.44 * rad);
  const cw = (Math.sin(-.833 * rad) - Math.sin(lat * rad) * sd) / (Math.cos(lat * rad) * Math.cos(Math.asin(sd)));
  if (Math.abs(cw) > 1) return null;
  return new Date((T + Math.acos(cw) / rad / 360 - 2440587.5) * 864e5);
}
