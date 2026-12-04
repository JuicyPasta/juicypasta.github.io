// The page's own address: what a link to the page carries, and how the page writes it once a
// forecast is shown. No DOM in here.
//
//   ?from=JFK&to=LHR&date=2026-11-23&time=18%3A30&flight=BA112
//
// from, to   IATA codes, any case
// date       YYYY-MM-DD, the day of departure at the origin (as on the ticket)
// time       HH:MM (or H:MM), the departure time at the origin
// flight     optional, a flight number for the flight box ('BA112', 'BA 112'); flights.js reads it.
//            With airports in the link they win and the number is only shown.
// Anything else in the query is ignored.
//
// The Jetcalm app puts exactly this link in a shared forecast (lib/services/share_link.dart in the
// app's repo; its test/services/share_link_test.dart lists the same links as test/link.test.mjs
// here). Shipped versions of the app keep sending it: a parameter must keep its name and its form.

/**
 * What a query string asks for: {from, to} upper-case codes ('' when missing), {date, time} as the
 * form's fields take them (time zero-padded) or null when missing or malformed, {flight} as given
 * or null, and {open}: whether the page shows a forecast at once when both airports are known
 * (a link with a date does).
 */
export function readLink(search) {
  const q = new URLSearchParams(search);
  const date = q.get('date') ?? '';
  const time = q.get('time') ?? '';
  return {
    from: (q.get('from') ?? '').toUpperCase(),
    to: (q.get('to') ?? '').toUpperCase(),
    date: /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : null,
    time: /^\d{1,2}:\d{2}$/.test(time) ? time.padStart(5, '0') : null,
    flight: q.get('flight'),
    open: Boolean(q.get('date')),
  };
}

/** The query string ('?from=…') for a forecast: the keys in this order, flight only when there is one. */
export function writeLink({ from, to, date, time, flight }) {
  const q = new URLSearchParams({ from, to, date, time });
  if (flight) q.set('flight', flight);
  return `?${q}`;
}

// An ad click carries utm_medium=cpc (the ads' final URL suffix). Its App Store links get their own
// campaign token, so App Store analytics can tell ad downloads from the page's other downloads.
// Nothing is stored or sent: the link on the page changes, no more.
export const AD_TOKEN = 'gads-forecast';

/** An App Store link as this visit should show it; any other link, and any other visit, unchanged. */
export function adStoreHref(href, search) {
  if (new URLSearchParams(search).get('utm_medium') !== 'cpc') return href;
  const url = new URL(href, 'https://jetcalm.app/');
  if (url.hostname !== 'apps.apple.com') return href;
  url.searchParams.set('ct', AD_TOKEN);
  return url.toString();
}
