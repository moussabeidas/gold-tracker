// ---- where visitors came from ----
// Tags every App Store button with a campaign (ct) so App Store Connect >
// Analytics > Campaigns shows downloads and sales per source. Links to this
// site can say where they were posted with ?ref=, e.g. goldpricer.app/?ref=ig
// shows up as "web_ig". Without ?ref= the referring site is used if known.
{
  const q = new URLSearchParams(location.search);
  const clean = s => (s || '').toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 20);
  let src = clean(q.get('ref') || q.get('utm_source'));
  if (!src) {
    const r = document.referrer;
    src = /instagram/i.test(r) ? 'ig' : /tiktok/i.test(r) ? 'tiktok' : /chatgpt|openai/i.test(r) ? 'chatgpt'
      : /perplexity/i.test(r) ? 'perplexity' : /google\./i.test(r) ? 'google' : /bing\./i.test(r) ? 'bing'
      : /facebook/i.test(r) ? 'fb' : /(x|twitter)\.com|t\.co\//i.test(r) ? 'x' : r ? 'other' : 'direct';
  }
  for (const a of document.querySelectorAll('a[href*="apps.apple.com/app/"]')) {
    const u = new URL(a.href);
    u.searchParams.set('pt', '117913399'); u.searchParams.set('ct', 'web_' + src); u.searchParams.set('mt', '8');
    a.href = u.toString();
  }
}

