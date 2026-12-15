/* Drawing only. Takes results that are already calculated. */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const n0 = v => v == null ? 'n/a' : Math.round(v).toLocaleString('en-US');
  const usd = v => v == null ? 'n/a' : '$' + n0(v);
  const usdK = v => !v ? '$0' : v % 1000 ? usd(v) : '$' + n0(v / 1000) + 'K';
  const pct = v => v == null || !isFinite(v) ? 'n/a' : (v * 100).toFixed(v > 0 && v < .1 ? 1 : 0) + '%';
  const range = r => !r ? 'n/a' : r.conservative === r.upper ? n0(r.upper) : n0(r.conservative) + '–' + n0(r.upper);
  const CLS = { eligible: 'ok', uncertain: 'mid', ineligible: 'no' };
  const WORD = { eligible: 'Eligible', uncertain: 'Uncertain', ineligible: 'Not yet eligible' };
  const missing = name => `<div><h3>${name}</h3><p class="fine">Not available: an income count is missing.</p></div>`;

  const tip = $('tip');
  function bindTip(el) {
    el.addEventListener('pointermove', e => {
      const t = e.target.closest('[data-tip]');
      if (!t) { tip.style.display = 'none'; return; }
      tip.innerHTML = esc(t.dataset.tip).replace(/&#10;|\n/g, '<br>'); tip.style.display = 'block';
      tip.style.left = Math.max(6, Math.min(e.clientX + 14, innerWidth - tip.offsetWidth - 8)) + 'px';
      tip.style.top = Math.min(e.clientY + 14, innerHeight - tip.offsetHeight - 8) + 'px';
    });
    el.addEventListener('pointerleave', () => { tip.style.display = 'none'; });
  }

  function eligibility(el, rows) {
    el.innerHTML = rows.map(([name, r]) => !r ? missing(name) : `<div class="ebar"><p>${name}<span>${n0(r.total)} households</span></p>
      <div class="track" aria-hidden="true">${Object.keys(CLS).filter(k => r[k]).map(k => `<div class="${CLS[k]}" style="flex:${r[k]} 1 0" data-tip="${WORD[k]}\n${n0(r[k])} households, ${pct(r[k] / r.total)}"></div>`).join('')}</div>
      <div class="parts">${Object.keys(CLS).map(k => `<div><b>${n0(r[k])}</b> · ${pct(r[k] / r.total)}<br>${WORD[k]}</div>`).join('')}</div></div>`).join('');
  }

  function incomes(el, groups) {
    /* one shared scale, so renter and owner columns can be compared */
    const mx = Math.max(...groups.flatMap(([, r]) => r ? r.byBin.map(b => b.n / r.total) : [0]));
    el.innerHTML = groups.map(([name, r]) => !r ? missing(name) : `<div><h3>${name}, ${n0(r.total)}</h3><div class="cols">${r.byBin.map(b => `<div data-tip="${b.bin.label}\n${n0(b.n)} households, ${pct(b.n / r.total)}\n${WORD[b.status]}"><b>${n0(b.n)}</b><span>${pct(b.n / r.total)}</span><i class="${CLS[b.status]}" style="height:${(b.n / r.total / mx * 158).toFixed(1)}px"></i></div>`).join('')}</div>
      <div class="xl">${r.byBin.map(b => `<div>${b.bin.short}<em>${WORD[b.status]}</em></div>`).join('')}</div></div>`).join('');
  }

  /* one column per gap amount: solid = conservative count, hatched = uncertain, top = upper estimate */
  function scenarios(el, groups, selected) {
    const mx = Math.max(1, ...groups.flatMap(([, list]) => list.map(q => q.r ? q.r.upper : 0)));
    el.className = groups.length > 1 ? 'two' : '';
    el.innerHTML = groups.map(([name, list]) => list.some(q => !q.r) ? missing(name) : `<div><h3>${name}</h3><div class="cols sc" style="--n:${list.length}">${list.map(q => `<div data-tip="${usd(q.amount)} gap amount\nEligible (conservative): ${n0(q.r.conservative)}\nUpper estimate: ${n0(q.r.upper)}\nRequired annual income: ${usd(q.required)}"><b>${n0(q.r.conservative)}</b><span>${q.r.uncertain ? 'to ' + n0(q.r.upper) : '&nbsp;'}</span><i class="mid" style="height:${(q.r.uncertain / mx * 190).toFixed(1)}px"></i><i class="ok" style="height:${(q.r.conservative / mx * 190).toFixed(1)}px"></i></div>`).join('')}</div>
      <div class="xl sc" style="--n:${list.length}">${list.map(q => `<div class="${q.key === selected ? 'sel' : ''}">${q.key === 'c' ? 'Custom ' : ''}${usdK(q.amount)}<em class="${q.added > 0 ? 'g' : ''}">${q.amount === 0 ? 'Baseline' : '+' + n0(q.added)}</em></div>`).join('')}</div></div>`).join('');
  }

  SFF.viz = { $, esc, n0, usd, usdK, pct, range, bindTip, eligibility, incomes, scenarios };
})();
