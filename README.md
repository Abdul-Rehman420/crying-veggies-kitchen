# Crying Veggies Kitchen

**They cry. You cook.**

A dark first-person 3D cooking game for mobile and desktop browsers. The
ingredients are alive — they watch the knife, tremble, cry and scream while
you catch them, slice them, chase the escaping pieces and boil the dish.

**Play:** https://abdul-rehman420.github.io/crying-veggies-kitchen/

**Version v4.3.0-phase9-ingredients** — 12 ingredients (new: cucumber,
apple, beetroot, strawberry, lemon, mushroom), 5 main levels + 6 bonus
cards, fridge auto-opens, ingredients speak with subtitles, WebGL2 only,
phone ultra-lite mode (touch starts lite, FPS shown in menu).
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
4. **D — Cooking:** add the pieces to the boiling pot and finish the dish.

## Controls

- **Touch / mouse:** tap and drag — everything is tap, drag and swipe.
- **Keyboard:** `Space` catches / cuts / adds, depending on the sequence.

## Levels

1. Potato Soup — potato (4 pieces)
2. Tomato Soup — tomato + onion (8 pieces)
3. Vegetable Soup — potato + carrot + onion + tomato (16 pieces)
4. Carrot Stew — carrot + potato (8 pieces)
5. Mixed Vegetable Curry — tomato + onion + bell pepper + eggplant (16 pieces)

Bonus cards (one new ingredient each): Cucumber Salad, Apple Dessert,
Beetroot Stew, Strawberry Dessert, Lemon Soup, Mushroom Curry.

Progress, stars and settings are saved in your browser.

## About this build

- Version **4.3.0-phase9-ingredients** — 12 ingredients, dark creepy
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
