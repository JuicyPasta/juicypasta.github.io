# App live switch

Not published (the folder starts with `_`). Run from the repo root.

**Prefetch is discontinued and off the App Store since 2026-12-25:** its pages say so, and it is out of the hourly workflow. The notes on it below are history.

The free pages of Solei, Rotinia, Latecup and Prefetch say the app is coming soon. The day Apple puts one on sale, this swaps every one of those lines for the App Store button Jetcalm's pages got on 2026-11-25 (commit a010e76): same markup, a `ct=web-<page>` campaign token per page, words in the page's language. The support page gets the button under its first paragraph, and the app's `style.css` gets the button's rules.

**Solei, Prefetch and Latecup switch by themselves**, the first hour Apple's lookup finds the app (Prefetch: finds it at 1.0.1 or later):

- **Solei** (since 2026-12-07, item #72): `.github/workflows/app-live.yml` runs `node _tools/app-live/live.mjs solei` every hour at :20 UTC.
  - Until the lookup finds the app it changes nothing; a lookup that fails is "not yet". The first hour it does: `switch.mjs solei --write` (the landing page's two rows, the calculator in English and Portuguese, "UV index today" in English, Spanish and Portuguese, and `style.css`), then `node --test` on `_tools/app-live/test/live.test.mjs` and Solei's page tests (not `switch.test.mjs`, which also checks the other apps' real pages: a break there must not hold Solei's switch), then a commit, "Solei is on the App Store: the App Store button on every Solei page". Pages publishes `main`, and solei.ottoapp.dev mirrors `solei/` at :29 (repo solei-site), so it follows within the hour.
  - Once switched it asks Apple nothing and changes nothing. The run is red, with nothing committed, when a person should look: a page the switch can't change (it says so every hour, before the sale day too), or a test that fails.
  - To run it now: `gh workflow run app-live.yml -R JuicyPasta/juicypasta.github.io`. On the Mac, `node _tools/app-live/live.mjs solei` does the same check on this checkout (and switches, if the app is on sale; then test, commit and push by hand).
  - **Adding an app** is one word in the workflow's matrix (`app: [solei, prefetch]`), once its pages may link to the App Store. If they may only from some version on, give the app a `minVersion` in `apps.mjs`, as Prefetch has.
- **Prefetch** (since 2026-12-08, item #104) runs in the same workflow, switched on the version, not just on being on sale: 1.0.0 has been on sale since 2026-12-02, unannounced, because it can blank a downloaded thread, and the fix ships in 1.0.1. So `apps.mjs` gives it `minVersion: '1.0.1'`, and `lookup()` in `switch.mjs` counts it as on sale only when the lookup's version is 1.0.1 or later, compared part by part as numbers (1.0.10 > 1.0.9, 1.1 > 1.0.1). No version in the lookup, or one that isn't dotted numbers, counts as not yet.
  - Below it, every hour says so and changes nothing: `Prefetch 1.0.0 is on sale (lookup, us), below the minimum 1.0.1. Nothing changed; a later hour asks again.` A hand-run `switch.mjs prefetch --write` refuses the same way (exit 2, nothing written).
  - The first hour the lookup shows 1.0.1 or later: the landing page's two rows (`ct=web-home`, `web-home-footer`), a button under the support page's first paragraph (`support.html`, `ct=web-support`; `support` in `apps.mjs`), and `style.css`. Then `live.test.mjs` and a commit, "Prefetch is on the App Store: …". prefetch.ottoapp.dev mirrors `prefetch/` at :47 (repo prefetch-site), so it follows within the hour.
  - The Prefetch cards on jacksondarrow.dev and ottoapp.dev wait for the same version on their own (`"hold_below"` in each site's `apps.json`); the review watcher rebuilds them once 1.0.1 is on sale.
- **Latecup** keeps its own check, `.github/workflows/latecup-live.yml` (`_tools/latecup-pages/README.md`): its city and neighborhood pages are rebuilt from the feed, so its check runs the build after the switch. `live.mjs latecup` refuses and points there. latecup.app mirrors `latecup/` every hour.

For the others (Rotinia, switched by hand on 2026-12-03), on approval day:

```sh
node _tools/app-live/switch.mjs <app>           # dry run: every file and line it would change
node _tools/app-live/switch.mjs <app> --write   # do it
node --test _tools/app-live/test/*.test.mjs $(find rotinia solei -path '*/test/*.test.mjs')
```

Then commit and push; Pages publishes `main`. Name the test files, as above: node 22 and 24 run a folder given to `--test` as a file and fail.

- `--write` refuses (exit 2, nothing written) until `https://itunes.apple.com/lookup?id=<id>` finds the app, and for an app with a `minVersion` until it finds that version or later (it says which version is on sale against the minimum). Approved isn't enough: the lookup only has it once it's on sale, and that can lag the release by an hour or so. Rerun later.
- It stops (exit 1, nothing written) if a page would still say "coming soon" afterwards, or a page is in a language it has no words for. Add the words to `WORDS` in `apps.mjs`.
- Running it again changes nothing.
- Google Play stays "coming" for Solei and Latecup (`android: 'coming'` in `apps.mjs`). Rotinia is iPhone and iPad only. When a Play release goes to production, change the note there; there's no Play button yet.
- Campaign tokens are in `apps.mjs` (`ct`). A page that isn't listed gets `web-[lang-]<folder>`. App Store Connect shows them under App Analytics, Sources, Campaigns.
- The Rotinia drug pages copy the app card from `rotinia/glp-1-injection-sites/`; `_tools/rotinia-drug-pages/build.mjs` swaps `ct=web-glp1` for the drug, so a rebuild keeps each page's own token.
- The page tests accept either state: the coming-soon line, or the app's own App Store button and no other store link (`withoutOwnStoreLinks` in `switch.mjs`).

Tests: `node --test _tools/app-live/test/*.test.mjs`. The lookup is stubbed. `switch.test.mjs`: the fixtures are copies of real pages from 2026-11-30, one per language per app; it also runs the switch on a copy of the real pages and runs the apps' own page tests on the result. `live.test.mjs`, the hourly check: `live-fixtures/` holds Solei's pages as they were on 2026-12-07 and Prefetch's on 2026-12-08, before the switch, for the exact list of files it changes (the real pages can't be used for that: the workflow runs the tests right after switching them); it also runs the check on a copy of the real pages, switched or not. For Prefetch it checks that 1.0.0, no version and an unreadable one wait, and that 1.0.1, 1.0.2, 1.0.10, 1.1 and 2.0 switch.
