/* ============================================================
   Cold Chain Logistics Studio — core helpers & chart library
   ============================================================ */
window.CCLS = window.CCLS || {};
(function (C) {
  'use strict';

  /* ---------- formatting ---------- */
  const fmt = {
    n(v, d) {
      if (v === null || v === undefined || isNaN(v)) return '—';
      d = d === undefined ? 0 : d;
      return Number(v).toLocaleString('zh-CN', { minimumFractionDigits: d, maximumFractionDigits: d });
    },
    f(v, d) { return (v === null || v === undefined || isNaN(v)) ? '—' : Number(v).toFixed(d === undefined ? 1 : d); },
    pct(v, d) { return (v === null || v === undefined || isNaN(v)) ? '—' : (v * 100).toFixed(d === undefined ? 1 : d) + '%'; },
    money(v, d) { return '¥' + fmt.n(v, d === undefined ? 0 : d); },
    wan(v) { return (v / 10000).toFixed(1) + ' 万'; },
    sign(v, d) { return (v > 0 ? '+' : '') + Number(v).toFixed(d === undefined ? 1 : d); }
  };
  C.fmt = fmt;

  C.esc = s => String(s === undefined ? '' : s).replace(/[&<>"]/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]));
  C.qs = (sel, root) => (root || document).querySelector(sel);
  C.qsa = (sel, root) => Array.prototype.slice.call((root || document).querySelectorAll(sel));

  /* ---------- seeded random ---------- */
  C.rng = function (seed) {
    let a = seed >>> 0;
    return function () {
      a += 0x6D2B79F5;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  C.hash = function (str) {
    let h = 2166136261;
    for (let i = 0; i < String(str).length; i++) { h ^= String(str).charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  };

  /* ---------- global state ---------- */
  C.state = {
    caseId: 'CASE-01',
    horizon: 7,
    service: 0.98,
    region: 'all',
    visited: {},
    mstate: {},
    current: 'm01'
  };
  C.mstate = function (id, defaults) {
    if (!C.state.mstate[id]) C.state.mstate[id] = Object.assign({}, defaults || {});
    else if (defaults) {
      Object.keys(defaults).forEach(k => { if (C.state.mstate[id][k] === undefined) C.state.mstate[id][k] = defaults[k]; });
    }
    return C.state.mstate[id];
  };
  C.visited = function (id) {
    C.state.visited[id] = true;
    try { localStorage.setItem('ccls.visited', JSON.stringify(C.state.visited)); } catch (e) { }
  };

  /* ---------- toast / clipboard ---------- */
  C.toast = function (msg, tone) {
    const stack = document.getElementById('toastStack');
    if (!stack) return;
    const el = document.createElement('div');
    el.className = 'toast' + (tone ? ' ' + tone : '');
    el.innerHTML = '<span class="tdot"></span>' + C.esc(msg);
    el.style.cssText = 'display:flex;align-items:center;gap:8px;background:#0d202b;color:#e6f6fa;font-size:11.5px;padding:9px 13px;border-radius:9px;box-shadow:0 14px 30px -12px rgba(6,25,35,.6);opacity:0;transform:translateY(8px);transition:.25s;max-width:340px';
    const dot = el.querySelector('.tdot');
    dot.style.cssText = 'width:6px;height:6px;border-radius:50%;flex:none;background:' + (tone === 'bad' ? '#f0798c' : tone === 'warn' ? '#f0b45c' : '#43d6b0');
    stack.style.cssText = 'position:fixed;right:20px;bottom:22px;z-index:1000;display:flex;flex-direction:column;gap:8px;align-items:flex-end';
    stack.appendChild(el);
    requestAnimationFrame(() => { el.style.opacity = '1'; el.style.transform = 'translateY(0)'; });
    setTimeout(() => {
      el.style.opacity = '0'; el.style.transform = 'translateY(6px)';
      setTimeout(() => el.remove(), 300);
    }, 2600);
  };

  C.copy = function (text, label) {
    const done = () => C.toast((label || '代码') + '已复制到剪贴板');
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(() => fallback());
    } else fallback();
    function fallback() {
      const ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); done(); } catch (e) { C.toast('复制失败，请手动选择', 'warn'); }
      ta.remove();
    }
  };

  /* ---------- UI fragments ---------- */
  C.badge = function (text, tone, dot) {
    return '<span class="badge ' + (tone || 'neutral') + '">' + (dot ? '<i class="bdot"></i>' : '') + C.esc(text) + '</span>';
  };
  C.kpi = function (label, value, unit, sub, tone, hl) {
    return '<div class="kpi' + (tone ? ' tone-' + tone : '') + (hl ? ' hl' : '') + '">' +
      '<div class="kpi-label">' + label + '</div>' +
      '<div class="kpi-value">' + value + (unit ? '<small>' + unit + '</small>' : '') + '</div>' +
      (sub ? '<div class="kpi-sub">' + sub + '</div>' : '') + '</div>';
  };
  C.panel = function (o) {
    return '<section class="panel ' + (o.cls || '') + '">' +
      '<div class="panel-head"><div><h3>' + (o.dot === false ? '' : '<span class="ph-dot"></span>') + o.title + '</h3>' +
      (o.sub ? '<p>' + o.sub + '</p>' : '') + '</div>' + (o.right ? '<div class="row">' + o.right + '</div>' : '') + '</div>' +
      '<div class="panel-body' + (o.tight ? ' tight' : '') + '">' + o.body + '</div>' +
      (o.foot ? '<div class="panel-foot">' + o.foot + '</div>' : '') + '</section>';
  };
  C.chips = function (options, active, attrs) {
    attrs = attrs || '';
    return '<div class="chips">' + options.map(function (o) {
      const val = typeof o === 'object' ? o.value : o;
      const label = typeof o === 'object' ? o.label : o;
      const on = String(val) === String(active);
      return '<button class="chip' + (on ? ' on' : '') + '" data-val="' + C.esc(val) + '" ' + attrs + '>' +
        (on ? '<span class="tick">✓</span>' : '') + C.esc(label) + '</button>';
    }).join('') + '</div>';
  };
  C.legend = function (items) {
    return '<div class="legend">' + items.map(i =>
      '<span><i style="background:' + i.color + '"></i>' + i.label + '</span>').join('') + '</div>';
  };
  C.slider = function (o) {
    const pct = ((o.value - o.min) / (o.max - o.min)) * 100;
    return '<div class="ctrl">' +
      '<div class="ctrl-head"><label for="' + o.key + '">' + o.label + '</label>' +
      '<span class="val" data-out="' + o.key + '">' + o.display + '</span></div>' +
      '<input type="range" id="' + o.key + '" data-key="' + o.key + '" aria-label="' + o.label + '" min="' + o.min + '" max="' + o.max + '" step="' + (o.step || 1) + '" value="' + o.value + '" style="--p:' + pct + '%">' +
      '<div class="range-scale"><span>' + (o.minLabel || o.min) + '</span><span>' + (o.maxLabel || o.max) + '</span></div>' +
      '</div>';
  };
  C.paintRange = function (inp) {
    if (!inp) return;
    const p = ((inp.value - inp.min) / (inp.max - inp.min)) * 100;
    inp.style.setProperty('--p', p + '%');
  };
  C.bindRange = function (root, handler) {
    C.qsa('input[type=range][data-key]', root).forEach(function (inp) {
      C.paintRange(inp);
      inp.addEventListener('input', function () {
        C.paintRange(inp);
        handler && handler(inp.dataset.key, parseFloat(inp.value), inp);
      });
    });
  };
  C.bindRangeCommit = function (root, handler) {
    C.qsa('input[type=range][data-key]', root).forEach(function (inp) {
      C.paintRange(inp);
      inp.addEventListener('input', function () { C.paintRange(inp); });
      inp.addEventListener('change', function () {
        handler && handler(inp.dataset.key, parseFloat(inp.value), inp);
      });
    });
  };
  C.setOut = function (root, key, text) {
    const el = root.querySelector('[data-out="' + key + '"]');
    if (el) el.textContent = text;
  };
  C.chart = function (inner, h) {
    return '<div class="chart-holder">' + inner + '</div>';
  };
  C.icon = function (name, size) {
    const s = size || 16;
    const p = {
      flask: '<path d="M9 3h6M10 3v6.2L4.8 18a2 2 0 0 0 1.7 3h11a2 2 0 0 0 1.7-3L14 9.2V3M7.4 14h9.2"/>',
      layers: '<path d="M12 3 3 8l9 5 9-5-9-5ZM3 12l9 5 9-5M3 16l9 5 9-5"/>',
      network: '<circle cx="12" cy="5" r="2.2"/><circle cx="5" cy="18" r="2.2"/><circle cx="19" cy="18" r="2.2"/><path d="M12 7.2v4.3M10.4 11.2 6.4 16M13.6 11.2l4 4.8"/>',
      thermo: '<path d="M14 14.8V5a2 2 0 1 0-4 0v9.8a4 4 0 1 0 4 0Z"/><path d="M12 9v6"/>',
      route: '<circle cx="6" cy="18" r="2"/><circle cx="18" cy="6" r="2"/><path d="M8 18h5a3 3 0 0 0 3-3V8"/>',
      clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
      shield: '<path d="M12 3l7 3v5.5c0 4.4-3 8-7 9.5-4-1.5-7-5.1-7-9.5V6l7-3Z"/><path d="m9 12 2 2 4-4"/>',
      coins: '<ellipse cx="12" cy="6.5" rx="7" ry="3"/><path d="M5 6.5v5c0 1.7 3.1 3 7 3s7-1.3 7-3v-5M5 11.5v5c0 1.7 3.1 3 7 3s7-1.3 7-3v-5"/>',
      play: '<circle cx="12" cy="12" r="8.5"/><path d="M10 8.5l6 3.5-6 3.5v-7Z"/>',
      code: '<path d="m8 7-5 5 5 5M16 7l5 5-5 5M13.5 5l-3 14"/>',
      book: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H19v15H6.5A2.5 2.5 0 0 0 4 20.5v-15Z"/><path d="M4 20.5A2.5 2.5 0 0 1 6.5 18H19v3H6.5"/>',
      spark: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M18.4 5.6l-2.8 2.8M8.4 15.6l-2.8 2.8"/>',
      truck: '<path d="M3 7h10v9H3zM13 10h4l3 3v3h-7z"/><circle cx="7" cy="18" r="1.6"/><circle cx="17" cy="18" r="1.6"/>',
      alert: '<path d="M12 3 2.5 20h19L12 3Z"/><path d="M12 9v5M12 17h.01"/>',
      check: '<path d="m4 12.5 5 5L20 6.5"/>',
      download: '<path d="M12 3v12m0 0 4-4m-4 4-4-4M4 20h16"/>',
      doc: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 12h6M9 16h6"/>',
      snow: '<path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9"/>',
      box: '<path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Z"/><path d="m4 7.5 8 4.5 8-4.5M12 12v9"/>'
    }[name] || '<circle cx="12" cy="12" r="8"/>';
    return '<svg viewBox="0 0 24 24" width="' + s + '" height="' + s + '" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' + p + '</svg>';
  };

  /* ---------- color helpers ---------- */
  function hex2rgb(h) {
    h = h.replace('#', '');
    if (h.length === 3) h = h.split('').map(c => c + c).join('');
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  }
  C.mix = function (a, b, t) {
    const A = hex2rgb(a), B = hex2rgb(b);
    return 'rgb(' + Math.round(A[0] + (B[0] - A[0]) * t) + ',' + Math.round(A[1] + (B[1] - A[1]) * t) + ',' + Math.round(A[2] + (B[2] - A[2]) * t) + ')';
  };
  C.tempColor = function (v, lo, hi) {
    const t = Math.max(0, Math.min(1, (v - lo) / Math.max(0.001, hi - lo)));
    if (t < 0.42) return C.mix('#3b9be0', '#46d0b4', t / 0.42);
    if (t < 0.72) return C.mix('#46d0b4', '#f0c05a', (t - 0.42) / 0.3);
    return C.mix('#f0c05a', '#e2556b', (t - 0.72) / 0.28);
  };

  /* ============================================================
     Charts (inline SVG)
     ============================================================ */
  let uid = 0;
  const uidNext = () => 'g' + (++uid);

  C.lineChart = function (o) {
    const w = o.width || 660, h = o.height || 240;
    const pad = Object.assign({ l: 42, r: 16, t: 18, b: 26 }, o.pad || {});
    const labels = o.labels || [];
    const series = (o.series || []).filter(s => s && s.data && s.data.length);
    const flat = series.reduce((a, s) => a.concat(s.data.filter(v => typeof v === 'number' && isFinite(v))), []);
    if (!flat.length) return '<div class="empty">暂无数据</div>';
    let min = o.yMin !== undefined ? o.yMin : Math.min.apply(null, flat);
    let max = o.yMax !== undefined ? o.yMax : Math.max.apply(null, flat);
    if (max === min) { max += 1; min -= 1; }
    if (o.yMin === undefined) min -= (max - min) * 0.14;
    if (o.yMax === undefined) max += (max - min) * 0.16;
    const span = max - min;
    const iw = w - pad.l - pad.r, ih = h - pad.t - pad.b;
    const X = i => pad.l + (labels.length <= 1 ? iw / 2 : (i / (labels.length - 1)) * iw);
    const Y = v => pad.t + ih - ((v - min) / span) * ih;
    const yFmt = o.yFmt || (v => {
      const abs = Math.abs(v);
      if (abs >= 10000) return (v / 1000).toFixed(0) + 'k';
      if (abs >= 100) return v.toFixed(0);
      if (abs >= 10) return v.toFixed(0);
      return v.toFixed(1);
    });
    let out = '<svg class="chart" viewBox="0 0 ' + w + ' ' + h + '" role="img" aria-label="' + (o.title || '趋势图') + '">';
    // bands
    (o.bands || []).forEach(function (b) {
      const y1 = Y(Math.max(b.from, min)), y2 = Y(Math.min(b.to, max));
      out += '<rect x="' + pad.l + '" y="' + y1 + '" width="' + iw + '" height="' + Math.max(0, y2 - y1) + '" fill="' + b.color + '" opacity="' + (b.opacity || 0.5) + '" rx="4"/>';
      if (b.label) {
        out += '<text x="' + (pad.l + iw - 6) + '" y="' + (y1 + 11) + '" text-anchor="end" font-size="9" fill="' + (b.labelColor || '#7b98a3') + '">' + b.label + '</text>';
      }
    });
    // grid
    const ticks = o.ticks || 4;
    for (let i = 0; i <= ticks; i++) {
      const v = min + (span / ticks) * i;
      const y = Y(v);
      out += '<line x1="' + pad.l + '" y1="' + y + '" x2="' + (w - pad.r) + '" y2="' + y + '" stroke="#edf3f5" stroke-width="1"' + (i === 0 ? ' stroke="#e3ecf0"' : '') + '/>';
      out += '<text x="' + (pad.l - 8) + '" y="' + (y + 3.2) + '" text-anchor="end" font-size="9" fill="#93a9b3">' + yFmt(v) + '</text>';
    }
    // x labels
    const step = o.xEvery || Math.max(1, Math.ceil(labels.length / (o.maxXLabels || 8)));
    labels.forEach(function (l, i) {
      if (i % step !== 0 && i !== labels.length - 1) return;
      out += '<text x="' + X(i) + '" y="' + (h - 7) + '" text-anchor="middle" font-size="8.8" fill="#93a9b3">' + C.esc(l) + '</text>';
    });
    // series
    series.forEach(function (s, si) {
      const color = s.color || '#0e7490';
      const pts = s.data.map((v, i) => [X(i), Y(v)]);
      const d = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
      if (s.area) {
        const gid = uidNext();
        out += '<defs><linearGradient id="' + gid + '" x1="0" y1="0" x2="0" y2="1">' +
          '<stop offset="0%" stop-color="' + color + '" stop-opacity="0.22"/>' +
          '<stop offset="100%" stop-color="' + color + '" stop-opacity="0.01"/></linearGradient></defs>';
        out += '<path d="' + d + ' L' + X(s.data.length - 1) + ' ' + (pad.t + ih) + ' L' + pad.l + ' ' + (pad.t + ih) + ' Z" fill="url(#' + gid + ')" stroke="none"/>';
      }
      out += '<path d="' + d + '" fill="none" stroke="' + color + '" stroke-width="' + (s.width || 2) + '" stroke-linecap="round" stroke-linejoin="round"' +
        (s.dash ? ' stroke-dasharray="' + s.dash + '"' : '') + (s.opacity ? ' opacity="' + s.opacity + '"' : '') + '/>';
      if (o.dots !== false && labels.length <= 40 && s.dots !== false) {
        s.data.forEach(function (v, i) {
          out += '<circle class="hit" cx="' + X(i) + '" cy="' + Y(v) + '" r="' + (o.dotR || 2.6) + '" fill="#fff" stroke="' + color + '" stroke-width="1.6" data-tip="' +
            C.esc((s.name ? '<b>' + s.name + '</b><br>' : '') + labels[i] + '：' + fmt.f(v, o.tipDigits === undefined ? 1 : o.tipDigits) + (o.unit || '')) + '"/>';
        });
      }
    });
    // marker
    if (o.markIndex !== undefined && labels.length) {
      const x = X(o.markIndex);
      out += '<line x1="' + x + '" y1="' + pad.t + '" x2="' + x + '" y2="' + (pad.t + ih) + '" stroke="#0e7490" stroke-dasharray="3 3" stroke-width="1" opacity=".55"/>';
      if (o.markLabel) {
        out += '<rect x="' + (x - 26) + '" y="' + (pad.t - 4) + '" width="52" height="15" rx="4" fill="#0e7490" opacity=".9"/>' +
          '<text x="' + x + '" y="' + (pad.t + 7) + '" text-anchor="middle" font-size="8.5" fill="#fff">' + o.markLabel + '</text>';
      }
    }
    // 悬停十字参考线（crosshair），辅助读数
    out += '<line class="xhair" x1="0" x2="0" y1="' + pad.t + '" y2="' + (pad.t + ih) + '" stroke="#0e7490" stroke-width="1" stroke-dasharray="3 3" opacity="0" pointer-events="none"/>';
    out += '</svg>';
    return out;
  };

  C.barChart = function (o) {
    const w = o.width || 660, h = o.height || 240;
    const pad = Object.assign({ l: 42, r: 16, t: 18, b: 30 }, o.pad || {});
    const labels = o.labels || [];
    const series = o.series || [];
    const stacked = !!o.stacked;
    let max = 0;
    labels.forEach(function (_, i) {
      if (stacked) {
        max = Math.max(max, series.reduce((a, s) => a + (s.data[i] || 0), 0));
      } else {
        series.forEach(s => max = Math.max(max, s.data[i] || 0));
      }
    });
    max = max || 1;
    if (o.yMax) max = o.yMax;
    const iw = w - pad.l - pad.r, ih = h - pad.t - pad.b;
    const step = iw / Math.max(1, labels.length);
    const bandW = step * 0.62;
    const bw = stacked ? bandW : bandW / Math.max(1, series.length);
    let out = '<svg class="chart" viewBox="0 0 ' + w + ' ' + h + '" role="img">';
    for (let i = 0; i <= 4; i++) {
      const y = pad.t + ih - (i / 4) * ih;
      out += '<line x1="' + pad.l + '" y1="' + y + '" x2="' + (w - pad.r) + '" y2="' + y + '" stroke="#edf3f5"' + (i === 0 ? ' stroke="#e3ecf0"' : '') + '/>';
      out += '<text x="' + (pad.l - 8) + '" y="' + (y + 3.2) + '" text-anchor="end" font-size="9" fill="#93a9b3">' +
        (max * i / 4 >= 1000 ? (max * i / 4 / 1000).toFixed(0) + 'k' : fmt.f(max * i / 4, max < 10 ? 1 : 0)) + '</text>';
    }
    labels.forEach(function (l, i) {
      const cx = pad.l + step * i + step / 2;
      let acc = 0;
      series.forEach(function (s, si) {
        const v = s.data[i] || 0;
        const bh = (v / max) * ih;
        let x, y;
        if (stacked) { x = cx - bandW / 2; y = pad.t + ih - bh - acc; acc += bh; }
        else { x = cx - bandW / 2 + si * bw; y = pad.t + ih - bh; }
        out += '<rect class="hit" x="' + x + '" y="' + y + '" width="' + (bw - (stacked ? 0 : 1.5)) + '" height="' + Math.max(0.8, bh) + '" rx="2" fill="' + (s.color || '#0e7490') + '"' +
          (s.opacity ? ' opacity="' + s.opacity + '"' : '') + ' data-tip="' + C.esc('<b>' + l + '</b><br>' + s.name + '：' + fmt.f(v, 1) + (o.unit || '')) + '"/>';
      });
      const every = labels.length > 10 ? Math.ceil(labels.length / 8) : 1;
      if (i % every === 0) {
        out += '<text x="' + cx + '" y="' + (h - 8) + '" text-anchor="middle" font-size="8.8" fill="#93a9b3">' + C.esc(l) + '</text>';
      }
    });
    out += '</svg>';
    return out;
  };

  C.hbar = function (items, opt) {
    opt = opt || {};
    const max = opt.max || Math.max.apply(null, items.map(i => i.value)) || 1;
    return '<div style="display:flex;flex-direction:column;gap:9px">' + items.map(function (i) {
      const p = Math.max(2, (i.value / max) * 100);
      return '<div>' +
        '<div style="display:flex;justify-content:space-between;font-size:10.5px;color:#3c5766;margin-bottom:3px">' +
        '<span>' + i.label + '</span><b class="mono" style="font-size:10.5px;color:' + (i.color || '#0d2230') + '">' + i.display + '</b></div>' +
        '<div style="height:6px;border-radius:4px;background:#eef4f6;overflow:hidden">' +
        '<div style="height:100%;width:' + p + '%;border-radius:4px;background:' + (i.color || 'linear-gradient(90deg,#22b8cf,#0e7490)') + '"></div></div>' +
        '</div>';
    }).join('') + '</div>';
  };

  C.donut = function (o) {
    const size = o.size || 170, sw = o.stroke || 17, r = (size - sw) / 2, c = 2 * Math.PI * r;
    const total = o.items.reduce((a, i) => a + i.value, 0) || 1;
    let off = 0;
    let arcs = '';
    o.items.forEach(function (it) {
      const frac = it.value / total;
      const dash = Math.max(0, frac * c - 2.5);
      arcs += '<circle class="hit" cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + r + '" fill="none" stroke="' + it.color + '" stroke-width="' + sw + '"' +
        ' stroke-dasharray="' + dash + ' ' + (c - dash) + '" stroke-dashoffset="' + (-off) + '" stroke-linecap="round" transform="rotate(-90 ' + size / 2 + ' ' + size / 2 + ')"' +
        ' data-tip="' + C.esc('<b>' + it.label + '</b><br>' + (o.unit || '') + fmt.f(it.value, 0) + ' · ' + (frac * 100).toFixed(1) + '%') + '"/>';
      off += frac * c;
    });
    return '<div style="display:flex;align-items:center;gap:16px;flex-wrap:wrap">' +
      '<svg viewBox="0 0 ' + size + ' ' + size + '" width="' + size + '" height="' + size + '" style="flex:none">' +
      '<circle cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + r + '" fill="none" stroke="#f0f5f7" stroke-width="' + sw + '"/>' + arcs +
      '<text x="' + size / 2 + '" y="' + (size / 2 - 1) + '" text-anchor="middle" font-size="19" font-weight="700" fill="#0d2230" font-family="JetBrains Mono,monospace">' + (o.centerValue || '') + '</text>' +
      '<text x="' + size / 2 + '" y="' + (size / 2 + 15) + '" text-anchor="middle" font-size="9" fill="#879da8">' + (o.centerLabel || '') + '</text>' +
      '</svg>' +
      '<div style="flex:1;min-width:110px;display:flex;flex-direction:column;gap:6px">' +
      o.items.map(function (it) {
        return '<div style="display:flex;align-items:center;gap:6px;font-size:10.5px;color:#3c5766">' +
          '<i style="width:7px;height:7px;border-radius:2px;background:' + it.color + ';flex:none"></i>' +
          '<span style="flex:1">' + it.label + '</span>' +
          '<b class="mono" style="font-size:10px;color:#0d2230">' + (it.display || (it.value / total * 100).toFixed(0) + '%') + '</b></div>';
      }).join('') + '</div></div>';
  };

  C.gauge = function (o) {
    const w = 220, h = 128, cx = 110, cy = 108, r = 82;
    const min = o.min || 0, max = o.max || 100, v = Math.max(min, Math.min(max, o.value));
    const frac = (v - min) / (max - min);
    const a0 = Math.PI, a1 = Math.PI + frac * Math.PI;
    const arc = function (start, end, color, sw, op) {
      const p0 = [cx + r * Math.cos(start), cy + r * Math.sin(start)];
      const p1 = [cx + r * Math.cos(end), cy + r * Math.sin(end)];
      const large = (end - start) > Math.PI ? 1 : 0;
      return '<path d="M' + p0[0].toFixed(1) + ' ' + p0[1].toFixed(1) + ' A' + r + ' ' + r + ' 0 ' + large + ' 1 ' + p1[0].toFixed(1) + ' ' + p1[1].toFixed(1) + '" fill="none" stroke="' + color + '" stroke-width="' + (sw || 11) + '" stroke-linecap="round" opacity="' + (op === undefined ? 1 : op) + '"/>';
    };
    let out = '<svg viewBox="0 0 ' + w + ' ' + h + '" class="chart" style="max-width:220px">';
    out += arc(Math.PI, 2 * Math.PI, '#eef4f6', 11, 1);
    if (frac > 0.005) out += arc(a0, a1, o.color || '#0e7490', 11, 1);
    out += '<text x="' + cx + '" y="' + (cy - 12) + '" text-anchor="middle" font-size="24" font-weight="700" font-family="JetBrains Mono,monospace" fill="#0d2230">' + (o.display !== undefined ? o.display : fmt.f(v, 0)) + '</text>';
    out += '<text x="' + cx + '" y="' + (cy + 8) + '" text-anchor="middle" font-size="9.5" fill="#879da8">' + (o.label || '') + '</text>';
    out += '<text x="' + (cx - r) + '" y="' + (cy + 16) + '" text-anchor="middle" font-size="8" fill="#a4b7c0">' + (o.minLabel || min) + '</text>';
    out += '<text x="' + (cx + r) + '" y="' + (cy + 16) + '" text-anchor="middle" font-size="8" fill="#a4b7c0">' + (o.maxLabel || max) + '</text>';
    out += '</svg>';
    return out;
  };

  C.heat = function (o) {
    const rows = o.rows || [], cols = o.cols || [], vals = o.values || [];
    const cw = o.cellW || 20, ch = o.cellH || 22, lw = o.labelW || 64;
    const w = lw + cols.length * cw + 8, h = rows.length * ch + 22;
    let out = '<svg viewBox="0 0 ' + w + ' ' + h + '" class="chart">';
    cols.forEach(function (c, i) {
      if (i % (o.colEvery || 4) === 0) {
        out += '<text x="' + (lw + i * cw + cw / 2) + '" y="10" text-anchor="middle" font-size="7.8" fill="#9aafb9">' + c + '</text>';
      }
    });
    rows.forEach(function (r, ri) {
      out += '<text x="0" y="' + (22 + ri * ch + ch / 2 + 3) + '" font-size="8.6" fill="#6f8794">' + r + '</text>';
      cols.forEach(function (c, ci) {
        const v = (vals[ri] && vals[ri][ci] !== undefined) ? vals[ri][ci] : null;
        const color = v === null ? '#f4f8fa' : C.tempColor(v, o.lo, o.hi);
        out += '<rect class="hit" x="' + (lw + ci * cw) + '" y="' + (22 + ri * ch) + '" width="' + (cw - 2) + '" height="' + (ch - 2) + '" rx="2.5" fill="' + color + '"' +
          (o.exceed ? '' : '') + ' data-tip="' + C.esc('<b>' + r + '</b> ' + c + '<br>' + (v === null ? '无数据' : fmt.f(v, 1) + (o.unit || ''))) + '"/>';
      });
    });
    out += '</svg>';
    return '<div class="tbl-wrap">' + out + '</div>';
  };

  C.radar = function (o) {
    const w = o.size || 260, h = w, cx = w / 2, cy = h / 2 + 4, r = w * 0.32;
    const axes = o.axes || [];
    const n = axes.length;
    const pt = (i, frac) => [cx + Math.sin(i / n * Math.PI * 2) * r * frac, cy - Math.cos(i / n * Math.PI * 2) * r * frac];
    let out = '<svg viewBox="0 0 ' + w + ' ' + h + '" class="chart" style="max-width:' + w + 'px">';
    [0.33, 0.66, 1].forEach(function (f) {
      const pts = [];
      for (let i = 0; i < n; i++) pts.push(pt(i, f).map(v => v.toFixed(1)).join(','));
      out += '<polygon points="' + pts.join(' ') + '" fill="none" stroke="#e8f0f3" stroke-width="1"/>';
    });
    for (let i = 0; i < n; i++) {
      const p = pt(i, 1);
      out += '<line x1="' + cx + '" y1="' + cy + '" x2="' + p[0].toFixed(1) + '" y2="' + p[1].toFixed(1) + '" stroke="#edf3f5"/>';
      const lp = pt(i, 1.22);
      out += '<text x="' + lp[0].toFixed(1) + '" y="' + (lp[1] + 3).toFixed(1) + '" text-anchor="middle" font-size="8.6" fill="#6f8794">' + axes[i] + '</text>';
    }
    (o.series || []).forEach(function (s) {
      const pts = s.data.map((v, i) => pt(i, Math.max(0.02, Math.min(1, v))));
      out += '<polygon points="' + pts.map(p => p.map(v => v.toFixed(1)).join(',')).join(' ') + '" fill="' + s.color + '" fill-opacity="' + (s.fill || 0.13) + '" stroke="' + s.color + '" stroke-width="1.7"/>';
      pts.forEach(function (p, i) {
        out += '<circle cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="2.4" fill="#fff" stroke="' + s.color + '" stroke-width="1.5" data-tip="' + C.esc('<b>' + axes[i] + '</b><br>' + s.name + '：' + Math.round(s.data[i] * 100) + '%') + '"/>';
      });
    });
    out += '</svg>';
    return out;
  };

  C.waterfall = function (o) {
    const w = o.width || 620, h = o.height || 250;
    const pad = { l: 46, r: 14, t: 16, b: 34 };
    const items = o.items || [];
    let cum = 0;
    const vals = items.map(function (it) {
      if (it.type === 'total') { cum = it.value; return { start: 0, end: it.value, total: true }; }
      const start = cum;
      cum += it.value;
      return { start: start, end: cum, total: false };
    });
    const maxV = Math.max.apply(null, vals.map(v => Math.max(v.start, v.end))) * 1.08;
    const minV = Math.min(0, Math.min.apply(null, vals.map(v => Math.min(v.start, v.end))));
    const iw = w - pad.l - pad.r, ih = h - pad.t - pad.b;
    const Y = v => pad.t + ih - ((v - minV) / (maxV - minV)) * ih;
    const step = iw / items.length;
    const bw = Math.min(52, step * 0.58);
    let out = '<svg viewBox="0 0 ' + w + ' ' + h + '" class="chart">';
    for (let i = 0; i <= 3; i++) {
      const v = minV + (maxV - minV) * i / 3;
      const y = Y(v);
      out += '<line x1="' + pad.l + '" y1="' + y + '" x2="' + (w - pad.r) + '" y2="' + y + '" stroke="#edf3f5"/>';
      out += '<text x="' + (pad.l - 7) + '" y="' + (y + 3) + '" text-anchor="end" font-size="8.5" fill="#93a9b3">' + (Math.abs(v) >= 1000 ? (v / 1000).toFixed(0) + 'k' : Math.round(v)) + '</text>';
    }
    items.forEach(function (it, i) {
      const v = vals[i];
      const x = pad.l + step * i + (step - bw) / 2;
      const y1 = Y(Math.max(v.start, v.end)), y2 = Y(Math.min(v.start, v.end));
      const color = it.type === 'total' ? '#0e7490' : (v.end >= v.start ? (it.color || '#2fbf9b') : (it.color || '#e2556b'));
      out += '<rect class="hit" x="' + x + '" y="' + y1 + '" width="' + bw + '" height="' + Math.max(2, y2 - y1) + '" rx="2.5" fill="' + color + '" data-tip="' +
        C.esc('<b>' + it.label + '</b><br>' + (it.type === 'total' ? '合计 ' : '变动 ') + fmt.n(it.value) + (o.unit || '')) + '"/>';
      if (i < items.length - 1) {
        out += '<line x1="' + (x + bw) + '" y1="' + Y(v.end) + '" x2="' + (x + step) + '" y2="' + Y(v.end) + '" stroke="#cfe0e6" stroke-dasharray="2 2"/>';
      }
      const every = items.length > 6 ? 2 : 1;
      if (i % every === 0) {
        out += '<text x="' + (x + bw / 2) + '" y="' + (h - 12) + '" text-anchor="middle" font-size="8.2" fill="#7d94a0">' + it.label + '</text>';
      }
    });
    out += '</svg>';
    return out;
  };

  C.spark = function (data, color, w, h) {
    w = w || 110; h = h || 28;
    const min = Math.min.apply(null, data), max = Math.max.apply(null, data);
    const span = (max - min) || 1;
    const d = data.map((v, i) => (i ? 'L' : 'M') + (i / (data.length - 1) * w).toFixed(1) + ' ' + (h - 2 - (v - min) / span * (h - 5)).toFixed(1)).join(' ');
    return '<svg viewBox="0 0 ' + w + ' ' + h + '" style="width:' + w + 'px;height:' + h + 'px;overflow:visible">' +
      '<path d="' + d + '" fill="none" stroke="' + (color || '#22b8cf') + '" stroke-width="1.6" stroke-linecap="round"/></svg>';
  };

  /* ---------- tooltip binder ---------- */
  C.bindTips = function () {
    if (C._tipBound) return;
    C._tipBound = true;
    const tip = document.getElementById('tooltip');
    document.addEventListener('mouseover', function (e) {
      const t = e.target.closest ? e.target.closest('[data-tip]') : null;
      if (!t || !tip) return;
      tip.innerHTML = t.getAttribute('data-tip');
      tip.classList.add('show');
    });
    document.addEventListener('mousemove', function (e) {
      // crosshair 十字参考线（独立于 tooltip，悬停折线图时跟随鼠标）
      const svg = e.target.closest ? e.target.closest('svg.chart') : null;
      const prev = C._xhairSvg;
      if (prev && prev !== svg) { const pl = prev.querySelector('.xhair'); if (pl) pl.setAttribute('opacity', 0); }
      C._xhairSvg = svg;
      if (svg) {
        const xh = svg.querySelector('.xhair');
        const vb = svg.viewBox && svg.viewBox.baseVal;
        if (xh && vb && vb.width) {
          const r = svg.getBoundingClientRect();
          const x = (e.clientX - r.left) * (vb.width / r.width);
          xh.setAttribute('x1', x); xh.setAttribute('x2', x); xh.setAttribute('opacity', 0.55);
        }
      }
      if (!tip || !tip.classList.contains('show')) return;
      const pad = 12;
      let x = e.clientX, y = e.clientY;
      const rect = tip.getBoundingClientRect();
      if (x + rect.width / 2 > window.innerWidth - 8) x = window.innerWidth - rect.width / 2 - 8;
      if (x - rect.width / 2 < 8) x = rect.width / 2 + 8;
      tip.style.left = x + 'px';
      tip.style.top = Math.max(rect.height + 10, y) + 'px';
    });
    document.addEventListener('mouseout', function (e) {
      const t = e.target.closest ? e.target.closest('[data-tip]') : null;
      if (t && tip) tip.classList.remove('show');
    });
    window.addEventListener('scroll', function () { if (tip) tip.classList.remove('show'); }, true);
  };

})(window.CCLS);