# fixtures/ai/reel

Owner: Pruthvi (D3). For the `/reel` screen (P1.6), built in `src/components/reel`.

## Calling it

`POST /api/ai/reel` with the `x-persona` header. The answer is `{ ok: true, data: ReelMatch }`.

| Input | Body |
| --- | --- |
| Screenshot | Multipart: `image` (JPG, PNG or WebP, up to 5 MB), optional `caption` |
| Link and caption | JSON `{ "link": "...", "caption": "..." }` |
| Tapped guess or typed dish | JSON `{ "dish": "Momos" }`. No AI, so it is fast |
| Another diet, or healthier | JSON `{ "seen": <seen from the last answer>, "diet": "vegan", "healthier": true }`. No AI, so it is fast |

- Send `diet` (form field or JSON) with the chosen diet. Without it the persona decides (D-025, D-028).
- `healthier: true` also fills `healthier`. Otherwise it is null.
- Shrink screenshots in the browser to about 1280 px before uploading. Vercel rejects requests over 4.5 MB.
- We can't open links. If the student pastes only a link, ask for the caption or a screenshot.
- Set `AI_PROVIDER=stub` in `.env.local` to work without an AI key. It knows the six images in `public/demo-reels` and any `{ "dish" }`.
- Show a loading state: most answers take 2 to 5 seconds, and longer when Gemini is busy.

## What to show

| `outcome` | Show | Full example |
| --- | --- | --- |
| `same_restaurant` | `sameRestaurant.restaurant` and `.item`. If `nearestMatch`, label it "nearest match". If the restaurant is closed, show `nearby` too | `matches/same-restaurant.json` |
| `nearby_match` | `nearby`, cheapest first. If it is empty, show `alsoFits`: dishes for this diet that are not like the reel. Offer `saveToEatlist` when it is set | `matches/far-city.json` |
| `recipe` | `recipeCart.items`, the total (delivery included) and `missing` | `matches/recipe.json` |
| `dineout` | `dineout.restaurant` and three `slots`. If `saveToEatlist` is set, this is an alternative, not the place in the reel | `matches/cafe-dine-in.json` |
| `unsure` | `guesses` as chips. A tap sends `{ "dish": guess }`. With no guesses, ask for the dish name | `matches/blurry.json` |
| `no_food` | A friendly "no food found" and a retry | `matches/not-food.json` |

Always show `dietNote` when it is set. Show `healthier` as "a better option", with its `why`, and never tell the student to skip the dish. `matches/same-restaurant-veg.json` is Riya's answer for the butter chicken reel.

## Files

- `cases.json`: the six reels, what the AI should report and what we expect.
- `matches/`: full answers, recorded by `tests/unit/ai/reel.test.ts` with the clock at 15 Dec 2026, 10:00. Update them with `npx vitest run tests/unit/ai/reel.test.ts -u`.

The images are drawn by us. Accounts, places and prices are fictional.
