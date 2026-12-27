"""The timetable: when buses, trams, trains and the ferry call at the stops around the hills and at a few big stations to travel from.

Input (not committed): the open timetable of Verkehrsverbund Rhein-Sieg, https://download.vrsinfo.de/gtfs/google_transit_goR.zip
(Datenlizenz Deutschland Zero 2.0, renewed every night).
Usage: python3 tools/timetable.py google_transit_goR.zip      renews the times of the stops the app already has
       tools/build_stops.py reads the timetable through this file too, to leave out stops nobody calls at
Writes data/times.json, read by js/times.js:
  from, to  first and last day of the timetable; made is the day it was packed
  stops     ids as in stops.json, then the ids of hubs
  hubs      the big stations as { id, n name, p place, m kind }
  lines     [name, kind]
  heads     where a trip is headed
  days      on which days a trip runs, one bit for each day since from, in base64
  trips     [line, head, ends, [stop, minutes, stop, minutes ...], [start, days, start, days ...]]; starts are minutes after midnight, ends is 1 when the last stop listed is the end of the trip
Into stops.json go l, the lines that call at a stop, and f, how many times it is served on a normal Tuesday, Saturday and Sunday.
"""
import base64, collections, csv, datetime as dt, io, json, os, re, sys, zipfile

DATA = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data')
HUBS = [('de:05314:61101', 'Bonn Hbf', 'train'), ('de:05314:65101', 'Bonn-Beuel station', 'train'), ('de:05382:55101', 'Siegburg/Bonn station', 'train'), ('de:05382:54701', 'Troisdorf station', 'train'), ('de:05382:57101', 'Hennef station', 'train'), ('de:05315:11201', 'Köln Hbf', 'train'), ('de:05315:', 'Köln/Bonn Airport', 'train'), ('de:07138:020037', 'Linz am Rhein station', 'train')]
def read(path, stops):
    """Adds lines and service to the stops and gives back what goes into times.json."""
    z = zipfile.ZipFile(path); table = lambda n: csv.DictReader(io.TextIOWrapper(z.open(n), 'utf-8-sig'))
    base = lambda i: ':'.join(i.split(':')[:3])
    far = lambda p, q: (((p[0] - q[0]) * 70550) ** 2 + ((p[1] - q[1]) * 111230) ** 2) ** .5
    plain = lambda n: re.sub(r'[^a-zäöü]', '', n.lower().replace('str.', 'straße').replace('ß', 'ss'))

    # ---- which stops of the timetable are ours: by number, or by name and place where the map has no number
    feed = {}
    for x in table('stops.txt'):
        b = base(x['stop_id'])
        if x['stop_lat'] and b not in feed: feed[b] = (x['stop_name'], (float(x['stop_lon']), float(x['stop_lat'])))
    ours = {}
    for b in feed:
        s = next((s for s in stops if b in (f"de:05382:{s['id']}", f"de:05314:{s['id']}")), None)
        if s: ours[b] = s['id']
    for s in stops:
        if s['id'] in ours.values(): continue
        near = sorted((far(s['p'], p), b, n) for b, (n, p) in feed.items() if far(s['p'], p) < 250 and b not in ours)
        hit = next((b for d, b, n in near if plain(s['n']) in plain(n) or plain(n).endswith(plain(s['n'])[-9:]) or s['m'] == 'train' and re.search('Bf|Bahnhof', n)), None)
        if hit: ours[hit] = s['id']
    hubs = []
    for b, n, m in HUBS:
        if b.endswith(':'): b = next((k for k, v in feed.items() if 'Flughafen' in v[0] and ('Bf' in v[0] or 'Bahnhof' in v[0])), None)
        if b and b not in ours: ours[b] = b.split(':')[2]; hubs.append(dict(id=ours[b], n=n, p=[round(q, 5) for q in feed[b][1]], m=m))
    order = [s['id'] for s in stops if s['id'] in ours.values()] + [h['id'] for h in hubs]; index = {i: k for k, i in enumerate(order)}; edge = {h['id'] for h in hubs}

    # ---- days
    info = next(table('feed_info.txt')); day = lambda s: dt.date(int(s[:4]), int(s[4:6]), int(s[6:])); first, last = day(info['feed_start_date']), day(info['feed_end_date']); count = (last - first).days + 1
    runs = collections.defaultdict(lambda: bytearray((count + 7) // 8)); WEEK = ('monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday')
    def mark(s, k, on):
        if 0 <= k < count: runs[s][k >> 3] = runs[s][k >> 3] | 1 << (k & 7) if on else runs[s][k >> 3] & ~(1 << (k & 7))
    for c in table('calendar.txt'):
        a, b = day(c['start_date']), day(c['end_date'])
        for k in range(max(0, (a - first).days), min(count - 1, (b - first).days) + 1):
            if c[WEEK[(first + dt.timedelta(k)).weekday()]] == '1': mark(c['service_id'], k, True)
    for c in table('calendar_dates.txt'): mark(c['service_id'], (day(c['date']) - first).days, c['exception_type'] == '1')

    def normal_day(w):  # the middle one of these weekdays in the second half of April: no holidays, no school break
        return next(k for k in range((dt.date(last.year, 4, 15) - first).days, count) if (first + dt.timedelta(k)).weekday() == w)

    # ---- trips
    KIND = {'0': 'tram', '1': 'tram', '2': 'train', '3': 'bus', '4': 'ferry'}
    R = {r['route_id']: r for r in table('routes.txt') if 'Schulverkehr' not in r['route_desc'] and r['route_type'] in KIND}
    T = {t['trip_id']: t for t in table('trips.txt') if t['route_id'] in R}
    calls = collections.defaultdict(list); ends = {}; f = io.TextIOWrapper(z.open('stop_times.txt'), 'utf-8-sig'); at = {k: i for i, k in enumerate(next(f).strip().split(','))}
    t_, s_, d_, q_ = (at[k] for k in ('trip_id', 'stop_id', 'departure_time', 'stop_sequence'))
    for l in f:
        x = l.split(','); t = x[t_]; q = int(x[q_])
        if q > ends.get(t, -1): ends[t] = q
        i = ours.get(base(x[s_]))
        if i is not None and t in T: calls[t].append((q, i, int(x[d_][:2]) * 60 + int(x[d_][3:5])))
    lines, heads, days = {}, {}, {}; normal = [normal_day(w) for w in (1, 5, 6)]; put = lambda d, k: d.setdefault(k, len(d)); trips = collections.defaultdict(set); serve = collections.defaultdict(collections.Counter); often = collections.defaultdict(lambda: [0, 0, 0])
    for t, c in calls.items():
        c.sort(); c = [x for i, x in enumerate(c) if not i or c[i - 1][1] != x[1]]; r = R[T[t]['route_id']]; bits = bytes(runs[T[t]['service_id']])
        if (all(i in edge for _, i, _ in c) and (len(c) < 2 or r['route_type'] != '2')) or not any(bits): continue  # between the big stations only trains count
        end = int(c[-1][0] == ends[t])
        if end and len(c) == 1: continue
        kind = KIND[r['route_type']]; name = r['route_short_name']; start = c[0][2]
        for _, i, _ in c[:-1] if end else c:
            serve[i][name, kind] += sum(b.bit_count() for b in bits)
            for n, k in enumerate(normal): often[i][n] += bits[k >> 3] >> (k & 7) & 1
        trips[put(lines, (name, kind)), put(heads, T[t]['trip_headsign']), end, tuple(v for _, i, m in c for v in (index[i], m - start))].add((start, put(days, base64.b64encode(bits).decode())))
    pack = {'from': str(first), 'to': str(last), 'made': str(day(info['feed_version'].split('__')[-1][:8])), 'hubs': hubs, 'stops': order, 'lines': list(lines), 'heads': list(heads), 'days': list(days), 'trips': [[*k[:3], list(k[3]), [v for p in sorted(s) for v in p]] for k, s in trips.items()]}
    for s in stops:  # a line counts when it runs at least on 60 days; the rest only show up as departures
        s.pop('l', 0); s.pop('f', 0); l = {n for (n, k), v in serve[s['id']].items() if v >= 60 and not re.match(r'^(BE|E$|N\d|RE8X)', n) and (k == 'train' or not n.startswith('R'))}  # an R line that is a bus stands in for a train
        if s['id'] in index: s['f'] = often[s['id']]
        if l: s['l'] = sorted(l, key=lambda n: (not n.startswith('R'), not re.fullmatch(r'6\d', n), n))
    return pack

def write(path, stops):
    pack = read(path, stops); json.dump(pack, open(f'{DATA}/times.json', 'w'), ensure_ascii=False, separators=(',', ':'))
    print(len(pack['stops']), 'stops with times,', pack['from'], 'to', pack['to'], os.path.getsize(f'{DATA}/times.json') // 1024, 'KB;', 'no times:', [s['n'] for s in stops if 'f' not in s])

if __name__ == '__main__':
    S = json.load(open(f'{DATA}/stops.json')); write(sys.argv[1], S['stops']); json.dump(S, open(f'{DATA}/stops.json', 'w'), ensure_ascii=False, separators=(',', ':'))
