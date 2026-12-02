/**
 * 상가 임대료·권리금 회수기간 계산 엔진 (DOM 비의존)
 * - 권리금 회수기간 / 총 투자 회수기간
 * - 업종별 적정 임대료율 판정
 * - 보증금 환산(개월치), 손익분기 매출
 * - 임대료 상승 시나리오(연차별)
 */
(function (global) {
  'use strict';

  // 업종별 적정 임대료율(월 임대료 ÷ 월 매출) 기준 — 실무에서 통용되는 범위
  var INDUSTRIES = {
    food:     { label: '음식점·주점',        min: 8,  max: 12 },
    cafe:     { label: '카페·디저트',        min: 10, max: 15 },
    retail:   { label: '소매·편의점',        min: 5,  max: 10 },
    service:  { label: '서비스·미용·학원',   min: 10, max: 15 },
    etc:      { label: '기타·무인 매장',     min: 8,  max: 12 }
  };

  function round(n) {
    return Math.round(n);
  }

  /**
   * @param {Object} input
   * @param {number} input.deposit        보증금(원)
   * @param {number} input.monthlyRent    월 임대료(원)
   * @param {number} input.mgmtFee        월 관리비(원)
   * @param {number} input.premium        권리금(원)
   * @param {number} input.facility       시설·인테리어 투자(원)
   * @param {number} input.leaseMonths    잔여 임대기간(개월)
   * @param {number} input.escalation     연 임대료 상승률(%)
   * @param {number} input.revenue        월 매출(원)
   * @param {number} input.cogsRate       원가율(%)
   * @param {number} input.labor          월 인건비(원)
   * @param {number} input.otherFixed     기타 월 고정비(원)
   * @param {string} input.industry       INDUSTRIES 키
   */
  function calculate(input) {
    var deposit = Math.max(0, Number(input.deposit) || 0);
    var rent = Math.max(0, Number(input.monthlyRent) || 0);
    var mgmt = Math.max(0, Number(input.mgmtFee) || 0);
    var premium = Math.max(0, Number(input.premium) || 0);
    var facility = Math.max(0, Number(input.facility) || 0);
    var leaseMonths = Math.max(0, Math.floor(Number(input.leaseMonths) || 0));
    var esc = Math.max(0, Number(input.escalation) || 0);
    var revenue = Math.max(0, Number(input.revenue) || 0);
    var cogsRate = Math.min(100, Math.max(0, Number(input.cogsRate) || 0));
    var labor = Math.max(0, Number(input.labor) || 0);
    var other = Math.max(0, Number(input.otherFixed) || 0);
    var industry = INDUSTRIES[input.industry] ? input.industry : 'food';

    // 월 고정비: 임대료 + 관리비 + 인건비 + 기타
    var rentCost = rent + mgmt;
    var fixedCost = rentCost + labor + other;
    var grossProfit = revenue * (1 - cogsRate / 100);
    var monthlyProfit = grossProfit - fixedCost;

    // 임대료율
    var rentRatio = revenue > 0 ? (rent / revenue) * 100 : 0;
    var rentRatioAll = revenue > 0 ? (rentCost / revenue) * 100 : 0;

    // 권리금 회수기간(개월)
    var premiumMonths = premium > 0 && monthlyProfit > 0 ? premium / monthlyProfit : null;

    // 총 투자(보증금 + 권리금 + 시설) 회수기간
    var totalInvest = deposit + premium + facility;
    var investMonths = totalInvest > 0 && monthlyProfit > 0 ? totalInvest / monthlyProfit : null;

    // 보증금 환산 (몇 개월치 임대료)
    var depositMonths = rent > 0 ? deposit / rent : null;

    // 손익분기 매출 (원가율 100% 이상이면 계산 불가)
    var bepRevenue = cogsRate < 100 ? fixedCost / (1 - cogsRate / 100) : null;

    // 적정 임대료율 판정
    var band = INDUSTRIES[industry];
    var verdict = 'unknown';
    if (revenue > 0 && rent > 0) {
      if (rentRatio <= band.max) verdict = 'safe';
      else if (rentRatio <= band.max * 1.25) verdict = 'caution';
      else verdict = 'danger';
    }

    // 잔여 임대기간 내 회수 가능 여부
    var premiumRisk = null;
    if (premium > 0 && premiumMonths != null && leaseMonths > 0) {
      premiumRisk = premiumMonths <= leaseMonths ? 'ok' : 'over';
    }

    // 임대료 상승 시나리오 (1~5년)
    var horizon = 5;
    var scenario = [];
    var cum = 0;
    for (var y = 1; y <= horizon; y++) {
      var monthly = rent * Math.pow(1 + esc / 100, y - 1);
      var annual = monthly * 12;
      cum += annual;
      scenario.push({
        year: y,
        monthly: round(monthly),
        annual: round(annual),
        cumulative: round(cum)
      });
    }

    return {
      monthlyRent: rent,
      mgmtFee: mgmt,
      rentCost: rentCost,
      fixedCost: fixedCost,
      deposit: deposit,
      premium: premium,
      facility: facility,
      revenue: revenue,
      cogsRate: cogsRate,
      grossProfit: grossProfit,
      monthlyProfit: monthlyProfit,
      rentRatio: rentRatio,
      rentRatioAll: rentRatioAll,
      industry: industry,
      industryLabel: band.label,
      band: { min: band.min, max: band.max },
      verdict: verdict,
      premiumMonths: premiumMonths,
      premiumRisk: premiumRisk,
      totalInvest: totalInvest,
      investMonths: investMonths,
      depositMonths: depositMonths,
      bepRevenue: bepRevenue,
      scenario: scenario,
      leaseMonths: leaseMonths
    };
  }

  function formatNumber(n) {
    return Math.round(Number(n) || 0).toLocaleString('ko-KR');
  }

  function formatKRW(n) {
    return formatNumber(n) + '원';
  }

  function formatManwon(n) {
    return formatNumber(Math.round((Number(n) || 0) / 10000)) + '만 원';
  }

  function manwonToWon(v) {
    return Math.round((Number(v) || 0) * 10000);
  }

  function toCSV(res) {
    var lines = ['연차,월 임대료(원),연간 임대료(원),누적 임대료(원)'];
    res.scenario.forEach(function (row) {
      lines.push([row.year + '년', row.monthly, row.annual, row.cumulative].join(','));
    });
    return lines.join('\n');
  }

  var api = {
    calculate: calculate,
    formatKRW: formatKRW,
    formatNumber: formatNumber,
    formatManwon: formatManwon,
    manwonToWon: manwonToWon,
    toCSV: toCSV,
    INDUSTRIES: INDUSTRIES
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    global.RentCalc = api;
  }
})(this);
