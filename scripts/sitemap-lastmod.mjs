import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export function contentDate(source) {
  const frontmatter = source.match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1];
  if (!frontmatter) throw new Error('Missing frontmatter');
  const read = (key) => frontmatter.match(new RegExp('^' + key + ':\\s*["\']?(\\d{4}-\\d{2}-\\d{2})["\']?\\s*$', 'm'))?.[1];
  const date = read('updatedDate') ?? read('pubDate');
  if (!date || new Date(date).toISOString().slice(0, 10) !== date) throw new Error('Invalid content date');
  // Editorial dates are calendar days in Taiwan, not UTC build timestamps.
  const taiwanToday = new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString().slice(0, 10);
  if (date > taiwanToday) throw new Error('Future content date');
  return date;
}

export function articleDates(directory, prefix = '') {
  const dates = new Map();
  for (const item of readdirSync(directory, { withFileTypes: true })) {
    const relative = prefix + item.name;
    if (item.isDirectory()) {
      for (const entry of articleDates(join(directory, item.name), relative + '/')) dates.set(...entry);
    } else if (/\.mdx?$/.test(item.name)) {
      dates.set('/blog/' + relative.replace(/\.mdx?$/, '') + '/', contentDate(readFileSync(join(directory, item.name), 'utf8')));
    }
  }
  return dates;
}

// Dates represent actual content edits, never the date of a build.
export const staticDates = new Map([
  ['/blog/', '2026-12-26'],
  ['/blog/health-tools/cardiovascular-risk-estimator/', '2026-12-15'],
  ['/checkup-report/', '2026-12-28'],
  ['/about/', '2027-01-02'],
  ['/weight-loss/', '2026-12-28'],
  ['/health-checkup/', '2026-12-28'],
  ['/qishan-clinic/', '2027-01-02'],
  ['/privacy/', '2026-12-28'],
  ['/tools/', '2027-01-02'],
  ['/tools/bmi/', '2026-12-28'],
  ['/tools/dashboard/', '2026-12-28'],
  ['/services/', '2027-01-02'],
  ['/tools/waist-ratio/', '2026-12-28'],
  ['/workplace-health/estimator/', '2027-01-02'],
  ['/workplace-health/', '2027-01-02'],
  ['/speaking/', '2027-01-02'],
  ['/', '2027-01-02'],
  ['/faq/', '2027-01-02'],
  ['/conditions/', '2027-01-02'],
  ['/tools/bmr/', '2026-12-28'],
  ['/tools/body-fat/', '2026-12-28'],
  ['/tools/weight-progress/', '2026-12-28'],
  ['/tools/ideal-weight/', '2026-12-28'],
  ['/tools/glp1-eligibility/', '2026-12-28'],
  ['/blog/health-tools/tdee-calculator/', '2027-01-02'],
  ['/blog/health-tools/cv-risk-calculator/', '2027-01-02'],
  ['/blog/health-tools/overwork-risk-calculator/', '2027-01-02'],
]);
