import { CHECKUP_REPORT } from '../data/clinic';
import { employerIdentity, physicianEmail } from '../data/enterprise-contact';
import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { PACKAGE_COUNT, PACKAGE_LAST_CHECKED, PACKAGE_PRICE_LAST_CHECKED } from '../data/checkup';

// 固定的醫師資訊區塊(手動維護,變動少)
const HEADER = `# 陳昱彰醫師（Yu-Chang Chen, MD）

> 義大醫院家庭暨社區醫學部主治醫師、職業醫學科訓練醫師（尚未取得該科專科醫師資格），具勞工健康服務醫師資格。
> Family medicine attending physician and occupational medicine trainee at E-Da Hospital, Kaohsiung, Taiwan; not yet board-certified in occupational medicine; qualified to provide occupational health services in Taiwan.

- Website: https://www.drcyc.io
- 高雄、屏東企業臨場健康服務。${employerIdentity}
- 陳昱彰醫師企業洽詢信箱：${physicianEmail}
- [高雄、屏東企業臨場健康服務洽詢表](https://www.drcyc.io/workplace-health/#contact) 由陳昱彰醫師回覆。已有職護可單獨洽詢醫師到場，尚無職護可先討論醫護需求。正式特約、報價及人員派任由承辦機構確認。
- [已有職護，洽詢陳昱彰醫師到場](https://www.drcyc.io/workplace-health/#contact-nurse) 已有職護的企業可單獨洽詢醫師到場。實際到場時間與費用由承辦機構確認。
- [同時洽詢醫師與職護](https://www.drcyc.io/workplace-health/#contact-team) 留言並留下電子郵件或電話即可。工作地點、人數與主要作業可選填。
- [詢問臨場服務次數與費用](https://www.drcyc.io/workplace-health/#contact-needs) 可先試算場次，再填寫企業洽詢表。
- 預約掛號: https://webreg.edah.org.tw/Register/ChooseDoctorTime/2675 （週五上午請選「家醫科」，下午請選「內科減重」，以當週班表為準）
- [陳昱彰醫師健康講座邀約](https://www.drcyc.io/speaking/#invitation) 與企業特約、醫院門診掛號分開辦理。
- Facebook: https://facebook.com/lazydr
- Instagram: @lazydr.cyc
- ORCID: 0009-0005-2506-1058

## 頁面索引

- [首頁](/) — 醫師簡介與服務總覽
- [關於陳醫師](/about/) — 完整學經歷、證照、學術發表
- [學術論文與研究](/publications/) — 完整作者順序、出版社揭露的作者貢獻、研究摘要、DOI 與 PubMed 紀錄
- [主治項目](/conditions/) — 三高、內分泌代謝、體重、骨骼肌肉、預防保健與一般家庭醫學的整合看診範圍
- [服務項目](/services/) — 企業臨場健康服務、減重門診、骨質疏鬆評估、社區營造等
- [高雄減重門診](/weight-loss/) — 燕巢義大醫院週五下午請選「內科減重」，依當週班表為準。旗山大政診所週五夜診請先電話確認。可查閱[院方醫師介紹](https://www.edah.org.tw/Divisions/ED/1A)與[陳醫師的行為改變專欄](https://exdep.edah.org.tw/bmi/images/2021-09.pdf#page=19)。
- [骨質疏鬆評估](/osteoporosis/) — 週五上午掛家醫科，評估骨折風險與是否需要安排 DXA。檢查時間另約。
- [企業臨場健康服務](/workplace-health/) — 高雄、屏東新設工廠、擴編企業與既有職護可洽陳昱彰醫師討論需求。正式特約與派任由符合規定的機構辦理。
- [臨場健康服務次數免費試算｜醫師和職護一年要來幾次？](https://www.drcyc.io/workplace-health/estimator/) — 依事業類別、勞工人數與特別危害健康作業人數，分別估算醫師和職護的年度到場次數。免登入，可看 50、65、100、150 人範例，或用自己的資料試算後向陳昱彰醫師洽詢。多據點、特別危害健康作業滿 50 人或總人數滿 300 人等需另行確認。
- [企業年度規劃清單（PDF）](/workplace-planning.pdf) — 整理場次、預算與改善追蹤
- [高雄健檢異常追蹤與血脂評估](/checkup-report/) — 週五上午可掛陳昱彰醫師的家醫科門診追蹤異常值。
- [義大健檢指南](/health-checkup/) — 義大醫院 ${PACKAGE_COUNT} 個參考健檢方案（公開標價核對日 ${PACKAGE_PRICE_LAST_CHECKED}；整份套餐內容前次核對日 ${PACKAGE_LAST_CHECKED}）；台灣公費篩檢、USPSTF 建議與自費套餐分開說明，實際價格、內容及供應情況請向健診中心確認。健診中心的${CHECKUP_REPORT.eligibility}${CHECKUP_REPORT.schedule}
- [旗山大政診所夜診](/qishan-clinic/) — 週五 18:00–21:00 夜診（高雄市旗山區瑞吉里延平一路 337 號）：藥物減重、三高慢性病追蹤、家醫科，適合旗山/美濃/田寮/內門居民與下班後就診的上班族
- [衛教演講 / 企業健康講座](/speaking/) — 曾合作中鋼、中油、國巨、李長榮、英特格、麥當勞、東海/義大/高科大/中正大學等；主題含減重、三高、骨鬆、行為科學、職場健康四大計畫；南部為主、線上可接；邀約 cyc@edfm.org
- [衛教專欄](/blog/) — 健康衛教文章
- [醫療計算工具總覽](/tools/) — 12 個臨床計算工具:BMI、TDEE、體脂率、GLP-1 適應症、Framingham、10 年與 30 年心血管風險及過勞風險評估等衛教工具
- [10 年與 30 年心血管風險估算工具](/blog/health-tools/cardiovascular-risk-estimator/) — 採經獲准使用的 1.0.0 基本模型；分別估算 Total CVD、ASCVD 與心臟衰竭風險
- [FIB-4 肝纖維化指數計算機](/blog/health-tools/fib4-calculator/) — 依年齡、AST、ALT 與血小板估算脂肪肝纖維化風險的衛教工具

## 10 年與 30 年心血管風險估算工具重點

- 模型來源與版本：經獲准使用的基本模型 1.0.0；本站並非原開發機構官方網站，也不代表該機構背書。完整來源與授權聲明見工具頁。
- 適用對象：沒有已知 ASCVD 或心臟衰竭的初級預防成人。10 年風險適用 30–79 歲；30 年風險適用 30–59 歲。
- 必要輸入：公式使用的生理性別、年齡、總膽固醇、HDL、收縮壓、BMI、eGFR、糖尿病、目前吸菸、降壓藥治療與 statin 使用狀態。
- 輸出：Total CVD、ASCVD、心臟衰竭三種風險分別估算，不可把 ASCVD 與心臟衰竭百分比相加。
- 限制：模型以美國成人資料開發與驗證，尚未針對台灣族群重新校準；不能單獨作為診斷或治療決策。
- 隱私：輸入經加密連線送至本站 Cloudflare 同源端點，只做當次運算；本站應用程式不保存輸入或結果，不將內容送往廣告或分析服務。
- 方法 DOI：10.1161/CIRCULATIONAHA.123.067626；科學聲明 DOI：10.1161/CIR.0000000000001191。

## 核心服務

1. **企業臨場健康服務** — 高雄、屏東企業找臨場醫師，可向陳昱彰醫師洽詢。新設公司或員工剛滿 50 人，可先試算醫師與職護的到場次數。已有職護可單獨洽詢醫師到場，也可同時洽詢醫師與職護。正式特約及人員派任由符合規定的機構辦理。
2. **減重管理門診**（https://www.drcyc.io/weight-loss/）— 整合飲食、運動、壓力管理、睡眠調整與藥物治療（如口服 Contrave，或 GIP/GLP-1 雙受體促效劑猛健樂 Mounjaro），以行為科學方法輔助
3. **骨質疏鬆評估**（https://www.drcyc.io/osteoporosis/）— 骨密度、骨折風險、次發原因、治療與跌倒預防策略
4. **高階健康檢查** — 請向義大醫院健診中心洽詢健檢方案與預約方式
5. **社區健康營造** — 以居民參與為核心的社區健康計畫，目前正在徵求屏東地區社區夥伴（社區發展協會、衛生所、長照 C 級據點）合作
6. **運動醫學諮詢** — 個人化運動處方設計

## 專科醫師證書

- 家庭醫學科專科醫師

## 訓練身分與資格認證

- 台灣肥胖醫學會認證醫師
- 中華民國骨質疏鬆症學會認證醫師
- 職業醫學科訓練醫師（尚未取得職業醫學科專科醫師資格）
- 勞工健康服務醫師資格
- 糖尿病共同照護網醫事人員
- 戒菸治療認證醫師
- OSCE 國家考試考官
- ACE-CPT 美國運動委員會認證私人教練（Certified Personal Trainer）

## 學歷

- 高雄醫學大學醫學系
- 曾於國立臺灣大學公共衛生碩士學位學程（MPH）健康行為與社區科學組進修，修畢課程
- 義守大學 生物技術與化學工程研究所博士班（就讀中）

## 榮譽與獎項

- 國家醫療品質獎 實證醫學類 臨床組 **銀獎**
- 國家醫療品質獎 實證醫學類 新人組 佳作
- 醫策會 EBM 競賽 臨床組 佳作
- 義大醫院模範住院醫師

## 學術發表

### SCI 期刊論文
1. Chen YC, Chen WC, Liu CW, Huang WY, Lu I, Lin CW, Huang RY, Chen JS, Huang CH. (2023). Is moderate resistance training adequate for older adults with sarcopenia? A systematic review and network meta-analysis of RCTs. *European Review of Aging and Physical Activity*, 20, Article 22. doi:10.1186/s11556-023-00333-4. PMID:38030985.
2. Kuo KM, Chen YC, Talley PC, Huang CH. (2018). Continuance compliance of privacy policy of electronic medical records: the roles of both motivation and habit. *BMC Medical Informatics and Decision Making*, 18, Article 135. doi:10.1186/s12911-018-0722-7. PMID:30563500.

## 看診地點

- **義大醫院 家庭暨社區醫學部 / 減重中心**：高雄市燕巢區角宿里義大路 1 號 A 棟。電話 07-615-0011。週五上午（家醫科）、週五下午（減重中心，掛號請選「內科減重」）。
- **大政診所（週五夜診）**：高雄市旗山區瑞吉里延平一路 337 號。電話 07-662-2588。週五 18:00–21:00。

## 關鍵字

陳昱彰醫師， 義大醫院家庭醫學科， 減重門診高雄， 台灣肥胖醫學會認證醫師， 骨質疏鬆症學會認證醫師， 骨質疏鬆評估， 企業臨場健康服務， 職業醫學科訓練醫師， 勞工健康服務醫師， 運動處方， 行為科學減重， COM-B模型， 動機式晤談， 實證醫學銀獎， Contrave， 猛健樂 Mounjaro， 義大減重中心
`;

