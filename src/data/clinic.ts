// 陳昱彰醫師門診地點資訊
// 最後更新:2026-12-28

export const CLINIC_SCHEDULE = '陳昱彰醫師週五在義大醫院看診，上午是家醫科，下午是減重門診（掛號請選「內科減重」）。週五 18:00–21:00 在旗山大政診所看診。';

export const CHECKUP_REPORT = {
  eligibility: '報告解說僅限已在義大醫院完成高階健檢者，無法單獨預約。',
  schedule: '陳昱彰醫師的解說時段為週一、週二上午，須由健診中心安排。',
};

export interface ClinicLocation {
  id: string;
  name: string;
  shortName: string;
  role: 'primary' | 'satellite';
  address: {
    streetAddress: string;
    addressLocality: string;
    addressRegion: string;
    postalCode: string;
    addressCountry: string;
  };
  geo: { lat: number; lng: number };
  telephone: string;
  mapUrl: string;
  bookingUrl?: string;
  hours: Array<{
    label: string;
    session: '上午' | '下午' | '夜間';
    day: string; // 'Monday' | 'Tuesday' | ...
    dayLabel: string;
    opens: string;
    closes: string;
    focus: string;
  }>;
  services: string[];
  radiusNote: string;
}

export const EDAH_TEAM_URL = 'https://exdep.edah.org.tw/bmi/index.php/2021-03-15-01-33-58/2021-03-15-01-34-57';
export const EDAH_TRAFFIC_URL = 'https://webreg.edah.org.tw/Other/Traffic';

export const EDAH: ClinicLocation = {
  id: 'edah',
  name: '義大醫院 家庭暨社區醫學部 / 減重中心',
  shortName: '義大醫院',
  role: 'primary',
  address: {
    streetAddress: '角宿里義大路 1 號(A 棟)',
    addressLocality: '燕巢區',
    addressRegion: '高雄市',
    postalCode: '82445',
    addressCountry: 'TW',
  },
  // 院方交通頁指向的燕巢本院地標，非特定門診入口。
  geo: { lat: 22.7659067, lng: 120.3643555 },
  telephone: '+886-7-615-0011',
  mapUrl: 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent('義大醫院,高雄市燕巢區義大路1號'),
  bookingUrl: 'https://webreg.edah.org.tw/Register/ChooseDoctorTime/2675',
  hours: [
    {
      label: '週一上午・義大健診中心',
      session: '上午',
      day: 'Monday',
      dayLabel: '週一',
      opens: '08:30',
      closes: '12:00',
      focus: '義大高階健檢後的報告解說（限已完成檢查者）',
    },
    {
      label: '週二上午・義大健診中心',
      session: '上午',
      day: 'Tuesday',
      dayLabel: '週二',
      opens: '08:30',
      closes: '12:00',
      focus: '義大高階健檢後的報告解說（限已完成檢查者）',
    },
    {
      label: '週五上午・家醫科門診',
      session: '上午',
      day: 'Friday',
      dayLabel: '週五',
      opens: '08:30',
      closes: '12:00',
      focus: '家庭醫學・慢性病追蹤',
    },
    {
      label: '週五下午・減重中心（內科減重）',
      session: '下午',
      day: 'Friday',
      dayLabel: '週五',
      opens: '13:30',
      closes: '17:00',
      focus: '藥物減重(含 GLP-1 類)・肥胖醫學',
    },
  ],
  services: [
    '家庭醫學科門診',
    '高階健檢請另向義大醫院健診中心預約',
    '慢性病(高血壓、糖尿病、高血脂)整合管理',
    '藥物減重門診（含非 GLP-1 口服藥 Contrave、GIP/GLP-1 雙受體促效劑猛健樂與 GLP-1 類藥物）',
    '骨質疏鬆評估',
    '職業醫學諮詢',
  ],
  radiusNote: '義大醫院位於高雄市燕巢區,鄰近橋頭、岡山、路竹、楠梓、左營;提供醫學中心等級的完整檢查設備與團隊支援。',
};

export const DAZHENG: ClinicLocation = {
  id: 'dazheng',
  name: '大政診所(週五夜診)',
  shortName: '旗山大政診所',
  role: 'satellite',
  address: {
    streetAddress: '瑞吉里延平一路 337 號',
    addressLocality: '旗山區',
    addressRegion: '高雄市',
    postalCode: '842',
    addressCountry: 'TW',
  },
  geo: { lat: 22.892365, lng: 120.4836464 },
  telephone: '+886-7-662-2588',
  mapUrl: 'https://maps.app.goo.gl/JcgmsZQqFahbT2T1A',
  hours: [
    {
      label: '週五夜診・家醫科 + 減重',
      session: '夜間',
      day: 'Friday',
      dayLabel: '週五',
      opens: '18:00',
      closes: '21:00',
      focus: '家庭醫學・三高追蹤・藥物減重(含 GLP-1)',
    },
  ],
  services: [
    '家庭醫學科夜診',
    '三高慢性病持續處方',
    '藥物減重門診(含 GLP-1 類)',
    '下班後就醫・自費減重諮詢',
  ],
  radiusNote: '適合旗山、美濃、田寮、內門一帶的居民,以及下班後才有空就診的上班族。從旗山市區步行可達,自備停車。',
};

export const CLINICS: ClinicLocation[] = [EDAH, DAZHENG];

// 地理輻射半徑(用於 SEO 關鍵字與 FAQ)
export const QISHAN_RADIUS = ['旗山', '美濃', '田寮', '內門'];

// 清楚的分流語句:不是互斥,是不同使用情境
export const POSITIONING = {
  edah: {
    headline: '需要進一步檢查或轉診時',
    bestFor: [
      '已做過健檢，想依檢查結果討論減重與慢性病管理',
      '需要進一步做代謝或影像檢查',
      '白天時段較方便就診',
      '通勤路線順義大(燕巢/楠梓/岡山/橋頭/路竹/左營)',
    ],
  },
  dazheng: {
    headline: '下班後就診・地利之便',
    bestFor: [
      '住在旗山、美濃、田寮、內門一帶的居民',
      '想打 GLP-1 類減重藥、需要穩定回診追蹤,但義大太遠',
      '三高慢性病需要固定處方、不想跑大醫院',
      '白天要上班、只能晚上看診',
    ],
  },
};