{
  const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  const usd = (n, d = 2) => '$' + n.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
  const OZT = 31.1034768, KARATS = [[24, 999.9], [22, 916.7], [21, 875], [18, 750], [14, 583.3], [10, 416.7]];
  const EXAMPLE = 3770;                       // used until a live price arrives
  let live = null;                            // US dollars per troy ounce, or null
  const { Coin, sky, CALM } = window.GoldPricer;

  // ---- rolling figures ----
  const roll = (el, text) => {
    const shape = text.replace(/\d/g, '0');
    if (el.dataset.shape !== shape) {
      el.dataset.shape = shape; el.replaceChildren();
      for (const ch of text) {
        const s = document.createElement('span'); s.ariaHidden = 'true';
        if (/\d/.test(ch)) { s.className = 'd'; s.innerHTML = '<i>' + '0123456789'.replace(/./g, '<s>$&</s>') + '</i>'; } else s.textContent = ch;
        el.append(s);
      }
      el.setAttribute('role', 'text');
    }
    el.setAttribute('aria-label', text);
    const set = () => [...text].forEach((ch, i) => { const c = el.children[i]?.firstElementChild; if (c) c.style.transform = `translateY(${-ch * 10}%)`; });
    el.offsetHeight; set();
  };

  // ---- the phone ----
  const HOLD = [['Gold Eagle', 1, '1 oz, Mar 2024', 2160, 1], ['PAMP bar', 3.2151, '100 g, Nov 2024', 2650], ['Krugerrand', 1, '1 oz, Jun 2025', 3350, 1], ['Maple Leafs', 2, '2 oz, Sep 2025', 3650, 1]];
  const icon = d => `<svg viewBox="0 0 24 24">${d}</svg>`;
  const LINE = 'M0 128 18 131 34 122 52 125 70 112 88 116 104 108 122 112 140 84 156 70 172 56 188 60 206 54 222 58 238 44 256 48 272 38 288 46 304 58 320 50 336 34 352 22 368 28 384 12 400 6';
  $('#phone').innerHTML = `<div class="glass"><div class="bar"><span>9:41</span><span></span></div><i class="isle"></i>
    <div class="v on"><div class="lbl">GOLD, XAU/USD<em data-live hidden><i class="dot"></i>LIVE</em></div><div class="px"><span class="roll" data-roll="oz"></span></div><div class="dim">per troy ounce, 24K</div>
      <div class="rg">${['1D', '1W', '1M', '3M', '6M', '1Y', '5Y'].map(r => `<span>${r}</span>`).join('')}</div>
      <div class="cw"><svg class="ch" viewBox="0 0 400 150" preserveAspectRatio="none"><defs><linearGradient id="fade" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#ffd54a" stop-opacity=".34"/><stop offset="1" stop-color="#ffd54a" stop-opacity="0"/></linearGradient></defs><path class="ar" d="${LINE}V150H0Z" fill="url(#fade)"/><path class="ln" d="${LINE}"/></svg><i class="pen"></i></div>
      <div class="st">${[24, 22, 18].map(k => `<div><small>${k}K gram</small><span data-gram="${k}"></span></div>`).join('')}</div></div>
    <div class="v"><div class="t">Portfolio</div><div class="hd"><small>Total value</small><b data-total></b><span class="gain" data-gain></span></div>
      ${HOLD.map((h, i) => `<div class="rw" style="--i:${i}"><span class="ig${h[4] ? ' c' : ''}"></span><span>${h[0]}<small>${h[2]}</small></span><span><span data-hold="${i}"></span><small class="gain" data-up="${i}"></small></span></div>`).join('')}</div>
    <div class="v"><div class="t">Watchlist</div>${KARATS.map(([k, f], i) => `<div class="rw" style="--i:${i}"><span class="ig r">${k}K</span><span>${k}K gold<small>${f} fine</small></span><span><span data-gram="${k}"></span><small>per gram</small></span></div>`).join('')}</div>
    <div class="v lock"><img class="orb" src="assets/coin.jpg" alt=""><div class="dy">${new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}</div><div class="ck">9:41</div><div class="ntl">
      <div class="nt" style="--i:0"><img src="assets/touch-icon.png" alt=""><span><b>Morning gold brief</b><small>How gold moved overnight, and where yours stands.</small></span></div>
      <div class="nt" style="--i:1"><img src="assets/touch-icon.png" alt=""><span><b>Gold is rallying</b><small>It’s climbing fast. Tap to see the price.</small></span></div></div></div>
    <div class="tabs">${[['Gold', '<path d="M3 17l6-6 4 4 8-9M15 6h6v6"/>'], ['Portfolio', '<rect x="3" y="8" width="18" height="12" rx="2"/><path d="M8 8V5h8v3"/>'], ['Watchlist', '<path d="M12 3l2.8 5.8 6.2.9-4.5 4.4 1 6.2L12 17.3 6.500 20.300l1-6.200L3 9.700l6.200-.9z"/>'], ['Market', '<path d="M4 10h16v10H4zM3 10l2-6h14l2 6"/>'], ['Profile', '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-5 4-6 8-6s7 1 8 6"/>']].map(([n, d]) => `<span>${icon(d)}${n}</span>`).join('')}</div></div>`;

  // ---- everything that shows a price ----
  const paint = () => {
    const oz = live ?? EXAMPLE, gram = f => oz / OZT * f / 1000;
    $$('[data-live]').forEach(e => e.hidden = live === null);
    $$('[data-roll=oz]').forEach(e => roll(e, usd(oz)));
    $$('[data-px=oz]').forEach(e => e.textContent = usd(oz, 0));
    $$('[data-gram]').forEach(e => e.textContent = usd(gram(KARATS.find(k => k[0] == e.dataset.gram)[1])));
    $$('[data-bar]').forEach(e => e.textContent = usd(gram(999.9) * e.dataset.bar, 0));   // the scanned 100 g bar, 999.9 fine
    let total = 0, paid = 0;
    HOLD.forEach(([, w, , p], i) => {
      total += w * oz; paid += w * p; const up = (oz / p - 1) * 100;
      $(`[data-hold="${i}"]`).textContent = usd(w * oz); const u = $(`[data-up="${i}"]`); u.textContent = `${up < 0 ? '−' : '+'}${Math.abs(up).toFixed(1)}%`; u.classList.toggle('down', up < 0);
    });
    $('[data-total]').textContent = usd(total);
    $('[data-gain]').classList.toggle('down', total < paid); $('[data-gain]').textContent = `${total < paid ? '−' : '+'}${usd(Math.abs(total - paid))} (${(total / paid * 100 - 100).toFixed(1)}%)`;
    sum(); chart.draw();
  };
  const quote = async s => {
    const r = await fetch(`https://api.gold-api.com/price/${s}`, { signal: AbortSignal.timeout?.(9000) });
    const p = r.ok ? (await r.json()).price : NaN;
    if (typeof p !== 'number' || !isFinite(p) || p <= 0) throw 0;
    return p;
  };
  const refresh = () => document.hidden || quote('XAU').then(p => { if (p > 500 && p < 20000 && p !== live) { live = p; paint(); } }).catch(() => {});

  // ---- calculator ----
  const TINT = { 24: [1, .80, .31], 22: [1, .79, .36], 21: [1, .78, .39], 18: [.99, .77, .44], 14: [.97, .75, .50], 10: [.94, .70, .54] };
  let stamp = null;
  $('#karats').innerHTML = KARATS.map(([k]) => `<label><input type="radio" name="karat" value="${k}" ${k === 18 ? 'checked' : ''}><span>${k}K</span></label>`).join('');
  const sum = () => {
    const g = clamp(parseFloat($('#grams').value) || 0, 0, 100000), k = +$('input[name=karat]:checked').value, i = KARATS.findIndex(x => x[0] === k), f = KARATS[i][1], pure = g * f / 1000;
    const grams = pure.toLocaleString('en-US', { maximumFractionDigits: 2 });
    $('#karats').style.setProperty('--k', i);
    $('#big').textContent = live ? usd(pure / OZT * live) : `${grams} g pure`;
    $('#detail').textContent = live ? `That is ${grams} g of pure gold at today’s live price. Shops charge more when you buy and pay less when you sell.` : `That is ${(pure / OZT).toFixed(3)} troy ounces of pure gold. The app prices it live.`;
    if (stamp?.ok) { stamp.strike(String(f), `PARTS GOLD PER THOUSAND • ${k} KARAT • `, TINT[k]); stamp.sizeTo = .70 + .30 * Math.cbrt(clamp(g, 0, 200) / 200); }
  };
  $('#calc').addEventListener('submit', e => e.preventDefault());
  $('#grams').addEventListener('input', () => { $('#slide').value = $('#grams').value || 0; sum(); });
  $('#slide').addEventListener('input', () => { $('#grams').value = $('#slide').value; sum(); });
  $('#karats').addEventListener('change', sum);

  // uncover a chart from left to right
  const wipe = (el, p) => el.style.clipPath = p >= 1 ? 'none' : `inset(-12px ${(100 - p * 100).toFixed(2)}% -12px -12px)`;

  // ---- chart you can slide along ----
  const chart = (() => {
    const box = $('#chart .plot'), svg = $('svg', box), tip = $('output', box), N = 72;
    const R = { '1D': [.006, .004, 4], '1W': [.018, .012, 9], '1M': [.05, .022, 17], '6M': [.16, .05, 23], '1Y': [.30, .06, 31], '5Y': [.53, .07, 47] };
    const make = ([drop, noise, seed]) => {
      let s = seed * 7919, r = () => (s = s * 16807 % 2147483647) / 2147483647, walk = 0, out = [];
      for (let i = 0; i < N; i++) { walk = walk * .86 + (r() - .5) * noise; out.push(1 - drop * (1 - (i / (N - 1)) ** 1.25) + walk); }
      const end = out[N - 1]; return out.map((v, i) => v + (1 - end) * (i / (N - 1)));
    };
    const sets = Object.fromEntries(Object.entries(R).map(([k, v]) => [k, make(v)]));
    let now = [...sets['1Y']], at = null, id = 0, W = 0, H = 0, pts = [], shown = 0;      // at: point under the pointer; shown: share of the line drawn so far
    const pen = $('.pen', box), rule = $('.rule', box);
    $('#chart .ranges').innerHTML = Object.keys(R).map(k => `<button type="button" aria-pressed="${k === '1Y'}">${k}</button>`).join('');
    const draw = () => {
      W = box.clientWidth; H = box.clientHeight; if (!W) return;
      const lo = Math.min(...now), hi = Math.max(...now), pad = 26;
      pts = now.map((v, i) => [i / (N - 1) * W, H - 34 - (v - lo) / (hi - lo || 1) * (H - 34 - pad * 2)]);
      const d = 'M' + pts.map(p => p.map(n => n.toFixed(1)).join(' ')).join('L');
      svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
      svg.innerHTML = `<defs><linearGradient id="cg" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#e9c65c" stop-opacity=".32"/><stop offset="1" stop-color="#e9c65c" stop-opacity="0"/></linearGradient></defs><path d="${d}V${H}H0Z" fill="url(#cg)"/><path d="${d}" fill="none" stroke="#e9c65c" stroke-width="3" stroke-linejoin="round"/>`;
      mark();
    };
    // the dot and its price: under the pointer, or riding the tip of the line while it draws
    const mark = () => {
      const end = shown * (N - 1), on = W && (at !== null || shown > .015 && shown < .985);
      box.classList.toggle('live', !!on); if (!on) return;
      const f = Math.min(at ?? end, end), i = Math.min(N - 2, Math.floor(f)), k = f - i, mix = (a, b) => a + (b - a) * k;
      const x = mix(pts[i][0], pts[i + 1][0]), y = mix(pts[i][1], pts[i + 1][1]);
      pen.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; rule.style.transform = `translateX(${x.toFixed(1)}px)`;
      tip.textContent = usd(mix(now[i], now[i + 1]) * (live ?? EXAMPLE), 0);
      tip.style.transform = `translateX(${clamp(x - tip.offsetWidth / 2, 12, W - tip.offsetWidth - 12).toFixed(1)}px)`;
    };
    const show = p => { shown = p; wipe(svg, p); mark(); };
    $('#chart .ranges').addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      $$('#chart .ranges button').forEach(x => x.setAttribute('aria-pressed', x === b));
      const from = [...now], to = sets[b.textContent], t0 = performance.now(); cancelAnimationFrame(id); at = null;
      const step = t => { const k = CALM.matches ? 1 : clamp((t - t0) / 650, 0, 1), e = 1 - (1 - k) ** 4; now = from.map((v, i) => v + (to[i] - v) * e); draw(); if (k < 1) id = requestAnimationFrame(step); };
      id = requestAnimationFrame(step);
    });
    const move = e => { const b = box.getBoundingClientRect(); at = Math.round(clamp((e.clientX - b.left) / b.width, 0, 1) * (N - 1)); mark(); };
    box.addEventListener('pointermove', move); box.addEventListener('pointerdown', move);
    for (const n of ['pointerleave', 'pointercancel']) box.addEventListener(n, () => { at = null; mark(); });
    const ro = new ResizeObserver(draw); ro.observe(box);
    return { draw, show };
  })();

  // ---- currencies ----
  // The dirham and riyal signs are too new for most phones' fonts, so they are drawn.
  const sign = (box, d) => `<svg viewBox="0 0 ${box}" aria-hidden="true"><path d="${d}"/></svg>`;
  const DIRHAM = sign('1000 870', 'm88.3 1c0.4 0.6 2.6 3.3 4.7 5.9 15.3 18.2 26.8 47.8 33 85.1 4.1 24.5 4.3 32.2 4.3 125.6v87h-41.8c-38.2 0-42.6-0.2-50.1-1.7-11.8-2.5-24-9.2-32.2-17.8-6.5-6.9-6.3-7.3-5.9 13.6 0.5 17.3 0.7 19.2 3.2 28.6 4 14.9 9.5 26 17.8 35.9 11.3 13.6 22.8 21.2 39.2 26.3 3.5 1 10.9 1.4 37.1 1.6l32.7 0.5v43.3 43.4l-46.1-0.3-46.3-0.3-8-3.2c-9.5-3.8-13.8-6.6-23.1-14.9l-6.8-6.1 0.4 19.1c0.5 17.7 0.6 19.7 3.1 28.7 8.7 31.8 29.7 54.5 57.4 61.9 6.9 1.9 9.6 2 38.5 2.4l30.9 0.4v89.6c0 54.1-0.3 94-0.8 100.8-0.5 6.2-2.1 17.8-3.5 25.9-6.5 37.3-18.2 65.4-35 83.6l-3.4 3.7h169.1c101.1 0 176.7-0.4 187.8-0.9 19.5-1 63-5.3 72.8-7.4 3.1-0.6 8.9-1.5 12.7-2.1 8.1-1.2 21.5-4 40.8-8.9 27.2-6.8 52-15.3 76.3-26.1 7.6-3.4 29.4-14.5 35.2-18 3.1-1.8 6.8-4 8.2-4.7 3.9-2.1 10.4-6.3 19.9-13.1 4.7-3.4 9.4-6.7 10.4-7.4 4.2-2.8 18.7-14.9 25.3-21 25.1-23.1 46.1-48.8 62.4-76.3 2.3-4 5.3-9 6.6-11.1 3.3-5.6 16.9-33.6 18.2-37.8 0.6-1.9 1.4-3.9 1.8-4.3 2.6-3.4 17.6-50.6 19.4-60.9 0.6-3.3 0.9-3.8 3.4-4.3 1.6-0.3 24.9-0.3 51.8-0.1 53.8 0.4 53.8 0.4 65.7 5.9 6.7 3.1 8.7 4.5 16.1 11.2 9.7 8.7 8.8 10.1 8.2-11.7-0.4-12.8-0.9-20.7-1.8-23.9-3.4-12.3-4.2-14.9-7.2-21.1-9.8-21.4-26.2-36.7-47.2-44l-8.2-3-33.4-0.4-33.3-0.5 0.4-11.7c0.4-15.4 0.4-45.9-0.1-61.6l-0.4-12.6 44.6-0.2c38.2-0.2 45.3 0 49.5 1.1 12.6 3.5 21.1 8.3 31.5 17.8l5.8 5.4v-14.8c0-17.6-0.9-25.4-4.5-37-7.1-23.5-21.1-41-41.1-51.8-13-7-13.8-7.2-58.5-7.5-26.2-0.2-39.9-0.6-40.6-1.2-0.6-0.6-1.1-1.6-1.1-2.4 0-0.8-1.5-7.1-3.5-13.9-23.4-82.7-67.1-148.4-131-197.1-8.7-6.7-30-20.8-38.6-25.6-3.3-1.9-6.9-3.9-7.8-4.5-4.2-2.3-28.3-14.1-34.3-16.6-3.6-1.6-8.3-3.6-10.4-4.4-35.3-15.3-94.5-29.8-139.7-34.3-7.4-0.7-17.2-1.8-21.7-2.2-20.4-2.3-48.7-2.6-209.4-2.6-135.8 0-169.9 0.3-169.4 1zm330.7 43.3c33.8 2 54.6 4.6 78.9 10.5 74.2 17.6 126.4 54.8 164.3 117 3.5 5.8 18.3 36 20.5 42.1 10.5 28.3 15.6 45.1 20.1 67.3 1.1 5.4 2.6 12.6 3.3 16 0.7 3.3 1 6.4 0.7 6.7-0.5 0.4-100.9 0.6-223.3 0.5l-222.5-0.2-0.3-128.5c-0.1-70.6 0-129.3 0.3-130.4l0.4-1.9h71.1c39 0 78 0.4 86.5 0.9zm297.5 350.3c0.7 4.3 0.7 77.3 0 80.9l-0.6 2.7-227.5-0.2-227.4-0.3-0.2-42.4c-0.2-23.3 0-42.7 0.2-43.1 0.3-0.5 97.2-0.8 227.7-0.8h227.2zm-10.2 171.7c0.5 1.5-1.9 13.8-6.8 33.8-5.6 22.5-13.2 45.2-20.9 62-3.8 8.6-13.3 27.2-15.6 30.7-1.1 1.6-4.3 6.7-7.1 11.2-18 28.2-43.7 53.9-73 72.9-10.7 6.8-32.7 18.4-38.6 20.2-1.2 0.3-2.5 0.9-3 1.3-0.7 0.6-9.8 4-20.4 7.8-19.5 6.9-56.6 14.4-86.4 17.5-19.3 1.9-22.4 2-96.7 2h-76.9v-129.7-129.8l220.9-0.4c121.5-0.2 221.6-0.5 222.4-0.7 0.9-0.1 1.8 0.5 2.1 1.2z');
  const RIYAL = sign('1124.14 1256.39', 'M699.62,1113.02h0c-20.06,44.48-33.32,92.75-38.4,143.37l424.51-90.24c20.06-44.47,33.31-92.75,38.4-143.37l-424.51,90.24Z M1085.73,895.8c20.06-44.47,33.32-92.75,38.4-143.37l-330.68,70.33v-135.2l292.27-62.11c20.06-44.47,33.32-92.75,38.4-143.37l-330.68,70.27V66.13c-50.67,28.45-95.67,66.32-132.25,110.99v403.35l-132.25,28.11V0c-50.67,28.44-95.67,66.32-132.25,110.99v525.69l-295.91,62.88c-20.06,44.47-33.33,92.75-38.42,143.37l334.33-71.05v170.26l-358.3,76.14c-20.06,44.47-33.32,92.75-38.4,143.37l375.04-79.7c30.53-6.35,56.77-24.4,73.83-49.24l68.78-101.97v-.02c7.14-10.55,11.3-23.27,11.3-36.97v-149.98l132.25-28.11v270.4l424.53-90.28Z');
  const CASH = [['$', 'US dollar'], [DIRHAM, 'UAE dirham'], ['₺', 'Turkish lira'], ['₹', 'Indian rupee'], ['€', 'Euro'], ['£', 'British pound'], [RIYAL, 'Saudi riyal'], ['د.ك', 'Kuwaiti dinar'], ['₨', 'Pakistani rupee'], ['¥', 'Japanese yen'], ['E£', 'Egyptian pound'], ['CHF', 'Swiss franc'], ['S$', 'Singapore dollar'], ['RM', 'Malaysian ringgit'], ['₱', 'Philippine peso'], ['R', 'South African rand']];
  $$('.belt div').forEach((d, i) => { const l = CASH.filter((_, j) => j % 2 === i).map(([s, n]) => `<span><b>${s}</b>${n}</span>`).join(''); d.innerHTML = l + l; });

  // ---- coins ----
  const sun = $('#sun'), hero = $('.hero'), nav = $('#nav');
  let heroH = hero.offsetHeight || 1;
  new ResizeObserver(() => heroH = hero.offsetHeight || 1).observe(hero);
  const sinking = () => clamp(scrollY / heroH, 0, 1);                // 0 at the top, 1 once the hero has scrolled away
  // where the browser can, CSS moves the sun, hills and headline on the compositor, in step with the page (site.css)
  const GLIDE = !!window.CSS?.supports?.('(animation-timeline: view())');
  const coin = new Coin($('#coin'), { intro: true });
  coin.follow = () => CALM.matches ? 0 : sinking() * 5;
  const centre = () => { const b = sun.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; };
  const air = sky($('#sky'), centre);
  $('#coin').addEventListener('flicked', () => $('#hint').classList.add('gone'), { once: true });
  const lazy = new IntersectionObserver(([e]) => { if (!e.isIntersecting) return; lazy.disconnect(); stamp = new Coin($('#stamp'), { big: '750', ring: 'PARTS GOLD PER THOUSAND • 18 KARAT • ', stampFirst: true }); sum(); }, { rootMargin: '600px' });
  lazy.observe($('#stamp'));

  const dawn = $('#dawn'); sky(dawn, () => { const b = dawn.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height * .45]; });

  // ---- charts draw themselves as you scroll to them, and again each time you come back ----
  const cw = $('.cw'), ink = $('svg', cw), nib = $('.pen', cw), path = LINE.match(/\d+/g).map(Number);
  let cwW = cw.clientWidth;
  const trace = p => {
    const x = p * 400; let i = 0; while (i < path.length - 4 && path[i + 2] < x) i += 2;
    const y = path[i + 1] + (path[i + 3] - path[i + 1]) * (x - path[i]) / (path[i + 2] - path[i]);
    wipe(ink, p); cw.classList.toggle('live', p > .01 && p < .985);
    nib.style.transform = `translate(${(p * cwW).toFixed(1)}px,${(y / 150 * cw.clientHeight).toFixed(1)}px)`;
  };
  // 0 when a third of it is on screen, 1 once it sits a little above the middle
  const reach = el => h => { const b = el.getBoundingClientRect(), a = h - b.height * .35, z = h * .4 - b.height * .5; return clamp((a - b.top) / (a - z), 0, 1); };
  const lines = [
    { at: h => clamp((h * .35 - story.getBoundingClientRect().top) / (h * .75), 0, 1), show: trace },
    { at: reach($('#chart .plot')), show: chart.show },
    { at: reach($('.wid')), show: p => wipe($('.wid svg'), p) },
  ].map(l => ({ ...l, seen: 0, goal: 0, p: 0 }));
  new ResizeObserver(() => { cwW = cw.clientWidth; trace(lines[0].p); }).observe(cw);      // the phone changes size when Safari's bars slide away
  let pulse = 0, then = 0, rest = 0;
  const run = () => { if (!pulse) { then = performance.now(); pulse = requestAnimationFrame(trail); } };
  const trail = t => {
    const dt = clamp((t - then) / 1000, 0, .05); then = t; pulse = 0;
    for (const l of lines) {
      const gap = l.goal - l.p; if (!gap) continue;
      l.p = CALM.matches || Math.abs(gap) < .002 ? l.goal : l.p + clamp(gap * (1 - Math.exp(-dt * 8)), -dt * 3, dt * .9);
      l.show(l.p); if (l.p !== l.goal) pulse = 1;
    }
    if (pulse) pulse = requestAnimationFrame(trail);
  };
  const reachAll = () => {
    for (const l of lines) l.goal = CALM.matches ? 1 : l.seen && Math.max(l.goal, l.seen);
    run(); clearTimeout(rest);
    rest = setTimeout(() => { for (const l of lines) if (l.seen > .25) l.goal = 1; run(); }, 450);      // stopped to look: finish the line
  };

  // ---- scroll: the coin sets, the hills part, the story turns ----
  const story = $('.story'), steps = $$('.step'), views = $$('.v'), ticks = $$('.ticks button'), hills = $$('.hill'), say = $('.say');
  let step = -1, queued = false, sunk = -1;
  const onScroll = () => {
    queued = false;
    // read all layout first, then write: a read after a write forces the browser to lay out again mid-frame
    const y = scrollY, h = innerHeight, k = sinking(), b = story.getBoundingClientRect();
    for (const l of lines) l.seen = l.at(h);
    nav.classList.toggle('solid', y > h * .62);
    if (air) air.dusk = CALM.matches ? 0 : clamp(k * 1.5 - .25, 0, 1);
    if (!CALM.matches && !GLIDE && k !== sunk) {
      sunk = k;
      sun.style.transform = `translateY(${k * 46}%)`;
      [.16, .07, 0].forEach((f, i) => hills[i].style.transform = `translateY(${(k * f * h).toFixed(1)}px)`);
      say.style.transform = `translateY(${(k * h * .22).toFixed(1)}px)`; say.style.opacity = clamp(1.2 - k * 2.6, 0, 1);
    }
    const n = clamp(Math.floor(-b.top / Math.max(1, b.height - h) * 4), 0, 3);
    if (n !== step) {
      if (!n && step > 0) lines[0].p = 0;      // back to the first screen: draw it again
      step = n; story.dataset.step = n;
      for (const set of [steps, views]) set.forEach((el, i) => { el.classList.toggle('on', i === n); el.classList.toggle('past', i < n); });
      ticks.forEach((t, i) => i === n ? t.setAttribute('aria-current', 'true') : t.removeAttribute('aria-current'));
    }
    reachAll();
  };
  const ask = () => { if (!queued) { queued = true; requestAnimationFrame(onScroll); } };
  addEventListener('scroll', ask, { passive: true }); addEventListener('resize', ask);
  ticks.forEach((t, i) => t.addEventListener('click', () => scrollTo({ top: story.offsetTop + $('#main').offsetTop + (story.offsetHeight - innerHeight) * (i + .5) / 4 })));

  // ---- arrivals ----
  const io = new IntersectionObserver(es => es.filter(e => e.isIntersecting).forEach((e, i) => { e.target.style.setProperty('--i', i); e.target.classList.add('in'); e.target.classList.remove('pre'); io.unobserve(e.target); }), { rootMargin: '0px 0px -8%' });
  $$('.rise').forEach(el => { if (!CALM.matches && el.getBoundingClientRect().top > innerHeight) el.classList.add('pre'); io.observe(el); });

  // ---- light follows the pointer across cards ----
  $$('.tile,.card').forEach(el => el.addEventListener('pointermove', e => { const b = el.getBoundingClientRect(); el.style.setProperty('--mx', e.clientX - b.left + 'px'); el.style.setProperty('--my', e.clientY - b.top + 'px'); }, { passive: true }));

  for (const l of lines) l.show(0);
  paint(); onScroll(); refresh();
  setInterval(refresh, 30000); addEventListener('visibilitychange', refresh);
}
