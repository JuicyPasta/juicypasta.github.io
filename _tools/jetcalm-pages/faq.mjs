// Writes the FAQPage markup of the translated forecast pages from their visible
// <section id="faq" class="faq"> (the same writer as the Solei pages), so the markup
// says exactly what the page shows. Run after editing a FAQ: node _tools/jetcalm-pages/faq.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { withFaqLd, faqOf } from '../solei-pages/faq.mjs';
import { PAGES } from './pages.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const ANCHOR = '<script type="application/json" id="forecast-strings">';

// Question pages (no forecast script; English and the Italian anxiety page): the block goes at the end of <head>.
export const QUESTION_PAGES = ['/jetcalm/is-turbulence-dangerous/', '/jetcalm/turbulence-anxiety/', '/jetcalm/it/paura-di-volare/', '/jetcalm/pt/medo-de-voar/', '/jetcalm/de/flugangst/', '/jetcalm/fr/peur-de-l-avion/', '/jetcalm/es/miedo-a-volar/'];

for (const [path, anchor] of [...PAGES.map((p) => [p.path, ANCHOR]), ...QUESTION_PAGES.map((p) => [p, '</head>'])]) {
  const file = join(ROOT, path, 'index.html');
  const html = readFileSync(file, 'utf8');
  const out = withFaqLd(html, anchor);
  writeFileSync(file, out);
  console.log(`${path}: ${out === html ? 'unchanged' : 'written'}, ${faqOf(out).length} questions`);
}
