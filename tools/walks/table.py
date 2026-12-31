"""What each route offers, for choosing a walk. Writes data/walks.json. Usage: table.py measured.json (from measure.cjs)
Written by hand from data/about.json and from the places each line passes. A number says how much a walk is about something: 3 it is the point of
the walk, 2 a good part of it, 1 something on the way. The label is what the card shows as proof."""
import json, sys
T = {
'o-1-rund-um-thomasberg': ('Orchards, two old quarries and a blue lake on a long loop.', dict(rock=(2, 'Weilberg and Stenzelberg'), castle=(1, 'Heisterbach abbey'), water=(1, 'Lauterbach valley'))),
'o-2-oberdollendorf-and-its-vineyards': ('Forest first, then a wine trail down to the old abbey estate.', dict(wine=(3, 'Vineyards and Gut Sülz'), views=(2, 'Hülle viewpoint'), castle=(2, 'Heisterbach abbey'), water=(1, 'Mühlental'))),
'o-3-heisterbach-abbey-landscape': ('In the footsteps of the monks, past the quarries of their abbey.', dict(castle=(3, 'Heisterbach abbey'), rock=(2, 'Stenzelberg quarry'), wine=(1, 'Gut Sülz'))),
'o-5-der-wanderklassiker-drachenfels-loop': ('The classic: up a shady valley to the ruin, down past the palace.', dict(castle=(3, 'Drachenfels ruin'), views=(3, 'Drachenfels'), water=(2, 'Nachtigallental'))),
'o-6-margarethenhoehe-and-forest-inns': ('An easy walk from inn to inn, with short side trips to views.', dict(views=(1, 'Three short side trips'))),
'o-7-around-the-grosser-oelberg': ('A quiet circle around the highest hill, out to orchard meadows.', dict(views=(2, 'Meadows by the Rosenau'))),
'o-8-ittenbach-war-cemetery-and-fr-hmesseiche': ('Every kind of wood, with a stream valley in the middle.', dict(water=(2, 'Logebach valley'))),
'o-10-five-streams': ('Quiet valleys east of the hills, and the whole range in one view.', dict(water=(3, 'Five streams'), views=(2, 'The whole range in line'), rock=(1, 'Hühnerberg quarry'))),
'o-13-tretschbachtal-and-loewenburg': ('Up a wild ravine on wooden walkways, back high above the Rhine.', dict(water=(3, 'Tretschbach ravine'), views=(3, 'Schaaffhausenkanzel'), castle=(1, 'Löwenburg ruin, 200 m off'))),
'o-14-einsiedlertal-and-loewenburg': ('Up a hidden forest ridge to an inn, down an old mining valley.', dict(castle=(1, 'Löwenburg ruin, 200 m off'), rock=(1, 'Old mining valley'), water=(1, 'Einsiedlertal'))),
'o-15-servatiushof-fr-hmesseiche-and-logebach': ('A chapel, a chestnut avenue, and home through stream meadows.', dict(water=(2, 'Logebach meadows'))),
'o-17-leyberg-and-himmerich': ('Two of the best views in the south, each a short extra climb.', dict(views=(3, 'Leyberg and Himmerich'), rock=(2, 'Two quarried summits'))),
'o-18-schmelze-auge-gottes-and-eischeider-kopf': ('Copper country: a lane worn deep by ore carts, and a mine.', dict(rock=(3, 'Copper mine and smelter'), castle=(1, 'Untere Burg'))),
'o-20-unkel-rheinsteig-vineyards-and-rheinbreitbach': ('Steeply up through vineyards, then home beside the Rhine.', dict(wine=(3, 'Vineyards of Unkel'), castle=(1, 'Untere Burg'))),
'o-21-h-hnerbach-and-erpeler-ley': ('Two stream valleys and one great cliff that drops to the Rhine.', dict(water=(3, 'Hähnerbach and Kasbach'), views=(3, 'Erpeler Ley'))),
'o-22-minderberg-and-naak': ('A valley up to old quarries in the quiet south, and long views.', dict(water=(2, 'Kasbach valley'), views=(2, 'As far as the Löwenburg'), rock=(2, 'Old quarries'))),
'o-weg-der-10-bergaussichten': ('The big one: ten summit views and five forest inns in one day.', dict(views=(3, 'Ten summit views'), castle=(2, 'Drachenfels ruin'))),
'o-beethovenwanderweg': ('Abbey, Petersberg and Drachenfels in one signed loop.', dict(castle=(3, 'Abbey and Drachenfels'), views=(2, 'Petersberg, Drachenfels'), rock=(1, 'Stenzelberg quarry'), water=(1, 'Nachtigallental'))),
'o-die-rundesieben': ('The tourist office’s favorite. Hard work, and full of views.', dict(views=(3, 'Four viewpoints'), castle=(2, 'Drachenfels ruin'))),
'o-adenauer-wanderweg': ('The hills behind Adenauer’s house, home through the vineyards.', dict(views=(2, 'Schaaffhausenkanzel'), wine=(2, 'Vineyards of Rhöndorf'))),
'o-l-loewenburg': ('Birch, oak and beech up to a castle ruin with a wide view.', dict(views=(3, 'Löwenburg'), castle=(3, 'Löwenburg ruin'))),
'o-d-drachenfels': ('Past three viewpoints to the ruin high above the Rhine.', dict(views=(3, 'Three viewpoints'), castle=(3, 'Drachenfels ruin'))),
'o-t-tretschbach': ('Up a wet ravine, and past abandoned vineyards to a Rhine view.', dict(water=(3, 'Tretschbach ravine'), views=(2, 'Schaaffhausenkanzel'))),
'o-n-nonnenstromberg': ('Short and full of contrast: a bare quarry, then old shady beeches.', dict(rock=(2, 'Stenzelberg quarry'))),
'o-p-petersberg': ('Old pilgrim paths under beeches once cut for firewood.', dict(forest=(2, 'Old beech forest'))),
'o-g1-rabenlay': ('Along a tall basalt wall, to an Ice Age grave.', dict(rock=(3, 'Rabenlay basalt wall'))),
'o-g2-weilberg': ('Where you can see how the hills were made: basalt pushed into ash.', dict(rock=(3, 'Weilberg quarry'), castle=(2, 'Heisterbach abbey'))),
'o-g3-stenzelberg': ('A long forest loop past a quarry with tall stone pillars.', dict(rock=(3, 'Stenzelberg pillars'))),
'o-g4-eudenberg': ('Around a hollowed-out volcano, partly on its old railway.', dict(rock=(3, 'Around the Eudenberg'))),
'o-g5-h-hnerberg': ('Farmland and long views around a quarry still at work.', dict(rock=(2, 'Hühnerberg quarry'), views=(2, 'Long views over fields'))),
'o-g6-hoelle': ('A lane cut deep into volcanic rock, and the shady valley beside it.', dict(water=(3, 'Hölle, Nachtigallental'), rock=(3, 'Hölle, 20 m deep'))),
'o-g8-einsiedlertal': ('To the last traces of an ore mine in a quiet valley of beeches.', dict(rock=(3, 'Glückliche Elise mine'), water=(1, 'Einsiedlertal'))),
'o-g9-bad-honnef': ('A flat town walk between mineral springs, close to a Rhine island.', {}),
'o-g10-himmerich': ('Up from the edge of Honnef to the wide view on the Himmerich.', dict(views=(3, 'Himmerich'))),
'o-g11-leyberg': ('Short and steep to one of the finest views in the whole range.', dict(views=(3, 'Leyberg'), rock=(1, 'Leyberg quarry steps'))),
'o-g12-asberg': ('A flat-topped volcano, once a quarry, now ponds full of life.', dict(rock=(2, 'Asberg plateau'))),
'o-g13-breite-heide': ('To copper mines worked from at least 1604.', dict(rock=(3, 'Old copper mines'), castle=(1, 'Untere Burg'))),
'o-g14-stuxberg': ('Seabed rock, 400 million years old, folded and tilted steeply.', dict(rock=(3, 'Folded seabed'), wine=(2, 'Vineyards of Unkel'), water=(1, 'Kaskade von Unkel'))),
'o-g15-erpeler-ley': ('Onto a flat-topped cliff, straight above the Rhine.', dict(views=(3, 'Erpeler Ley'), rock=(2, 'Erpeler Ley'))),
'o-r1-ponds-and-fields': ('A half-hour stroll by the ponds where the monks raised fish.', dict(castle=(2, 'Heisterbach abbey'))),
'o-r2-way-of-the-stones': ('From the abbey to its old quarry, now a wild rock garden.', dict(rock=(3, 'Stenzelberg quarry'), castle=(2, 'Heisterbach abbey'))),
'o-r3-herrenweg': ('The way the abbots took to their town house in Königswinter.', dict(castle=(2, 'Heisterbach abbey'))),
'o-r4-mills-forest-and-wine': ('Down a valley of old mills, back by the vineyards.', dict(wine=(3, 'Oberdollendorf vineyards'), castle=(2, 'Heisterbach abbey'), water=(2, 'Mühlental'), views=(2, 'Hülle viewpoint'))),
'o-r5-nachtigallental-to-drachenfels': ('The gentle way up to the ruin, a shady promenade since 1861.', dict(castle=(3, 'Drachenfels ruin'), views=(3, 'Drachenfels'), water=(2, 'Nachtigallental'))),
'o-r6-eselsweg-to-drachenfels': ('The old donkey road to the ruin. The shortest and busiest way.', dict(castle=(3, 'Drachenburg and ruin'), views=(3, 'Drachenfels'))),
'o-unkeler-stelenweg': ('Around the vineyards of Unkel and up to the Elsberg viewpoint.', dict(wine=(3, 'Vineyards of Unkel'), views=(3, 'Elsberg and Stux'), water=(1, 'Kaskade von Unkel'))),
'o-kultur-geo-schleife': ('Over the heights where clay and brown coal were once dug.', dict(rock=(1, 'Old clay diggings'))),
'o-kapellenwanderung': ('Twelve chapels in 42 km east of the hills. Best walked in parts.', dict(views=(1, 'Heimatblick'), water=(1, 'Small stream valleys'))),
'o-kapellenschleife-1': ('Fields and orchards, with the range always in view.', dict(views=(3, 'Heimatblick'))),
'o-kapellenschleife-2': ('Five chapels, one on a bare hilltop with a view to Siegburg.', dict(views=(3, 'Hartenberg'))),
'o-kapellenschleife-3': ('Streams, chapels and a working quarry on the side few people know.', dict(water=(2, 'Stream valleys'), rock=(1, 'A working quarry'))),
'o-heideweg': ('Heath, a boulder with a name and a small bog, far in the east.', {}),
}
if __name__ == '__main__':
    out = {}
    for r in json.load(open(sys.argv[1])):
        why, w = T[r['id']]; w = {k: list(v) for k, v in w.items()}; f = 100 - r['forest'].get('open', 0)
        if f >= 80: w['forest'] = [3 if f >= 90 else 2, f'{f}% forest']
        inns = {'Milchhäuschen': 'milch', 'Löwenburger Hof': 'lhof', 'Waidmannsruh': 'waid', 'Gasthaus auf dem Oelberg': 'oelinn', 'Winzerhäuschen': 'winzer'}
        i = [inns[b.split('|')[0]] for b in r['by'] if b.split('|')[1] == 'Inn']
        out[r['id']] = {'m': r['dmin'], 'why': why, 'w': w, **({'inn': i} if i else {})}
    assert set(out) == set(T); json.dump(out, open('data/walks.json', 'w'), ensure_ascii=False, separators=(',', ':'))
    from collections import Counter
    win = [(0, 90), (85, 150), (145, 210), (205, 272), (250, 340), (330, 9999)]
    for n, (a, b) in enumerate(win, 1): l = [o for o in out.values() if a <= o['m'] <= b]; print(n, len(l), dict(Counter(k for o in l for k in list(o['w']) + (['inn'] if 'inn' in o else []))))
    print('long', [(len(o['why']), k) for k, o in out.items() if len(o['why']) > 67], 'labels', [x[1] for o in out.values() for x in o['w'].values() if len(x[1]) > 25])
