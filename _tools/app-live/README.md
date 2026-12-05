# App live switch

Not published (the folder starts with `_`). Run from the repo root.

The free pages of Solei, Rotinia and Latecup say the app is coming soon. The day Apple puts one on sale, this swaps every one of those lines for the App Store button Jetcalm's pages got on 2026-11-25 (commit a010e76): same markup, a `ct=web-<page>` campaign token per page, words in the page's language. The support page gets the button under its first paragraph, and the app's `style.css` gets the button's rules.

On approval day:

```sh
node _tools/app-live/switch.mjs <solei|rotinia|latecup>           # dry run: every file and line it would change
node _tools/app-live/switch.mjs <solei|rotinia|latecup> --write   # do it
node --test _tools/app-live/test/ rotinia/glp-1-injection-sites/test/ solei/uv-tanning-calculator/test/ solei/live-uv/test/
```

Then commit and push; Pages publishes `main`.

**Latecup needs none of this by hand:** `.github/workflows/latecup-live.yml` runs the switch the first hour the lookup finds it, rebuilds the Latecup pages so each city and neighborhood page offers the app, and commits (`_tools/latecup-pages/README.md`). latecup.app mirrors `latecup/` every hour.

- `--write` refuses (exit 2, nothing written) until `https://itunes.apple.com/lookup?id=<id>` finds the app. Approved isn't enough: the lookup only has it once it's on sale, and that can lag the release by an hour or so. Rerun later.
- It stops (exit 1, nothing written) if a page would still say "coming soon" afterwards, or a page is in a language it has no words for. Add the words to `WORDS` in `apps.mjs`.
- Running it again changes nothing.
- Google Play stays "coming" for Solei and Latecup (`android: 'coming'` in `apps.mjs`). Rotinia is iPhone and iPad only. When a Play release goes to production, change the note there; there's no Play button yet.
- Campaign tokens are in `apps.mjs` (`ct`). A page that isn't listed gets `web-[lang-]<folder>`. App Store Connect shows them under App Analytics, Sources, Campaigns.
- The Rotinia drug pages copy the app card from `rotinia/glp-1-injection-sites/`; `_tools/rotinia-drug-pages/build.mjs` swaps `ct=web-glp1` for the drug, so a rebuild keeps each page's own token.
- The page tests accept either state: the coming-soon line, or the app's own App Store button and no other store link (`withoutOwnStoreLinks` in `switch.mjs`).

Tests: `node --test _tools/app-live/test/`. The fixtures are copies of real pages from 2026-11-30, one per language per app; the lookup is stubbed. The tests also run the switch on a copy of the real pages and run the apps' own page tests on the result.
