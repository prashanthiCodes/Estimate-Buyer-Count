/* Drawing only. Takes results that are already calculated. */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const n0 = v => v == null ? 'n/a' : Math.round(v).toLocaleString('en-US');
  const usd = v => v == null ? 'n/a' : '$' + n0(v);
  const usdK = v => v == null ? 'n/a' : !v ? '$0' : '$' + (v / 1000).toFixed(v % 1000 && v < 1e5 ? 1 : 0).replace(/\.0$/, '') + 'K';
  const pct = v => v == null || !isFinite(v) ? 'n/a' : (v * 100).toFixed(v > 0 && v < .1 ? 1 : 0) + '%';
  const range = r => !r ? 'n/a' : r.conservative === r.upper ? n0(r.upper) : n0(r.conservative) + '–' + n0(r.upper);
  const CLS = { eligible: 'ok', uncertain: 'mid', ineligible: 'no' };
  const RAMP = ['#DDE4FB', '#B9C7F8', '#8CA3F3', '#4F72E8', '#1F3FA8'];

  const tip = $('tip');
  function bindTip(el) {
    el.addEventListener('pointermove', e => {
      const t = e.target.closest('[data-tip]');
      if (!t) { tip.style.display = 'none'; return; }
      showTip(e, esc(t.dataset.tip).replace(/&#10;|\n/g, '<br>'));
    });
    el.addEventListener('pointerleave', () => { tip.style.display = 'none'; });
  }
  function showTip(e, html) {
    tip.innerHTML = html; tip.style.display = 'block';
    tip.style.left = Math.max(6, Math.min(e.clientX + 14, innerWidth - tip.offsetWidth - 8)) + 'px';
    tip.style.top = Math.min(e.clientY + 14, innerHeight - tip.offsetHeight - 8) + 'px';
  }

  function eligibility(el, rows) {
    el.innerHTML = rows.map(([name, r]) => !r ? `<div class="ebar"><p>${name}</p><p class="fine">Not available: an income count is missing.</p></div>` : `<div class="ebar"><p>${name}<span>${n0(r.total)} households</span></p>
      <div class="track" aria-hidden="true">${['eligible', 'uncertain', 'ineligible'].filter(k => r[k]).map(k => `<div class="${CLS[k]}" style="flex:${r[k]} 1 0" data-tip="${name}: ${n0(r[k])} ${k === 'ineligible' ? 'priced out' : k}, ${pct(r[k] / r.total)}"></div>`).join('')}</div>
      <div class="parts"><div><b>${n0(r.eligible)}</b> · ${pct(r.eligible / r.total)} eligible</div><div><b>${n0(r.uncertain)}</b> · ${pct(r.uncertain / r.total)} uncertain</div><div><b>${n0(r.ineligible)}</b> · ${pct(r.ineligible / r.total)} priced out</div></div></div>`).join('');
  }

  function incomes(el, groups) {
    const word = { eligible: 'Eligible', uncertain: 'Uncertain', ineligible: 'Priced out' };
    /* one shared scale, so renter and owner columns can be compared */
    const mx = Math.max(...groups.flatMap(([, r]) => r ? r.byBin.map(b => b.n / r.total) : [0]));
    el.innerHTML = groups.map(([name, r]) => {
      if (!r) return `<div><h3 style="margin-top:0">${name}</h3><p class="fine">Not available.</p></div>`;
      return `<div><h3 style="margin-top:0">${name}, ${n0(r.total)}</h3><div class="cols">${r.byBin.map(b => `<div data-tip="${b.bin.label}\n${n0(b.n)} households, ${pct(b.n / r.total)}\n${word[b.status]}"><b>${n0(b.n)}</b><span>${pct(b.n / r.total)}</span><i class="${CLS[b.status]}" style="height:${(b.n / r.total / mx * 158).toFixed(1)}px"></i></div>`).join('')}</div>
      <div class="xl">${r.byBin.map(b => `<div>${b.bin.short}<em>${word[b.status]}</em></div>`).join('')}</div></div>`;
    }).join('');
  }

  /* eligible households for every gap amount: it moves in steps because ACS incomes come in groups */
  function gapCurve(svgEl, pts, selected, opts) {
    const W = svgEl.clientWidth; if (!W || !pts.length) return;
    const H = 270, m = { t: 16, r: 14, b: 42, l: 52 };
    const svg = d3.select(svgEl).attr('viewBox', `0 0 ${W} ${H}`); svg.selectAll('*').remove();
    const x = d3.scaleLinear([0, pts[pts.length - 1].amount], [m.l, W - m.r]);
    const y = d3.scaleLinear([0, d3.max(pts, d => d.r.upper) * 1.12 || 1], [H - m.b, m.t]).nice(4);
    const defs = svg.append('defs').append('pattern').attr('id', 'hatch').attr('width', 7).attr('height', 7).attr('patternUnits', 'userSpaceOnUse').attr('patternTransform', 'rotate(45)');
    defs.append('rect').attr('width', 7).attr('height', 7).attr('fill', '#F6DE9E'); defs.append('rect').attr('width', 2).attr('height', 7).attr('fill', '#fff8');
    const g = svg.append('g');
    y.ticks(4).forEach(v => { g.append('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', y(v)).attr('y2', y(v)).attr('stroke', '#E4E8F0');
      g.append('text').attr('x', m.l - 8).attr('y', y(v) + 4).attr('text-anchor', 'end').text(n0(v)); });
    x.ticks(W < 520 ? 4 : 7).forEach(v => g.append('text').attr('x', x(v)).attr('y', H - m.b + 19).attr('text-anchor', 'middle').text(usdK(v)));
    g.append('text').attr('x', (m.l + W - m.r) / 2).attr('y', H - 5).attr('text-anchor', 'middle').text('Gap amount');
    const area = (a, b) => d3.area().x(d => x(d.amount)).y0(a).y1(b).curve(d3.curveStepAfter);
    g.append('path').attr('d', area(d => y(d.r.conservative), d => y(d.r.upper))(pts)).attr('fill', 'url(#hatch)');
    g.append('path').attr('d', area(y(0), d => y(d.r.conservative))(pts)).attr('fill', '#1E8E5A').attr('opacity', .85);
    const line = k => d3.line().x(d => x(d.amount)).y(d => y(d.r[k])).curve(d3.curveStepAfter)(pts);
    g.append('path').attr('d', line('upper')).attr('fill', 'none').attr('stroke', '#A87400').attr('stroke-width', 2);
    if (selected <= pts[pts.length - 1].amount) {
      g.append('line').attr('x1', x(selected)).attr('x2', x(selected)).attr('y1', m.t).attr('y2', H - m.b).attr('stroke', '#191C20').attr('stroke-width', 2);
      const right = x(selected) > W - 130;
      g.append('text').attr('x', x(selected) + (right ? -7 : 7)).attr('y', m.t + 4).attr('text-anchor', right ? 'end' : 'start').style('font-weight', 700).style('fill', '#191C20').text(usd(selected) + ' selected');
    }
    const hl = g.append('line').attr('y1', m.t).attr('y2', H - m.b).attr('stroke', '#5B6472').attr('stroke-dasharray', '3 3').style('display', 'none');
    svg.append('rect').attr('x', m.l).attr('y', m.t).attr('width', W - m.l - m.r).attr('height', H - m.t - m.b).attr('fill', 'transparent').style('cursor', 'pointer')
      .on('pointermove', e => { const a = x.invert(d3.pointer(e)[0]), p = pts[Math.min(pts.length - 1, Math.max(0, d3.bisector(d => d.amount).right(pts, a) - 1))];
        hl.style('display', null).attr('x1', x(p.amount)).attr('x2', x(p.amount));
        showTip(e, `<b>${usd(p.amount)}</b><br>Income needed ${usd(p.required)}<br>Clearly eligible ${n0(p.r.conservative)}<br>Upper bound ${n0(p.r.upper)}`); })
      .on('pointerleave', () => { hl.style('display', 'none'); tip.style.display = 'none'; })
      .on('click', e => opts.pick(Math.round(x.invert(d3.pointer(e)[0]) / 1000) * 1000));
  }

  function map(svgEl, legendEl, values, o) {
    const W = svgEl.clientWidth; if (!W) return;
    const H = Math.min(430, Math.max(280, W * .72));
    const svg = d3.select(svgEl).attr('viewBox', `0 0 ${W} ${H}`).attr('height', H); svg.selectAll('*').remove();
    const proj = d3.geoMercator().fitExtent([[6, 6], [W - 6, H - 6]], { type: 'MultiPoint', coordinates: SFF.BOUNDARIES.features.flatMap(f => f.geometry.coordinates.flat(f.geometry.type === 'Polygon' ? 1 : 2)) });
    /* planar drawing avoids ring-winding differences between GeoJSON sources and d3's spherical clipping */
    const ring = r => 'M' + r.map(p => proj(p).map(v => v.toFixed(1)).join(',')).join('L') + 'Z';
    const polys = f => f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
    const v = Object.values(values).filter(z => z != null), lo = d3.min(v), hi = d3.max(v);
    const color = d3.scaleQuantize([lo, hi === lo ? lo + 1 : hi], RAMP);
    const fill = id => !v.length ? '#DDE4FB' : values[id] == null ? '#E6E7EB' : color(values[id]);
    SFF.BOUNDARIES.features.forEach(f => {
      const id = f.properties.GEOID, name = 'Tract ' + f.properties.TRACT_NUMBER;
      const p = svg.append('path').attr('d', polys(f).map(r => r.map(ring).join('')).join('')).attr('fill', fill(id)).attr('class', o.selected === id ? 'on' : null)
        .attr('data-tip', o.tip(id, name));
      if (o.pick) p.attr('tabindex', 0).attr('role', 'button').attr('aria-label', name).on('click', () => o.pick(id)).on('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); o.pick(id); } });
      else p.style('cursor', 'default');
    });
    svg.selectAll('path.on').raise();
    SFF.BOUNDARIES.features.forEach(f => {
      const r = polys(f)[0][0].map(p => proj(p)), c = d3.polygonCentroid(r);
      const dark = v.length && values[f.properties.GEOID] != null && RAMP.indexOf(color(values[f.properties.GEOID])) > 2;
      svg.append('text').attr('x', c[0]).attr('y', c[1] + 4).text(f.properties.TRACT_NUMBER).style('fill', dark ? '#fff' : '#191C20');
    });
    legendEl.innerHTML = !v.length ? '' : `<div class="ramp">${RAMP.map(c => `<div><i style="background:${c}"></i>${o.fmt(color.invertExtent(c)[0])}${c === RAMP[4] ? '+' : ''}</div>`).join('')}</div>${v.length < 14 ? '<p class="fine">Gray: no recorded sales of this type, so no price.</p>' : ''}`;
  }

  SFF.viz = { $, esc, n0, usd, usdK, pct, range, RAMP, bindTip, eligibility, incomes, gapCurve, map };
})();
