# Choosing a walk

The Routes tab picks three walks for a time and a wish (`js/pick.js`). What each route offers is in `data/walks.json`, its picture in `pics/walk-*.webp`.

1. `measure.cjs out.json` asks the app for times and places on the way; `forest.py` adds the share of forest.
2. `table.py measured.json` holds the lines and labels, written by hand from `data/about.json`, and writes `data/walks.json`. A label must be true of the drawn line: a ruin 200 m off the way says so.
3. `draw.cjs folder` draws each route on the hills of `js/flight.js` and finds the side that shows most of it; `views.json` fixes a view by hand. Routes outside the model of the app need the models made by `shift.py`.
4. `pics.py folder` adds the sky and writes the pictures. Then `npm run stamp`.

A new route needs a line in `table.py` and a picture; `test/pick.test.js` checks that.
