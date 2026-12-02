/**
 * 상가 임대료·권리금 계산기 — UI 컨트롤러
 */
(function () {
  'use strict';

  var calc = window.RentCalc;
  if (!calc) return;

  var STORAGE_KEY = 'boss_rent_state_v1';
  var $ = function (id) { return document.getElementById(id); };

  var els = {
    deposit: $('deposit'),
    rent: $('rent'),
    mgmt: $('mgmt'),
    premium: $('premium'),
    facility: $('facility'),
    lease: $('lease'),
    escalation: $('escalation'),
    industry: $('industry'),
    revenue: $('revenue'),
    cogs: $('cogs'),
    labor: $('labor'),
    other: $('other'),
    rPremiumMonths: $('r-premium-months'),
    rRentRatio: $('r-rent-ratio'),
    rProfit: $('r-profit'),
    rInvestMonths: $('r-invest-months'),
    verdictTitle: $('verdict-title'),
    verdictRatio: $('verdict-ratio'),
    verdictFill: $('verdict-fill'),
    verdictDesc: $('verdict-desc'),
    riskCard: $('risk-card'),
    riskLine: $('risk-line'),
    bepCard: $('bep-card'),
    bepLine: $('bep-line'),
    scenarioBody: $('scenario-body'),
    scheduleWrap: $('schedule-wrap'),
    toggleTable: $('toggle-table'),
    csvBtn: $('csv-btn')
  };

  var lastResult = null;

  function monthsText(m) {
    if (m == null || !isFinite(m)) return '—';
    var rounded = Math.round(m * 10) / 10;
    if (rounded >= 100) return Math.round(rounded).toLocaleString('ko-KR') + '<small>개월</small>';
    return rounded.toLocaleString('ko-KR') + '<small>개월</small>';
  }

  function readState() {
    return {
      deposit: calc.manwonToWon(els.deposit.value),
      monthlyRent: calc.manwonToWon(els.rent.value),
      mgmtFee: calc.manwonToWon(els.mgmt.value),
      premium: calc.manwonToWon(els.premium.value),
      facility: calc.manwonToWon(els.facility.value),
      leaseMonths: Number(els.lease.value) || 0,
      escalation: Number(els.escalation.value) || 0,
      industry: els.industry.value,
      revenue: calc.manwonToWon(els.revenue.value),
      cogsRate: Number(els.cogs.value) || 0,
      labor: calc.manwonToWon(els.labor.value),
      otherFixed: calc.manwonToWon(els.other.value)
    };
  }

  function saveState() {
    try {
      var s = {};
      ['deposit', 'rent', 'mgmt', 'premium', 'facility', 'lease', 'escalation', 'revenue', 'cogs', 'labor', 'other'].forEach(function (k) {
        s[k] = els[k].value;
      });
      s.industry = els.industry.value;
      localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
    } catch (e) { /* 저장소를 쓸 수 없는 환경은 무시 */ }
  }

  function loadState() {
    var raw;
    try { raw = localStorage.getItem(STORAGE_KEY); } catch (e) { return; }
    if (!raw) return;
    var s;
    try { s = JSON.parse(raw); } catch (e) { return; }
    ['deposit', 'rent', 'mgmt', 'premium', 'facility', 'lease', 'escalation', 'revenue', 'cogs', 'labor', 'other'].forEach(function (k) {
      if (s[k] != null) els[k].value = s[k];
    });
    if (s.industry) els.industry.value = s.industry;
  }

  function renderVerdict(res) {
    if (res.verdict === 'unknown') {
      els.verdictTitle.textContent = '적정 임대료율 판정';
      els.verdictRatio.textContent = '—';
      els.verdictFill.style.width = '0%';
      els.verdictDesc.textContent = '매출과 월 임대료를 입력하면 업종 기준으로 판정합니다.';
      return;
    }
    var color = res.verdict === 'safe' ? 'var(--emerald)' : res.verdict === 'caution' ? 'var(--amber)' : 'var(--red)';
    var maxScale = res.band.max * 1.6;
    var pct = Math.min(100, Math.max(0, (res.rentRatio / maxScale) * 100));

    els.verdictTitle.textContent = res.industryLabel + ' 기준 (' + res.band.min + '~' + res.band.max + '%)';
    els.verdictRatio.textContent = res.rentRatio.toFixed(1) + '%';
    els.verdictRatio.style.color = color;
    els.verdictFill.style.width = pct + '%';
    els.verdictFill.style.background = color;

    var msg;
    if (res.verdict === 'safe') {
      msg = '적정 범위입니다. 월 매출의 ' + res.rentRatio.toFixed(1) + '%가 임대료로 나가고, 관리비까지 포함하면 ' + res.rentRatioAll.toFixed(1) + '%입니다.';
    } else if (res.verdict === 'caution') {
      msg = '주의 구간입니다. 업종 상한(' + res.band.max + '%)을 넘었습니다. 관리비 포함 ' + res.rentRatioAll.toFixed(1) + '%로, 매출이 조금만 줄어도 순수익이 사라질 수 있습니다.';
    } else {
      msg = '위험 구간입니다. 업종 상한의 1.25배를 넘었습니다. 원가·인건비를 줄여도 임대료만으로 적자가 날 수 있는 조건입니다.';
    }
    els.verdictDesc.textContent = msg;
  }

  function renderRisk(res) {
    if (!res.premium || res.premium <= 0) {
      els.riskCard.hidden = true;
      return;
    }
    els.riskCard.hidden = false;
    var text;
    if (res.monthlyProfit <= 0) {
      text = '월 순수익이 0 이하입니다. 이 조건에서는 권리금을 회수할 수 없습니다.';
    } else if (res.premiumRisk === 'over') {
      text = '권리금 회수에 ' + Math.round(res.premiumMonths) + '개월이 걸리는데 잔여 임대기간은 ' + res.leaseMonths +
        '개월입니다. 갱신이 되지 않으면 회수 전에 나와야 할 수 있습니다.';
    } else {
      text = '권리금 회수 ' + Math.round(res.premiumMonths) + '개월 · 잔여 임대기간 ' + res.leaseMonths +
        '개월로, 기간 안에 회수 가능한 조건입니다.';
    }
    els.riskLine.textContent = text;
    els.riskCard.style.background = res.premiumRisk === 'over' || res.monthlyProfit <= 0 ? 'var(--red-bg)' : 'var(--amber-bg)';
    els.riskCard.style.borderColor = res.premiumRisk === 'over' || res.monthlyProfit <= 0 ? '#FECACA' : '#FDE68A';
    els.riskCard.style.color = res.premiumRisk === 'over' || res.monthlyProfit <= 0 ? '#7F1D1D' : '#78350F';
  }

  function renderBep(res) {
    if (res.bepRevenue == null || res.bepRevenue <= 0) {
      els.bepCard.hidden = true;
      return;
    }
    els.bepCard.hidden = false;
    var gap = res.revenue - res.bepRevenue;
    var line = '월 ' + calc.formatManwon(res.bepRevenue) + ' 이상 팔아야 본전입니다.';
    if (res.revenue > 0) {
      line += gap >= 0
        ? ' 예상 매출은 본전보다 ' + calc.formatManwon(gap) + ' 높습니다.'
        : ' 예상 매출이 본전보다 ' + calc.formatManwon(-gap) + ' 낮습니다.';
    }
    els.bepLine.textContent = line;
  }

  function renderScenario(res) {
    var rows = res.scenario.map(function (row) {
      return '<tr><td>' + row.year + '년차</td><td>' + calc.formatNumber(row.monthly) +
        '원</td><td>' + calc.formatNumber(row.annual) + '원</td><td>' + calc.formatNumber(row.cumulative) + '원</td></tr>';
    });
    els.scenarioBody.innerHTML = rows.join('');
  }

  function update() {
    var res = calc.calculate(readState());
    lastResult = res;

    els.rPremiumMonths.innerHTML = monthsText(res.premiumMonths);
    els.rRentRatio.innerHTML = res.revenue > 0 && res.monthlyRent > 0 ? res.rentRatio.toFixed(1) + '<small>%</small>' : '—';
    els.rProfit.innerHTML = calc.formatNumber(Math.round(res.monthlyProfit / 10000)) + '<small>만 원</small>';
    els.rInvestMonths.innerHTML = monthsText(res.investMonths);

    renderVerdict(res);
    renderRisk(res);
    renderBep(res);
    renderScenario(res);
    saveState();
  }

  function bindChips() {
    document.querySelectorAll('.chip[data-deposit]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        els.deposit.value = btn.getAttribute('data-deposit');
        update();
      });
    });
    document.querySelectorAll('.chip[data-revenue]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        els.revenue.value = btn.getAttribute('data-revenue');
        update();
      });
    });
  }

  function bindEvents() {
    [els.deposit, els.rent, els.mgmt, els.premium, els.facility, els.lease, els.escalation,
      els.revenue, els.cogs, els.labor, els.other, els.industry].forEach(function (el) {
      el.addEventListener('input', update);
      el.addEventListener('change', update);
    });

    els.toggleTable.addEventListener('click', function () {
      var expanded = els.toggleTable.getAttribute('aria-expanded') === 'true';
      els.toggleTable.setAttribute('aria-expanded', String(!expanded));
      els.toggleTable.textContent = expanded ? '펼치기' : '접기';
      els.scheduleWrap.style.display = expanded ? 'none' : 'block';
    });

    els.csvBtn.addEventListener('click', function () {
      if (!lastResult) return;
      var blob = new Blob(['\ufeff' + calc.toCSV(lastResult)], { type: 'text/csv;charset=utf-8;' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = '임대료상승시나리오_' + lastResult.scenario.length + '년.csv';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    });
  }

  loadState();
  bindChips();
  bindEvents();
  update();
})();
