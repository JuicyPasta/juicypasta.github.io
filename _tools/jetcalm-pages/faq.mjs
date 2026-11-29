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

for (const page of PAGES) {
  const file = join(ROOT, page.path, 'index.html');
  const html = readFileSync(file, 'utf8');
  const out = withFaqLd(html, ANCHOR);
  writeFileSync(file, out);
  console.log(`${page.path}: ${out === html ? 'unchanged' : 'written'}, ${faqOf(out).length} questions`);
}
