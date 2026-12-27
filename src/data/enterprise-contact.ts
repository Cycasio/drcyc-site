// One public identity for inquiries. The clinic and its booking phone are separate.
const site = 'https://www.drcyc.io';
const hub = site + '/workplace-health/';
export const physicianEmail = 'cyc@edfm.org';
export const employerIdentity = '陳昱彰醫師為家庭醫學科專科醫師，具勞工健康服務醫師資格。目前為職業醫學科訓練醫師，尚未取得該科專科醫師資格。';
export const employerContact = {
  '@type': 'ContactPoint',
  '@id': hub + '#inquiry-contact',
  name: '陳昱彰醫師｜高雄、屏東企業臨場健康服務洽詢',
  contactType: '企業臨場健康服務洽詢',
  email: physicianEmail,
  url: hub + '#contact',
  areaServed: ['高雄市', '屏東縣'],
};
export const speakingContact = {
  '@type': 'ContactPoint',
  '@id': site + '/speaking/#invitation',
  name: '陳昱彰醫師｜健康講座邀約',
  contactType: '健康講座邀約',
  email: physicianEmail,
  url: site + '/speaking/#invitation',
};
export const workplaceService = {
  '@type': 'Service',
  '@id': hub + '#service',
  name: employerContact.name,
  serviceType: '企業臨場健康服務',
  description: '高雄、屏東企業可向陳昱彰醫師洽詢首次臨場服務、到場次數與費用。已有職護可單獨洽詢醫師到場，也可同時提出醫師和職護的需求。正式特約與人員派任由符合規定的機構辦理。',
  url: hub,
  provider: { '@id': site + '/#person' },
  areaServed: employerContact.areaServed,
  availableChannel: { '@type': 'ServiceChannel', serviceUrl: employerContact.url },
};
