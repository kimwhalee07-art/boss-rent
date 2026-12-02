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

;(function () {
  function initFreeDiagMailto() {
    var btn = document.getElementById('free-diag-cta-btn');
    if (!btn) return;
    btn.addEventListener('click', function () {
      var text = function (id, fb) {
        var el = document.getElementById(id);
        return el && el.textContent ? el.textContent.trim() : (fb || '-');
      };
      var val = function (id, fb) {
        var el = document.getElementById(id);
        return el && el.value ? el.value : (fb || '-');
      };
      var indEl = document.getElementById('industry');
      var industry = indEl && indEl.options && indEl.selectedIndex >= 0 ? indEl.options[indEl.selectedIndex].text : '자영업';
      var premiumMonths = text('r-premium-months');
      var rentRatio = text('r-rent-ratio');
      var profit = text('r-profit');
      var investMonths = text('r-invest-months');
      var revenue = val('revenue', '');
      var rent = val('rent', '');
      var addr = ['monolith.ops.kr', 'gmail.com'].join('@');
      var subject = '[무료 진단 요청] ' + industry + ' 상가 · 임대료율 ' + rentRatio + ' (권리금 회수 ' + premiumMonths + ')';
      var body = [
        '안녕하세요, 상가 임대료·권리금 계산기(rent.bossmargin.kr)에서 내 업종 맞춤 무료 진단을 신청합니다.',
        '',
        '■ 방금 계산한 상가 조건',
        '- 업종: ' + industry,
        '- 월 예상 매출 / 월 임대료: ' + (revenue ? revenue + '만 원' : '-') + ' / ' + (rent ? rent + '만 원' : '-'),
        '- 적정 임대료율: ' + rentRatio,
        '- 예상 월 순수익: ' + profit,
        '- 권리금 회수기간: ' + premiumMonths,
        '- 총 투자 회수기간: ' + investMonths,
        '',
        '■ 추가로 점검받고 싶은 고민(자유 작성):',
        ''
      ].join('\n');
      window.location.href = 'mailto:' + addr + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
    });
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initFreeDiagMailto);
  } else {
    initFreeDiagMailto();
  }
})();

