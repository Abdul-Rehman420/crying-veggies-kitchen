# Crying Veggies Kitchen

**They cry. You cook.**

A dark first-person 3D cooking game for mobile and desktop browsers. The
ingredients are alive — they watch the knife, tremble, cry and scream while
you catch them, slice them, chase the escaping pieces and boil the dish.

**Play:** https://abdul-rehman420.github.io/crying-veggies-kitchen/

**Version v4.4.0-phase10-levels-methods** — 12 ingredients, 11 main
levels + 2 bonus cards, 6 cooking methods (boiling, frying, pan,
pressure cooker, simmering, oven), fridge auto-opens, ingredients
speak with subtitles, WebGL2 only, phone ultra-lite mode (touch
starts lite, FPS shown in menu).
Play on mobile in Chrome via the link above (not a file viewer).
If you still see an old version, hard-refresh (browser cache).

## How to play

Every level runs four sequences:

1. **A — Fridge:** the fridge opens by itself. Tap each ingredient to
   catch it into the bowl. They dodge, plead and speak (subtitles on).
2. **B — Cutting:** drag to aim the knife, then swipe down (or tap **CUT!**)
   to slice. Two cuts turn each ingredient into 4 pieces.
3. **C — Collect:** the pieces escape and run around the board. Tap them to
   catch them in the bowl before they get away.
4. **D — Cooking:** add the pieces to the vessel, then STIR, TOSS,
   CLOSE LID or CLOSE DOOR depending on the method, and finish the dish.

## Controls

- **Touch / mouse:** tap and drag — everything is tap, drag and swipe.
- **Keyboard:** `Space` catches / cuts / adds, depending on the sequence.

## Levels

1. Potato Soup (boiling)
2. Tomato Soup (boiling)
3. Vegetable Stir-Fry (frying)
4. Potato Curry (pan)
5. Carrot Soup (boiling)
6. Apple Dessert (pan)
7. Beetroot Stew (pressure cooker)
8. Mushroom Curry (frying, then simmering)
9. Stuffed Bell Pepper (oven)
10. Strawberry Dessert (simmering)
11. Mixed Vegetable Pressure Curry (pressure cooker)

Bonus cards (always unlocked): Eggplant Curry, Cucumber Salad.

Progress, stars and settings are saved in your browser.

## About this build

- Version **4.4.0-phase10-levels-methods** — 12 ingredients, 11 levels,
  6 cooking methods, dark creepy
  night kitchen, realistic detailed ingredients and props, dark premium UI.
- Built with HTML5, CSS and JavaScript + [Three.js](https://threejs.org/)
  (vendored in `vendor/`, MIT — see `vendor/THREE-LICENSE.txt`).
- Renders with WebGL2 (classic renderer).
  Graphics quality (Auto/High/Medium/Low), camera shake, haptics, touch
  sensitivity and volume sliders are in Settings.
- Fonts: Cinzel + Nunito (SIL Open Font License, embedded; see
  `fonts/OFL.txt`).
- House rule: **no ingredient ever smiles.** Idle is neutral or sad, the
  ending is sad and tired. Not one smile.
- Honest notes: voices are synthesized in code (not recorded), slicing is a
  precomputed parametric cut of one original object at the aimed plane (not
  real-time boolean geometry), and it is real-time mobile 3D — close to the
  concept art, not 100% photographic.

## Run locally

Serve this folder over HTTP (ES modules don't load from `file://`):

```sh
python -m http.server 8080
# then open http://localhost:8080
```
