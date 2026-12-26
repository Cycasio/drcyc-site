// Alternative phrases readers use for the same services. Search stays in the tab.
export const guideTerms: Record<string, string> = {
  'workplace-health-50': '50人 50人公司 剛滿50人 新公司 職護 臨場服務',
  'workplace-health-100': '100人 100人公司 剛滿100人 臨場服務 醫師 職護',
  'workplace-health-nurse': '已有職護 特約醫師 臨場醫師 廠醫 高雄 屏東 醫師到場 勞工健康服務醫師',
  'new-factory-health-service': '新公司 新設公司 新廠 第一次臨場服務',
  'kaohsiung-pingtung-workplace-health': '高雄臨場服務 屏東臨場服務 高雄臨場醫師 屏東臨場醫師 高雄職護 屏東職護',
  'workplace-health-contract': '年度續約 更換臨場醫師 換醫師 合約到期 特約機構',
  'workplace-health-cost': '臨場服務費用 臨場服務價格 臨場服務報價 詢價',
  'workplace-health-guide': '50人 100人 臨場服務',
};

function normalize(value: string) {
  return value.normalize('NFKC').toLowerCase().trim()
    .replace(/(\d)\s+人/g, '$1人')
    .replace(/(高雄)市|(屏東)縣/g, '$1$2')
    .replace(/臨廠|駐廠/g, '臨場')
    .replace(/臨場健康服務/g, '臨場服務')
    .replace(/廠護|職業衛生護理師|勞工健康服務護理人員/g, '職護')
    .replace(/新設(?:立的?)?公司/g, '新公司')
    .replace(/glp[\s‐‑–-]?1/g, 'glp1');
}

export function articleMatcher(query: string) {
  const terms = normalize(query).split(/\s+/).filter(Boolean);
  return (text: string) => {
    if (!terms.length) return true;
    const haystack = normalize(text);
    return terms.every(term => {
      if (!/^\d+人/.test(term)) return haystack.includes(term);
      // A 150-person example should not appear for a 50-person search.
      let at = haystack.indexOf(term);
      while (at > 0 && /\d/.test(haystack[at - 1])) at = haystack.indexOf(term, at + 1);
      return at >= 0;
    });
  };
}
