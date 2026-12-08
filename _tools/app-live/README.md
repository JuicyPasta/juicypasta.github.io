# App live switch

Not published (the folder starts with `_`). Run from the repo root.

The free pages of Solei, Rotinia and Latecup say the app is coming soon. The day Apple puts one on sale, this swaps every one of those lines for the App Store button Jetcalm's pages got on 2026-11-25 (commit a010e76): same markup, a `ct=web-<page>` campaign token per page, words in the page's language. The support page gets the button under its first paragraph, and the app's `style.css` gets the button's rules.

**Solei and Latecup switch by themselves**, the first hour Apple's lookup finds the app:

- **Solei** (since 2026-12-07, item #72): `.github/workflows/app-live.yml` runs `node _tools/app-live/live.mjs solei` every hour at :20 UTC.
  - Until the lookup finds the app it changes nothing; a lookup that fails is "not yet". The first hour it does: `switch.mjs solei --write` (the landing page's two rows, the calculator in English and Portuguese, "UV index today" in English, Spanish and Portuguese, and `style.css`), then `node --test` on `_tools/app-live/test/live.test.mjs` and Solei's page tests (not `switch.test.mjs`, which also checks the other apps' real pages: a break there must not hold Solei's switch), then a commit, "Solei is on the App Store: the App Store button on every Solei page". Pages publishes `main`, and solei.ottoapp.dev mirrors `solei/` at :29 (repo solei-site), so it follows within the hour.
  - Once switched it asks Apple nothing and changes nothing. The run is red, with nothing committed, when a person should look: a page the switch can't change (it says so every hour, before the sale day too), or a test that fails.
  - To run it now: `gh workflow run app-live.yml -R JuicyPasta/juicypasta.github.io`. On the Mac, `node _tools/app-live/live.mjs solei` does the same check on this checkout (and switches, if the app is on sale; then test, commit and push by hand).
  - **Adding an app** is one word in the workflow's matrix (`app: [solei, rotinia]`), once its pages may link to the App Store. Prefetch is held until 1.0.1 is the live iOS version (the note in `apps.mjs`).
- **Latecup** keeps its own check, `.github/workflows/latecup-live.yml` (`_tools/latecup-pages/README.md`): its city and neighborhood pages are rebuilt from the feed, so its check runs the build after the switch. `live.mjs latecup` refuses and points there. latecup.app mirrors `latecup/` every hour.

For the others, on approval day:

```sh
node _tools/app-live/switch.mjs <rotinia|prefetch>           # dry run: every file and line it would change
node _tools/app-live/switch.mjs <rotinia|prefetch> --write   # do it
node --test _tools/app-live/test/*.test.mjs $(find rotinia solei -path '*/test/*.test.mjs')
```

Then commit and push; Pages publishes `main`. Name the test files, as above: node 22 and 24 run a folder given to `--test` as a file and fail.

- `--write` refuses (exit 2, nothing written) until `https://itunes.apple.com/lookup?id=<id>` finds the app. Approved isn't enough: the lookup only has it once it's on sale, and that can lag the release by an hour or so. Rerun later.
- It stops (exit 1, nothing written) if a page would still say "coming soon" afterwards, or a page is in a language it has no words for. Add the words to `WORDS` in `apps.mjs`.
- Running it again changes nothing.
- Google Play stays "coming" for Solei and Latecup (`android: 'coming'` in `apps.mjs`). Rotinia is iPhone and iPad only. When a Play release goes to production, change the note there; there's no Play button yet.
- Campaign tokens are in `apps.mjs` (`ct`). A page that isn't listed gets `web-[lang-]<folder>`. App Store Connect shows them under App Analytics, Sources, Campaigns.
- The Rotinia drug pages copy the app card from `rotinia/glp-1-injection-sites/`; `_tools/rotinia-drug-pages/build.mjs` swaps `ct=web-glp1` for the drug, so a rebuild keeps each page's own token.
- The page tests accept either state: the coming-soon line, or the app's own App Store button and no other store link (`withoutOwnStoreLinks` in `switch.mjs`).

Tests: `node --test _tools/app-live/test/*.test.mjs`. The lookup is stubbed. `switch.test.mjs`: the fixtures are copies of real pages from 2026-11-30, one per language per app; it also runs the switch on a copy of the real pages and runs the apps' own page tests on the result. `live.test.mjs`, the hourly check: `live-fixtures/` holds Solei's pages as they were on 2026-12-07, before the switch, for the exact list of files it changes (the real pages can't be used for that: the workflow runs the tests right after switching them); it also runs the check on a copy of the real pages, switched or not.
