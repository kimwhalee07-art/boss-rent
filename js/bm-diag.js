/* 보스마진 30초 진단 폼 — boss-rent 설정 (빌드 스크립트 생성) */
window.BM_DIAG_CONFIG = window.BM_DIAG_CONFIG || {
  "site": "rent",
  "cta": "월세·권리금 감당할 매출을 더 모으려면, 가게 네이버 플레이스 새는 손님 TOP 3를 받아보세요",
  "resultSelector": "#r-profit",
  "form": {
    "action": "https://docs.google.com/forms/d/e/1FAIpQLScdqbYSMMpgTB72_ORxS-ekwHLUJt56Q4xSHqQv9nX99jEPqw/formResponse",
    "entries": {
      "q1": "1292469325",
      "q2": "358113066",
      "q3": "1958411084",
      "consent": "195433137",
      "partner": "306661317",
      "channel": "746074015",
      "page": "1714656608"
    },
    "fbzx": ""
  }
};
/**
 * 보스마진 30초 진단 폼 — 공통 모듈 (5개 계산기 공용)
 * - 1차 CTA 카드(결과 아래 상시 노출)
 * - 모바일 하단 슬라이드업 바(결과 렌더 후 3초 또는 결과 60% 노출 시 1회, 닫으면 7일)
 * - 데스크톱 우측 sticky 카드(스크롤 50%부터, 여유 폭 있을 때)
 * - 3문항 모달 + 필수/선택 동의 + Google Forms formResponse 제출
 * - 이벤트 훅: view_calc_result / diag_open / diag_submit / diag_step2 / kakao_click
 *
 * 각 사이트에서 이 파일 위쪽 BM_DIAG_CONFIG만 바꿔 쓴다.
 */