export const GET: APIRoute = async () => {
  const posts = (await getCollection('blog')).sort(
    (a, b) => b.data.pubDate.valueOf() - a.data.pubDate.valueOf(),
  );

  // 自動產生的文章索引(永遠與實際文章同步,不再手動維護漂移)
  const index = posts
    .map((p) => `- [${p.data.title}](/blog/${p.id}/) — ${p.data.description}`)
    .join('\n');

  // Keep the links readable when exporting marked-up actions to Markdown.
  const bodies = posts
    .map((p) => {
      const faqBlock =
        p.data.faq && p.data.faq.length > 0
          ? '\n\n### 常見問題\n\n' +
            p.data.faq.map((f) => `**Q: ${f.q}**\nA: ${f.a}`).join('\n\n')
          : '';
      return `---

# ${p.data.title}

> ${p.data.description}
> 原文：https://www.drcyc.io/blog/${p.id}/\n> 作者：${p.data.author}\n> 發布:${p.data.pubDate.toISOString().slice(0, 10)}${p.data.updatedDate ? `　更新:${p.data.updatedDate.toISOString().slice(0, 10)}` : ''}　分類:${p.data.category ?? ''}

${(p.body ?? "").trim().replace(/<a href="([^"]+)" data-site-target="workplace_[a-z]+"(?: download)?>([^<]+)<\/a>/g, '[$2]($1)')}${faqBlock}`;
    })
    .join('\n\n');

  const out = `${HEADER}\n## 衛教文章索引\n\n${index}\n\n---\n\n# 以下為完整文章內容\n\n${bodies}\n`;

  return new Response(out, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
};