;(function () {
  function buildNextCalcCards() {
    var box = document.getElementById('next-calc-cards');
    if (!box) return;
    var text = function (id) {
      var el = document.getElementById(id);
      return el && el.textContent ? el.textContent.trim() : '';
    };
    var indEl = document.getElementById('industry');
    var industry = indEl && indEl.options && indEl.selectedIndex >= 0 ? indEl.options[indEl.selectedIndex].text : '우리 업종';
    var rentRatio = parseFloat(text('r-rent-ratio').replace(/[^0-9.]/g, ''));
    var highRent = !isNaN(rentRatio) && rentRatio >= 12;

    var cards = [
      {
        title: '소상공인 대출 이자 계산기',
        desc: highRent
          ? industry + ' 임대료율 12% 이상 — 보증금·권리금 대출 이자부터 점검'
          : '보증금·권리금 자금 대출 시 월 원리금 상환액 계산하기',
        url: 'https://loan.bossmargin.kr/'
      },
      {
        title: '사장님 진짜 순수익 계산기',
        desc: industry + ' 월세·배달수수료·인건비·세금 다 뺀 진짜 순수익 확인',
        url: 'https://bossmargin.kr/'
      }
    ];
    box.innerHTML = '';
    cards.forEach(function (c) {
      var a = document.createElement('a');
      a.href = c.url;
      a.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:10px;padding:11px 14px;border:1px solid #E2E8F0;border-radius:12px;background:#F8FAFC;text-decoration:none;color:#0F172A;min-height:46px;';
      var left = document.createElement('div');
      var t = document.createElement('div');
      t.textContent = c.title;
      t.style.cssText = 'font-size:14px;font-weight:700;color:#1B64DA;';
      var d = document.createElement('div');
      d.textContent = c.desc;
      d.style.cssText = 'font-size:12px;color:#475569;margin-top:2px;line-height:1.4;word-break:keep-all;';
      var arr = document.createElement('span');
      arr.textContent = '→';
      arr.style.cssText = 'font-size:15px;font-weight:700;color:#1B64DA;flex-shrink:0;';
      left.appendChild(t);
      left.appendChild(d);
      a.appendChild(left);
      a.appendChild(arr);
      box.appendChild(a);
    });
  }
  function initNextCalc() {
    buildNextCalcCards();
    document.addEventListener('input', function () { setTimeout(buildNextCalcCards, 40); });
    document.addEventListener('change', function () { setTimeout(buildNextCalcCards, 40); });
    document.addEventListener('click', function () { setTimeout(buildNextCalcCards, 40); });
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initNextCalc);
  } else {
    initNextCalc();
  }
})();
;(function () {
  function fallbackCopy(text, onDone, onFail) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0;';
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      var ok = document.execCommand('copy');
      document.body.removeChild(ta);
      if (ok) onDone();
      else onFail();
    } catch (e) {
      onFail();
    }
  }
  function copyText(text, onDone, onFail) {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      navigator.clipboard.writeText(text).then(onDone, function () {
        fallbackCopy(text, onDone, onFail);
      });
    } else {
      fallbackCopy(text, onDone, onFail);
    }
  }
  function bindCopyButton(siteName, buildSummary) {
    var btn = document.getElementById('share-copy-btn');
    if (!btn || btn.dataset.shareBound === '1') return;
    btn.dataset.shareBound = '1';
    var origText = btn.textContent;
    var origBg = btn.style.background;
    var origBorder = btn.style.borderColor;
    var origColor = btn.style.color;
    var resetTimer = null;
    btn.addEventListener('click', function () {
      var summary = buildSummary();
      copyText(summary, function () {
        if (resetTimer) clearTimeout(resetTimer);
        btn.textContent = '복사됨 ✓';
        btn.style.background = '#ecfdf5';
        btn.style.borderColor = '#10b981';
        btn.style.color = '#065f46';
        if (typeof window.gtag === 'function') {
          window.gtag('event', 'share_copy_click', { site: siteName });
        }
        resetTimer = setTimeout(function () {
          btn.textContent = origText;
          btn.style.background = origBg;
          btn.style.borderColor = origBorder;
          btn.style.color = origColor;
        }, 2000);
      }, function () {
        if (resetTimer) clearTimeout(resetTimer);
        btn.textContent = '복사 실패 — 길게 눌러 복사';
        resetTimer = setTimeout(function () {
          btn.textContent = origText;
        }, 2500);
      });
    });
  }

  function txt(id, fb) {
    var el = document.getElementById(id);
    return el && el.textContent ? el.textContent.replace(/\s+/g, ' ').trim() : (fb || '-');
  }
  function numVal(id) {
    var el = document.getElementById(id);
    var n = el && el.value ? parseFloat(String(el.value).replace(/,/g, '')) : 0;
    return isNaN(n) ? 0 : n;
  }
  function fmtMan(n) {
    return (Math.round(n * 10) / 10).toLocaleString('ko-KR') + '만 원';
  }
  function initShareCopy() {
    bindCopyButton('boss-rent', function () {
      var rev = numVal('revenue');
      var rent = numVal('rent');
      var mgmt = numVal('mgmt');
      var totalCost = rent + mgmt;
      var ratio = txt('r-rent-ratio');
      var premMonths = txt('r-premium-months');
      var profit = txt('r-profit');
      return '[상가 임대료·권리금 계산] 월매출 ' + fmtMan(rev) + ' · 실질 월비용 ' + fmtMan(totalCost) + '(월세 ' + fmtMan(rent) + '+관리비 ' + fmtMan(mgmt) + ') → 임대료율 ' + ratio + ' · 권리금 회수 ' + premMonths + ' · 예상 순수익 ' + profit + '\n직접 계산해보기 👉 https://rent.bossmargin.kr/?utm_source=share&utm_medium=copy';
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initShareCopy);
  else initShareCopy();
})();