(function () {
  'use strict';

  /* ==== 사이트별 설정 (빌드 스크립트가 채움) ==== */
  var CFG = window.BM_DIAG_CONFIG || {};
  if (!CFG.site) return;

  var FORM = CFG.form || {};
  var STORE_BAR = 'bm_diag_bar_closed_v1';
  var STORE_SIDE = 'bm_diag_side_closed_v1';
  var STORE_DONE = 'bm_diag_submitted_v1';
  var SEVEN_DAYS = 7 * 24 * 60 * 60 * 1000;

  /* ==== 유틸 ==== */
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function now() { return Date.now(); }

  function lsGet(key) {
    try { return window.localStorage.getItem(key); } catch (e) { return null; }
  }
  function lsSet(key, val) {
    try { window.localStorage.setItem(key, val); } catch (e) {}
  }
  function ssGet(key) {
    try { return window.sessionStorage.getItem(key); } catch (e) { return null; }
  }
  function ssSet(key, val) {
    try { window.sessionStorage.setItem(key, val); } catch (e) {}
  }

  /* ==== 유입 경로 보존 ==== */
  function readParams() {
    var out = {};
    try {
      var sp = new URLSearchParams(window.location.search);
      ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'from', 'h', 'd', 'step2'].forEach(function (k) {
        var v = sp.get(k);
        if (v) out[k] = v;
      });
    } catch (e) {}
    return out;
  }

  var params = readParams();
  var remembered = {};
  try { remembered = JSON.parse(ssGet('bm_src') || '{}') || {}; } catch (e) { remembered = {}; }
  var source = params.utm_source || params.from || remembered.utm_source || remembered.from || 'direct';
  var utmSource = params.utm_source || remembered.utm_source || '';
  var headlineVariant = (params.h || remembered.h || 'a').toLowerCase() === 'b' ? 'b' : 'a';
  var autoOpen = params.d === '1';
  if (params.utm_source || params.from || params.h) {
    ssSet('bm_src', JSON.stringify({
      utm_source: params.utm_source || remembered.utm_source || '',
      from: params.from || remembered.from || '',
      h: params.h || remembered.h || ''
    }));
  }

  /* ==== 이벤트 훅 ==== */
  var EVENTS_KEY = 'bm_diag_events_v1';
  function track(name, payload) {
    var data = payload || {};
    data.site = CFG.site;
    data.source = source;
    data.h = headlineVariant;
    try {
      window.dataLayer = window.dataLayer || [];
      if (typeof window.gtag === 'function') {
        window.gtag('event', name, data);
      } else {
        window.dataLayer.push(Object.assign({ event: name }, data));
      }
    } catch (e) {}
    try {
      var buf = JSON.parse(lsGet(EVENTS_KEY) || '[]');
      buf.push({ e: name, t: now(), s: CFG.site });
      lsSet(EVENTS_KEY, JSON.stringify(buf.slice(-60)));
    } catch (e2) {}
  }
  window.bmDiagTrack = track;

  /* ==== 헤드라인 / 카피 ==== */
  var HEAD = {
    a: "사장님 가게, 24시간 안에 '새는 돈 3가지' 뽑아드립니다",
    b: '직접 고칠 2가지, 24시간 내 알려드립니다'
  };
  var HEADLINE = HEAD[headlineVariant];

  var SUB1 = '계산기 숫자만 보고 끝내지 마세요. 사장님 가게 화면을 직접 보고, 손님이 빠져나가는 곳을 A4 한 장으로 정리해 드립니다.';
  var SUB2 = '진단은 무료입니다. 전화 영업은 하지 않고, 원하실 때만 세팅을 맡기십니다(15만 원~·작업 확인 후 입금).';
  var BTN = '무료 진단서 받기 (30초) →';

  var CHANNELS = ['네이버 검색', '스레드·인스타', '블로그', '계산기 사이트에서', '소개', '기타'];
  var autoChannel = '계산기 사이트에서';
  (function () {
    var s1 = (params.utm_source || params.from || remembered.utm_source || remembered.from || '').toLowerCase();
    if (/thread|insta|ig/.test(s1)) autoChannel = '스레드·인스타';
    else if (/blog|naver_blog/.test(s1)) autoChannel = '블로그';
    else if (/naver/.test(s1)) autoChannel = '네이버 검색';
    else if (/refer|friend|intro/.test(s1)) autoChannel = '소개';
  })();

  var SITE_LABEL = {
    'boss-margin': '순수익 계산기',
    'alba': '알바 실부담금 계산기',
    'loan': '대출이자 계산기',
    'rent': '임대료·권리금 계산기',
    'vat': '부가세 계산기',
    'diagnosis': '진단서 안내 페이지'
  };

  /* ==== 스타일 ==== */
  var CSS = [
    '.bm-diag-card{background:linear-gradient(180deg,#f7faff 0%,#eef4ff 100%);border:1px solid #cfdcf3;border-radius:14px;padding:16px 16px 14px;margin:12px 0 0;text-align:left;word-break:keep-all;}',
    '.bm-diag-card .bm-eyebrow{display:inline-block;margin:0 0 6px;padding:3px 8px;border-radius:999px;background:#1b64da;color:#fff;font-size:10.5px;font-weight:800;letter-spacing:.06em;}',
    '.bm-diag-card .bm-h{margin:0 0 6px;font-size:16px;line-height:1.35;color:#16213a;font-weight:800;}',
    '.bm-diag-card .bm-sub{margin:0 0 8px;font-size:12.5px;line-height:1.6;color:#3c4a66;}',
    '.bm-diag-card .bm-cta-line{margin:0 0 10px;font-size:13px;line-height:1.5;color:#1b3f8f;font-weight:700;}',
    '.bm-diag-card .bm-sub2{margin:8px 0 0;font-size:11.5px;line-height:1.55;color:#67728c;}',
    '.bm-btn{display:inline-flex;align-items:center;justify-content:center;width:100%;min-height:46px;padding:12px 16px;border:0;border-radius:10px;background:#1b64da;color:#fff;font-size:15px;font-weight:800;cursor:pointer;line-height:1.3;font-family:inherit;}',
    '.bm-btn:hover{background:#1552b8;}',
    '.bm-btn:focus-visible{outline:3px solid #93b4f0;outline-offset:2px;}',
    '.bm-btn-sm{font-size:13.5px;min-height:38px;padding:8px 12px;width:auto;}',
    '.bm-bar{position:fixed;left:0;right:0;bottom:0;z-index:9998;display:flex;align-items:center;gap:10px;padding:9px 12px 11px;background:#fff;border-top:1px solid #d6e0f0;box-shadow:0 -6px 20px rgba(15,23,42,.12);transform:translateY(110%);transition:transform .28s ease;}',
    '.bm-bar.is-open{transform:translateY(0);}',
    '.bm-bar .bm-bar-txt{flex:1;min-width:0;line-height:1.3;}',
    '.bm-bar .bm-bar-txt strong{display:block;font-size:13px;color:#16213a;}',
    '.bm-bar .bm-bar-txt span{display:block;font-size:11px;color:#5b6b86;}',
    '.bm-bar .bm-bar-x{flex:none;width:30px;height:30px;border:0;background:#eef2f8;border-radius:8px;color:#64748b;font-size:16px;cursor:pointer;}',
    '.bm-side{position:fixed;right:18px;bottom:18px;z-index:9997;width:300px;padding:14px;background:#fff;border:1px solid #cfdcf3;border-radius:14px;box-shadow:0 12px 32px rgba(15,23,42,.16);display:none;}',
    '.bm-side.is-open{display:block;}',
    '.bm-side .bm-side-x{position:absolute;top:6px;right:8px;width:26px;height:26px;border:0;background:transparent;color:#94a3b8;font-size:16px;cursor:pointer;}',
    '.bm-side .bm-h{font-size:14.5px;margin:0 0 6px;color:#16213a;font-weight:800;line-height:1.35;}',
    '.bm-side .bm-sub{font-size:11.5px;line-height:1.55;color:#5b6b86;margin:0 0 10px;}',
    '.bm-modal{position:fixed;inset:0;z-index:10000;display:flex;align-items:flex-end;justify-content:center;padding:0;}',
    '.bm-modal[hidden]{display:none;}',
    '.bm-modal-backdrop{position:absolute;inset:0;background:rgba(15,23,42,.55);}',
    '.bm-modal-dialog{position:relative;width:100%;max-width:520px;max-height:92vh;overflow-y:auto;background:#fff;border-radius:16px 16px 0 0;padding:18px 18px 20px;box-shadow:0 -8px 40px rgba(15,23,42,.3);-webkit-overflow-scrolling:touch;}',
    '.bm-modal-x{position:absolute;top:8px;right:10px;width:34px;height:34px;border:0;background:transparent;color:#94a3b8;font-size:24px;line-height:1;cursor:pointer;}',
    '.bm-modal .bm-eyebrow{display:inline-block;margin:0 0 8px;padding:3px 8px;border-radius:999px;background:#1b64da;color:#fff;font-size:10.5px;font-weight:800;letter-spacing:.06em;}',
    '.bm-modal h2{margin:0 0 8px;font-size:19px;line-height:1.35;color:#16213a;padding-right:28px;}',
    '.bm-modal .bm-sub{margin:0 0 14px;font-size:12.5px;line-height:1.6;color:#475569;}',
    '.bm-field{margin:0 0 14px;}',
    '.bm-field>label,.bm-field .bm-label{display:block;margin:0 0 6px;font-size:13.5px;font-weight:700;color:#1e293b;line-height:1.45;}',
    '.bm-req{color:#dc2626;margin-left:2px;}',
    '.bm-input{width:100%;min-height:44px;padding:11px 12px;border:1px solid #cbd5e1;border-radius:10px;font-size:15px;color:#0f172a;background:#fff;font-family:inherit;box-sizing:border-box;}',
    '.bm-input:focus{outline:2px solid #1b64da;outline-offset:0;border-color:#1b64da;}',
    '.bm-opts{display:grid;gap:6px;}',
    '.bm-opt{display:flex;align-items:flex-start;gap:8px;padding:9px 10px;border:1px solid #dbe3ef;border-radius:10px;font-size:13px;line-height:1.45;color:#1e293b;cursor:pointer;background:#fbfcfe;}',
    '.bm-opt input{margin:2px 0 0;flex:none;width:16px;height:16px;accent-color:#1b64da;}',
    '.bm-opt.is-checked{border-color:#1b64da;background:#f2f7ff;}',
    '.bm-chips{display:flex;flex-wrap:wrap;gap:6px;}',
    '.bm-chip{display:inline-flex;align-items:center;gap:5px;padding:8px 11px;border:1px solid #dbe3ef;border-radius:999px;background:#fbfcfe;font-size:12.5px;color:#1e293b;cursor:pointer;line-height:1.2;}',
    '.bm-chip{position:relative;}',
    '.bm-chip input{position:absolute;width:1px;height:1px;opacity:0;margin:0;}',
    '.bm-chip:focus-within{outline:3px solid #93b4f0;outline-offset:1px;}',
    '.bm-chip.is-picked{border-color:#1b64da;background:#eaf2ff;color:#1552b8;font-weight:700;}',
    '.bm-opt-tag{font-weight:500;color:#94a3b8;font-size:11px;margin-left:4px;}',
    '.bm-hint{margin:6px 0 0;font-size:11.5px;color:#64748b;line-height:1.5;}',
    '.bm-check{display:flex;align-items:flex-start;gap:8px;font-size:11.5px;line-height:1.55;color:#475569;cursor:pointer;}',
    '.bm-check input{margin:2px 0 0;flex:none;width:16px;height:16px;accent-color:#1b64da;}',
    '.bm-check strong{color:#1e293b;}',
    '.bm-consent-box{background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:10px;margin:0 0 10px;}',
    '.bm-err{margin:8px 0 0;font-size:12px;color:#dc2626;font-weight:700;display:none;}',
    '.bm-err.is-on{display:block;}',
    '.bm-fine{margin:8px 0 0;font-size:10.5px;line-height:1.5;color:#94a3b8;text-align:center;}',
    '.bm-done{padding:6px 2px 0;}',
    '.bm-done h2{margin:0 0 10px;font-size:19px;color:#16213a;}',
    '.bm-done ul{margin:0 0 14px;padding-left:18px;font-size:13px;line-height:1.7;color:#334155;}',
    '.bm-done .bm-link{font-size:13px;color:#1b64da;font-weight:700;text-decoration:underline;}',
    '@media (min-width:640px){.bm-modal{align-items:center;padding:20px;}.bm-modal-dialog{border-radius:16px;}}',
    '@media (max-width:899px){.bm-side{display:none !important;}}'
  ].join('\n');

  function injectStyle() {
    if (document.getElementById('bm-diag-style')) return;
    var s = document.createElement('style');
    s.id = 'bm-diag-style';
    s.textContent = CSS;
    document.head.appendChild(s);
  }

  /* ==== 카드 ==== */
  function cardHTML() {
    return '' +
      '<p class="bm-eyebrow">무료 진단 · 24시간</p>' +
      '<p class="bm-h">' + HEADLINE + '</p>' +
      '<p class="bm-sub">' + SUB1 + '</p>' +
      '<p class="bm-cta-line">' + CFG.cta + '</p>' +
      '<button type="button" class="bm-btn" data-bm-open>' + BTN + '</button>' +
      '<p class="bm-sub2">' + SUB2 + '</p>';
  }

  function renderCards() {
    var mounts = $$('[data-bm-diag]');
    if (!mounts.length && CFG.mount) {
      var el = $(CFG.mount);
      if (el) mounts = [el];
    }
    mounts.forEach(function (m) {
      if (m.getAttribute('data-bm-ready') === '1') return;
      m.className = (m.className ? m.className + ' ' : '') + 'bm-diag-card';
      m.innerHTML = cardHTML();
      m.setAttribute('data-bm-ready', '1');
    });
  }

  /* ==== 모달 ==== */
  var modal, formEl, doneEl;

  function modalHTML() {
    var opts = [
      '네이버에서 안 보여요',
      '리뷰·예약이 안 돼요',
      '배달 수수료가 너무 떼가요',
      '잘 모르겠어요, 다 봐주세요',
      '기타'
    ];
    return '' +
      '<div class="bm-modal" id="bm-modal" hidden aria-hidden="true">' +
      '  <div class="bm-modal-backdrop" data-bm-close></div>' +
      '  <div class="bm-modal-dialog" role="dialog" aria-modal="true" aria-labelledby="bm-modal-title">' +
      '    <button type="button" class="bm-modal-x" data-bm-close aria-label="닫기">×</button>' +
      '    <div id="bm-form-body">' +
      '      <p class="bm-eyebrow">무료 진단서 · 30초</p>' +
      '      <h2 id="bm-modal-title">' + HEADLINE + '</h2>' +
      '      <p class="bm-sub">' + SUB1 + '</p>' +
      '      <form id="bm-form" novalidate>' +
      '        <div class="bm-field">' +
      '          <label for="bm-q1">가게 이름과 동네를 알려주세요<span class="bm-req">*</span></label>' +
      '          <input class="bm-input" type="text" id="bm-q1" name="q1" placeholder="예) 불당흑염소 / 천안 불당동" autocomplete="off" required>' +
      '        </div>' +
      '        <div class="bm-field">' +
      '          <span class="bm-label">지금 가장 답답한 것 하나만 골라주세요<span class="bm-req">*</span></span>' +
      '          <div class="bm-opts" role="radiogroup" aria-label="가장 답답한 것">' +
      opts.map(function (o, i) {
        return '<label class="bm-opt"><input type="radio" name="q2" value="' + o + '"> <span>' + o + '</span></label>';
      }).join('') +
      '          </div>' +
      '        </div>' +
      '        <div class="bm-field">' +
      '          <span class="bm-label">어디서 보고 오셨어요?<span class="bm-opt-tag">(선택)</span></span>' +
      '          <div class="bm-chips" role="radiogroup" aria-label="유입 경로">' +
      CHANNELS.map(function (c, i) {
        var on = (autoChannel === c) ? ' is-picked' : '';
        return '<label class="bm-chip' + on + '"><input type="radio" name="channel" value="' + c + '"' + (autoChannel === c ? ' checked' : '') + '> <span>' + c + '</span></label>';
      }).join('') +
      '          </div>' +
      '        </div>' +
      '        <div class="bm-field">' +
      '          <label for="bm-q3">진단서 받으실 연락처<span class="bm-req">*</span></label>' +
      '          <input class="bm-input" type="tel" id="bm-q3" name="q3" placeholder="010-0000-0000 또는 카톡 ID" inputmode="tel" autocomplete="off" required>' +
      '          <p class="bm-hint">문자·카톡으로만 보내드립니다. 전화 영업은 하지 않습니다.</p>' +
      '        </div>' +
      '        <div class="bm-consent-box">' +
      '          <label class="bm-check"><input type="checkbox" name="consent" value="동의함" required>' +
      '            <span><strong>[필수] 진단서 발송을 위한 개인정보 수집·이용 동의</strong><br>' +
      '            ① 수집 항목: 가게명·지역, 연락처(휴대폰 또는 카카오톡 ID), 선택 응답<br>' +
      '            ② 이용 목적: 무료 진단서 작성·발송, 1회 안내 연락<br>' +
      '            ③ 보유 기간: 발송 후 6개월(요청 시 즉시 파기)<br>' +
      '            ④ 동의를 거부할 수 있으며, 거부 시 진단서 발송이 제한됩니다.</span></label>' +
      '        </div>' +
      '        <label class="bm-check" style="margin-bottom:12px;"><input type="checkbox" name="partner" value="동의함">' +
      '          <span><strong>[선택] 제휴 연결 동의</strong> — 인터넷·CCTV·POS 견적이 필요하다고 하실 경우, 연락처를 제휴 대리점에 전달하는 데 동의합니다. (미동의 시에도 진단서는 동일하게 발송됩니다)</span></label>' +
      '        <button type="submit" class="bm-btn">' + BTN + '</button>' +
      '        <p class="bm-err" id="bm-err" role="alert"></p>' +
      '        <p class="bm-fine">제출 시 위 개인정보 수집·이용에 동의한 것으로 봅니다. 진단은 무료이며 결제는 없습니다.</p>' +
      '      </form>' +
      '    </div>' +
      '    <div id="bm-done" class="bm-done" hidden>' +
      '      <p class="bm-eyebrow">접수 완료</p>' +
      '      <h2>신청이 접수되었습니다</h2>' +
      '      <ul>' +
      '        <li>24시간 안에 <strong>문자·카톡으로 A4 진단서(PDF)</strong>를 보내드립니다.</li>' +
      '        <li>전화 영업은 하지 않습니다. 보시고 필요하실 때만 답장 주세요.</li>' +
      '        <li>급하시면 <strong>monolith.ops.kr@gmail.com</strong> 으로 가게 이름만 보내주세요.</li>' +
      '      </ul>' +
      '      <p style="margin:0 0 10px;"><a class="bm-link" href="https://bossmargin.kr/diagnosis/">진단서가 어떻게 생겼는지 보기 →</a></p>' +
      '      <button type="button" class="bm-btn" data-bm-close>닫기</button>' +
      '    </div>' +
      '  </div>' +
      '</div>';
  }

  var lastFocus = null;
  function openModal(reason) {
    if (!modal) return;
    lastFocus = document.activeElement;
    modal.hidden = false;
    modal.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    var first = $('#bm-q1');
    if (first) setTimeout(function () { try { first.focus({ preventScroll: true }); } catch (e) {} }, 60);
    track('diag_open', { via: reason || 'unknown' });
  }
  function closeModal() {
    if (!modal) return;
    modal.hidden = true;
    modal.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    if (lastFocus && lastFocus.focus) { try { lastFocus.focus({ preventScroll: true }); } catch (e) {} }
  }

  function setErr(msg) {
    var e = $('#bm-err');
    if (!e) return;
    e.textContent = msg || '';
    e.classList.toggle('is-on', !!msg);
  }

  function submitForm(ev) {
    ev.preventDefault();
    if (!formEl) return;
    setErr('');

    var q1 = (formEl.querySelector('[name=q1]').value || '').trim();
    var q2El = formEl.querySelector('[name=q2]:checked');
    var q3 = (formEl.querySelector('[name=q3]').value || '').trim();
    var consent = formEl.querySelector('[name=consent]').checked;
    var partner = formEl.querySelector('[name=partner]').checked;

    if (!q1) { setErr('가게 이름과 동네를 적어주세요.'); formEl.querySelector('[name=q1]').focus(); return; }
    if (!q2El) { setErr('가장 답답한 것 하나를 골라주세요.'); return; }
    if (!q3) { setErr('진단서 받으실 연락처를 적어주세요.'); formEl.querySelector('[name=q3]').focus(); return; }
    if (!consent) { setErr('진단서를 보내드리려면 개인정보 수집·이용 동의가 필요합니다.'); return; }

    var q2val = q2El.value;
    if (q2val === '잘 모르겠어요, 다 봐주세요') q2val = '잘 모르겠어요 다 봐주세요';

    var entries = FORM.entries || {};
    var body = new URLSearchParams();
    if (entries.q1) body.append('entry.' + entries.q1, q1);
    if (entries.q2) body.append('entry.' + entries.q2, q2val);
    if (entries.q3) body.append('entry.' + entries.q3, q3);
    if (entries.consent) body.append('entry.' + entries.consent, '동의함');
    if (partner && entries.partner) body.append('entry.' + entries.partner, '동의함');
    var chEl = formEl.querySelector('[name=channel]:checked');
    var channel = chEl ? chEl.value : '계산기 사이트에서';
    if (entries.channel) body.append('entry.' + entries.channel, channel);
    if (entries.page) body.append('entry.' + entries.page, SITE_LABEL[CFG.site] || CFG.site);
    body.append('fvv', '1');
    body.append('pageHistory', '0');
    if (FORM.fbzx) body.append('fbzx', FORM.fbzx);

    var btn = formEl.querySelector('button[type=submit]');
    if (btn) { btn.disabled = true; btn.textContent = '보내는 중…'; }

    var done = function (ok) {
      if (btn) { btn.disabled = false; btn.textContent = BTN; }
      if (!ok) {
        setErr('전송에 실패했습니다. 잠시 후 다시 시도하시거나 monolith.ops.kr@gmail.com 으로 가게 이름만 보내주세요.');
        return;
      }
      track('diag_submit', { concern: q2El.value });
      lsSet(STORE_DONE, String(now()));
      var body1 = $('#bm-form-body'), done1 = $('#bm-done');
      if (body1) body1.hidden = true;
      if (done1) done1.hidden = false;
      if (modal) modal.querySelector('.bm-modal-dialog').scrollTop = 0;
    };

    if (!FORM.action) {
      setErr('지금 접수 연결을 준비 중입니다. monolith.ops.kr@gmail.com 으로 가게 이름과 연락처만 보내주세요.');
      if (btn) { btn.disabled = false; btn.textContent = BTN; }
      return;
    }

    try {
      var req = fetch(FORM.action, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
        body: body.toString()
      });
      if (req && typeof req.then === 'function') {
        req.then(function () { setTimeout(function () { done(true); }, 350); })
           .catch(function () { done(false); });
      } else {
        setTimeout(function () { done(true); }, 500);
      }
      // no-cors 응답은 내용을 볼 수 없으므로, 네트워크 오류가 아니면 접수로 안내한다.
      setTimeout(function () { if (!$('#bm-done') || $('#bm-done').hidden) done(true); }, 4000);
    } catch (e) {
      done(false);
    }
  }

  /* ==== 모바일 하단 바 ==== */
  var bar, barShown = false;
  function barAllowed() {
    var t = parseInt(lsGet(STORE_BAR) || '0', 10) || 0;
    return now() > t;
  }
  function showBar(reason) {
    if (barShown || !bar || !barAllowed()) return;
    if (window.innerWidth >= 900) return;
    barShown = true;
    var summ = document.querySelector('.mobile-summary-bar');
    var off = 0;
    if (summ) {
      var st = null;
      try { st = window.getComputedStyle(summ); } catch (e) {}
      if (st && st.display !== 'none' && (st.position === 'fixed' || st.position === 'sticky')) {
        off = summ.offsetHeight || 0;
      }
    }
    bar.style.bottom = off + 'px';
    bar.hidden = false;
    requestAnimationFrame(function () { bar.classList.add('is-open'); });
    track('diag_bar_view', { trigger: reason });
  }
  function hideBar(remember) {
    if (!bar) return;
    bar.classList.remove('is-open');
    setTimeout(function () { bar.hidden = true; }, 260);
    if (remember) lsSet(STORE_BAR, String(now() + SEVEN_DAYS));
  }
  function buildBar() {
    var el = document.createElement('div');
    el.className = 'bm-bar';
    el.id = 'bm-bar';
    el.hidden = true;
    el.innerHTML = '<div class="bm-bar-txt"><strong>' + (headlineVariant === 'b' ? '고칠 점 2가지, 24시간 내' : "새는 돈 3가지, 24시간 내") + '</strong><span>A4 한 장으로 정리해 드립니다 (무료)</span></div>' +
      '<button type="button" class="bm-btn bm-btn-sm" data-bm-open>30초 진단</button>' +
      '<button type="button" class="bm-bar-x" aria-label="닫기">×</button>';
    document.body.appendChild(el);
    el.querySelector('.bm-bar-x').addEventListener('click', function () { hideBar(true); });
    return el;
  }

  /* ==== 데스크톱 우측 sticky ==== */
  var side, sideShown = false;
  function buildSide() {
    var el = document.createElement('div');
    el.className = 'bm-side';
    el.id = 'bm-side';
    el.setAttribute('role', 'complementary');
    el.innerHTML = '<button type="button" class="bm-side-x" aria-label="닫기">×</button>' +
      '<p class="bm-h">' + HEADLINE + '</p>' +
      '<p class="bm-sub">' + CFG.cta + '</p>' +
      '<button type="button" class="bm-btn" data-bm-open>무료 진단서 받기 (30초) →</button>';
    document.body.appendChild(el);
    el.querySelector('.bm-side-x').addEventListener('click', function () {
      el.classList.remove('is-open');
      lsSet(STORE_SIDE, String(now() + SEVEN_DAYS));
    });
    return el;
  }

  /* ==== 결과 렌더 감지 ==== */
  function watchResult() {
    var sel = CFG.resultSelector;
    if (!sel) return;
    var el = $(sel);
    if (!el) return;
    var fired = false;
    var check = function () {
      var txt = (el.textContent || '').trim();
      var num = txt.replace(/[^0-9.]/g, '');
      var zero = (txt === '' || txt === '—' || txt === '-' || parseFloat(num) === 0 || isNaN(parseFloat(num)));
      if (!fired && !zero) {
        fired = true;
        track('view_calc_result');
        setTimeout(function () { showBar('result_3s'); }, 3000);
      }
    };
    check();
    try {
      var mo = new MutationObserver(check);
      mo.observe(el, { childList: true, characterData: true, subtree: true });
    } catch (e) {}
    setTimeout(check, 1200);
    setTimeout(check, 3000);
  }

  function bindScroll() {
    var firedHalf = false;
    var onScroll = function () {
      var h = document.documentElement;
      var max = Math.max(h.scrollHeight - window.innerHeight, 1);
      var progress = window.pageYOffset / max;
      if (!firedHalf && progress >= 0.5) {
        firedHalf = true;
        if (window.innerWidth < 900) showBar('scroll_50pct');
        if (window.innerWidth >= 1360 && side && !sideShown && now() > (parseInt(lsGet(STORE_SIDE) || '0', 10) || 0)) {
          sideShown = true;
          side.classList.add('is-open');
          track('diag_side_view');
        }
      }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', function () {
      if (window.innerWidth >= 1360 && side && sideShown) side.classList.add('is-open');
      if (window.innerWidth < 900 && side) side.classList.remove('is-open');
    });
    onScroll();
  }

  function bindDelegates() {
    document.addEventListener('click', function (ev) {
      var t = ev.target;
      var openBtn = t.closest ? t.closest('[data-bm-open]') : null;
      if (openBtn) { ev.preventDefault(); openModal(openBtn.getAttribute('data-bm-src') || 'cta'); return; }
      var closeBtn = t.closest ? t.closest('[data-bm-close]') : null;
      if (closeBtn) { ev.preventDefault(); closeModal(); return; }
      var kakao = t.closest ? t.closest('[data-bm-kakao]') : null;
      if (kakao) { track('kakao_click', { via: 'cta' }); }
    });
    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape' && modal && !modal.hidden) closeModal();
    });
    document.addEventListener('change', function (ev) {
      var t = ev.target;
      if (t && t.name === 'channel') {
        $$('.bm-chip').forEach(function (c) {
          var inp = c.querySelector('input');
          c.classList.toggle('is-picked', !!(inp && inp.checked));
        });
      }
      if (t && t.name === 'q2') {
        $$('.bm-opt').forEach(function (o) {
          var inp = o.querySelector('input');
          o.classList.toggle('is-checked', !!(inp && inp.checked));
        });
      }
    });
  }

  function init() {
    injectStyle();
    if (params.step2 === '1') track('diag_step2');
    renderCards();

    var holder = document.createElement('div');
    holder.innerHTML = modalHTML();
    document.body.appendChild(holder.firstChild);
    modal = $('#bm-modal');
    formEl = $('#bm-form');
    if (formEl) formEl.addEventListener('submit', submitForm);

    bar = buildBar();
    side = buildSide();
    bindDelegates();
    watchResult();
    bindScroll();

    // 결과 60% 노출 감시 (모바일)
    var target = CFG.resultSelector ? $(CFG.resultSelector) : null;
    if (target && 'IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (en.isIntersecting && en.intersectionRatio >= 0.6) {
            setTimeout(function () { showBar('result_60pct'); }, 400);
            io.disconnect();
          }
        });
      }, { threshold: [0.6] });
      try { io.observe(target); } catch (e) {}
    }

    // 블로그·스레드 유입: ?d=1 이면 1회 자동 오픈
    if (autoOpen && !ssGet('bm_auto_opened') && !lsGet(STORE_DONE)) {
      ssSet('bm_auto_opened', '1');
      setTimeout(function () { openModal('auto_param'); }, 900);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
