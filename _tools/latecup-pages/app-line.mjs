// The one line that offers the app on the pages build.mjs writes (each city page, New York's hub and
// neighborhood pages, the list of cities), once Latecup is on the App Store:
//   "Latecup is on the App Store for iPhone and iPad. Free, no ads, no account."
// with "on the App Store" linking to the app, a campaign token per page (ct=web-city-austin, web-city-nyc,
// web-nyc-astoria, web-cities), in the URL and markup switch.mjs gives the landing page's button.
//
// On sale, as far as the pages know, means the landing page (latecup/index.html) has the App Store button
// that `node _tools/app-live/switch.mjs latecup --write` puts there, which it does only once Apple's public
// lookup finds the app. The builder reads that file, not the network, so each rebuild gives the same pages,
// and before the switch it writes exactly what it always has. live.mjs (the hourly check) does the switch.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { APPS } from '../app-live/apps.mjs';
import { storeUrl } from '../app-live/switch.mjs';

export const APP = APPS.latecup;

// The landing page's HTML has switch.mjs's App Store button for Latecup.
export const onSale = (landing) => landing.includes(`<a class="store-btn" href="https://apps.apple.com/app/id${APP.id}?`);

// The same, read from <root>/latecup/index.html; no landing page there means not on sale.
export function onSaleAt(root) {
  const file = join(root, 'latecup', 'index.html');
  return existsSync(file) && onSale(readFileSync(file, 'utf8'));
}

// A page's campaign token without "web-", from its path inside latecup/: an area's page is city-<id> (New York's
// hub is city-nyc), a neighborhood nyc-<slug>, the list of cities cities. Cut like apps.mjs's tokens, so that with
// "web-" it fits the 40 characters App Store Connect takes.
export function token(path) {
  const parts = path.replace(/\/$/, '').split('/');
  const t = parts[0] === 'cities' ? 'cities' : parts.length === 1 ? `city-${parts[0]}` : `${parts[0]}-${parts.slice(1).join('-')}`;
  return t.slice(0, 36).replace(/-+$/, '');
}

export const appLine = (path) =>
  `<p>Latecup is <a href="${storeUrl(APP, token(path))}" rel="noopener">on the App Store</a> for iPhone and iPad. Free, no ads, no account.</p>`;
