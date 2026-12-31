/*
 * Choosing a walk by the time one has and what one feels like. What each route offers comes from data/walks.json (tools/walks/): m the minutes
 * from stop to stop, why one line on it, w how much it is about something (3 the point of the walk, 1 something on the way) with the proof for
 * the card, inn the inns on the way.
 */
export const TIMES = [[60, 0, 90, '1 hour'], [120, 85, 150, '2 hours'], [180, 145, 210, '3 hours'], [240, 205, 272, '4 hours'], [300, 250, 340, '5 hours'], [480, 330, Infinity, 'All day']];
/** Each wish: the word on the choosing page, and how it reads after the time. */
export const WISHES = { any: ['Anything', ', open to anything'], views: ['Big views', ' with big views'], castle: ['Castles, abbeys', ' past old ruins'], inn: ['Inns', ' with an inn'], forest: ['Deep forest', ' in deep forest'], wine: ['Vineyards', ' through vineyards'], rock: ['Rocks, old mines', ' by rocks and mines'], water: ['Streams, ravines', ' along wild streams'], fresh: ['New paths', ' on new paths'] };
export const say = (h, wish) => [TIMES[h - 1][3], WISHES[wish][1]];

const fits = (r, h) => r.m >= TIMES[h - 1][1] && r.m <= TIMES[h - 1][2], off = (r, h) => { const [t, a, b] = TIMES[h - 1]; return fits(r, h) ? 0 : r.m < a ? a - r.m : r.m - b; };
const count = n => ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six'][n] || n;
/**
 * walks: [{ id, m, why, w, inn, cells }], cells a set of the squares a route touches. inns: id to { name, open }. fresh: id to the share that is
 * still new, 0 to 1, where known. walked: whether anything has been walked at all.
 */
export function chooser({ walks, inns = {}, fresh = () => null, walked = false }) {
  const best = r => Object.values(r.w).sort((a, b) => b[0] - a[0])[0];
  /** How well a route meets a wish, 0 for not at all, and what the card says about it. */
  const meets = (r, wish) => {
    if (wish === 'any') { const b = best(r); return [1 + Object.values(r.w).filter(x => x[0] > 1).length * .4, b ? b[1] : r.inn ? meets(r, 'inn')[1] : '']; }
    if (wish === 'inn') { if (!r.inn) return [0]; const l = r.inn.map(i => inns[i]), open = l.filter(i => i.open).length; const name = open ? l.filter(i => i.open) : l; return [open ? 2 + Math.min(open, 3) * .3 : .5, (name.length > 2 ? `${name[0].name} and ${name.length - 1} more` : name.map(i => i.name).join(', ')) + (open ? '' : ', closed today')]; }
    if (wish === 'fresh') { const f = fresh(r.id); return f == null || f < .35 ? [0] : [f * 3, `${Math.round(f * 100)}% new for you`]; }
    return r.w[wish] || [0];
  };
  const score = (r, h, wish) => { const f = fresh(r.id); return meets(r, wish)[0] - off(r, h) / 20 - Math.min(1, Math.abs(r.m - TIMES[h - 1][0]) / 120) * .5 - (walked && f != null && f < .5 ? 2 : 0); };
  const same = (a, b) => { let n = 0; for (const c of a.cells || []) if (b.cells.has(c)) n++; return n / Math.min(a.cells?.size || 1, b.cells?.size || 1); };
  const all = (h, wish) => walks.filter(r => fits(r, h) && meets(r, wish)[0] > 0);
  return {
    wishes: () => Object.keys(WISHES).filter(k => k !== 'fresh' || walked), count: (h, wish) => all(h, wish).length, all,
    /** Three walks that differ from each other, the others that fit, and a line when fewer than three do. */
    choose(h, wish) {
      const hit = all(h, wish).sort((a, b) => score(b, h, wish) - score(a, h, wish)), cards = []; let rest = [...hit];
      while (cards.length < 3 && rest.length) { const n = rest.find(r => cards.every(c => same(c, r) < .55 && (wish === 'forest' || meets(c, wish)[1] !== meets(r, wish)[1]))) || rest.find(r => cards.every(c => same(c, r) < .55)) || rest[0]; cards.push(n); rest = rest.filter(r => r !== n); }
      const near = walks.filter(r => !fits(r, h) && meets(r, wish)[0] > 0).sort((a, b) => off(a, h) - off(b, h) || meets(b, wish)[0] - meets(a, wish)[0]).slice(0, 3 - cards.length), n = hit.length;
      return { cards: [...cards, ...near].map(r => ({ r, tag: meets(r, wish)[1] })), more: rest, note: n > 2 ? '' : n ? `${count(n)} ${n > 1 ? 'walks fit' : 'walk fits'}. The other${near.length > 1 ? 's take' : ' takes'} ${near.every(r => r.m > TIMES[h - 1][2]) ? 'longer' : near.every(r => r.m < TIMES[h - 1][1]) ? 'less time' : 'more or less time'}.` : `No walk fits both. ${near.length > 1 ? 'These come' : 'This comes'} closest.` };
    },
  };
}
