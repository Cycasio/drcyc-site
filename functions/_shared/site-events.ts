// Shared with the browser bundle; kept inside the isolated Functions release.
export const SITE_ORIGIN = 'https://www.drcyc.io';
const pagePaths = [
  '/', '/services/', '/qishan-clinic/', '/health-checkup/',
  '/blog/mounjaro-weight-loss/', '/blog/thyroid-hyperthyroidism-hypothyroidism/',
  '/blog/lpa-apob-health-checkup/', '/blog/hyperlipidemia-ldl-lower-better/',
  '/blog/hearing-conservation-program/', '/blog/ergonomic-hazard-prevention-plan/',
  '/blog/workplace-violence-prevention-plan/',
  '/weight-loss/', '/osteoporosis/', '/checkup-report/', '/speaking/', '/workplace-health/',
  '/blog/health-tools/tdee-calculator/', '/tools/dashboard/', '/tools/bmi/', '/tools/bmr/',
  '/tools/waist-ratio/', '/tools/ideal-weight/', '/tools/body-fat/', '/tools/weight-progress/',
  '/tools/glp1-eligibility/',
] as const;
export const pageIds = [
  'home', 'services', 'qishan', 'checkup', 'mounjaro', 'thyroid',
  'lpa_apob', 'ldl', 'hearing', 'ergonomics', 'violence',
  'weight_loss', 'osteoporosis', 'checkup_report', 'speaking', 'workplace',
  'tdee', 'dashboard', 'bmi', 'bmr', 'waist', 'ideal_weight', 'body_fat', 'progress', 'glp1_tool',
] as const;
export const sources = ['chatgpt', 'perplexity', 'gemini', 'claude', 'copilot', 'google', 'other', 'internal', 'direct_unknown'] as const;
export const eventsByTarget = {
  edah_booking: 'booking_click', edah_phone: 'phone_click', qishan_phone: 'phone_click',
  checkup_phone: 'checkup_call_click', speaking_email: 'inquiry_click', speaking_social: 'inquiry_click',
  workplace_email: 'inquiry_click', workplace_social: 'inquiry_click', weight_clinic: 'clinic_link_click',
} as const;
type Target = keyof typeof eventsByTarget;
const allowedPages: Partial<Record<Target, readonly string[]>> = {
  checkup_phone: ['checkup', 'checkup_report'],
  speaking_email: ['speaking'], speaking_social: ['speaking'],
  workplace_email: ['workplace'], workplace_social: ['workplace'],
  weight_clinic: ['tdee', 'dashboard', 'bmi', 'bmr', 'waist', 'ideal_weight', 'body_fat', 'progress', 'glp1_tool'],
};
function allowed(target: Target, page: string) {
  return allowedPages[target]?.includes(page) ?? true;
}
function knownTarget(value: unknown): value is Target {
  return typeof value === 'string' && Object.hasOwn(eventsByTarget, value);
}
export type SiteEvent = {
  event: (typeof eventsByTarget)[Target];
  page: typeof pageIds[number];
  target: Target;
  source: typeof sources[number];
};
export function pageId(path: string) {
  const index = pagePaths.indexOf(path as typeof pagePaths[number]);
  return index < 0 ? undefined : pageIds[index];
}
export function sourceClass(referrer: string): SiteEvent['source'] {
  if (!referrer) return 'direct_unknown';
  try {
    const host = new URL(referrer).hostname;
    const belongs = (name: string) => host === name || host.endsWith('.' + name);
    if (belongs('drcyc.io')) return 'internal';
    if (belongs('chatgpt.com') || host === 'chat.openai.com') return 'chatgpt';
    if (belongs('perplexity.ai')) return 'perplexity';
    if (belongs('gemini.google.com')) return 'gemini';
    if (belongs('claude.ai')) return 'claude';
    if (belongs('copilot.microsoft.com') || belongs('copilot.com')) return 'copilot';
    if (['google.com', 'google.com.tw'].some(belongs)) return 'google';
    return 'other';
  } catch { return 'direct_unknown'; }
}
export function linkTarget(href: string, marker?: string, page?: string): Target | undefined {
  if (marker !== undefined) {
    if (!page || !knownTarget(marker) || !allowed(marker, page)) return;
    switch (marker) {
      case 'checkup_phone':
        return href === 'tel:+88676150011' ? marker : undefined;
      case 'speaking_email': case 'workplace_email':
        return href.split('?')[0] === 'mailto:cyc@edfm.org' ? marker : undefined;
      case 'speaking_social': case 'workplace_social':
        return href === 'https://www.facebook.com/lazydr' ? marker : undefined;
      case 'weight_clinic':
        return href === SITE_ORIGIN + '/weight-loss/' ? marker : undefined;
      default: return;
    }
  }
  if (href === 'https://webreg.edah.org.tw/Register/ChooseDoctorTime/2675') return 'edah_booking';
  const phone = href.replace(/[\s()-]/g, '');
  if (phone === 'tel:+88676150011' || phone === 'tel:076150011') return 'edah_phone';
  if (phone === 'tel:+88676622588' || phone === 'tel:076622588') return 'qishan_phone';
}
export function validEvent(value: unknown): value is SiteEvent {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const v = value as Record<string, unknown>;
  if (Object.keys(v).sort().join(',') !== 'event,page,source,target') return false;
  return pageIds.includes(v.page as SiteEvent['page'])
    && sources.includes(v.source as SiteEvent['source'])
    && knownTarget(v.target) && allowed(v.target, v.page as string)
    && v.event === eventsByTarget[v.target];
}
