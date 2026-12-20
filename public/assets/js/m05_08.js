/* ============================================================
   Modules 05–08
   ============================================================ */
(function (C) {
  'use strict';
  const M = C.modules = C.modules || {};
  const f = C.fmt;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  /* ============================================================
     05 冷链运输路径优化
     ============================================================ */
  const ROUTE_COLORS = ['#0e7490', '#0f9f7a', '#7c6cf0', '#e8952f', '#e2556b'];
  const DEPOT = C.ROUTE.depot;
  const STOPS = C.ROUTE.stops;
  const stopById = STOPS.reduce((a, s) => { a[s.id] = s; return a; }, {});
  let m05AnimPath = [];   // 车辆行驶动画路径点（SVG 像素坐标）

  function rDist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y) * 0.92; }

  function evalRoute(order, cap, widen) {
    let time = 0, load = 0, prev = DEPOT, distance = 0, ontime = 0, wait = 0, finish = 0;
    const rows = [];
    for (let i = 0; i < order.length; i++) {
      const st = stopById[order[i]];
      const d = rDist(prev, st);
      const travel = d / 42 * 60;
      const arr = time + travel;
      const w0 = st.win[0] - widen / 2, w1 = st.win[1] + widen / 2;
      const start = Math.max(arr, w0);
      const late = start > w1 + 25;
      const w = Math.max(0, w0 - arr);
      time = start + st.svc;
      load += st.demand;
      distance += d; wait += w; finish = time;
      if (!late) ontime++;
      rows.push({ id: st.id, arr: arr, start: start, late: late, wait: w, load: load });
      prev = st;
    }
    distance += rDist(prev, DEPOT);
    const feasible = load <= cap && rows.every(r => !r.late);
    return { distance: distance, load: load, ontime: ontime, wait: wait, finish: finish, feasible: feasible, rows: rows, order: order };
  }

  function twoOpt(order, cap, widen) {
    let best = order.slice();
    let bestEval = evalRoute(best, cap, widen);
    let improved = true, guard = 0;
    while (improved && guard++ < 50) {
      improved = false;
      for (let i = 0; i < best.length - 2; i++) {
        for (let j = i + 2; j < best.length; j++) {
          const cand = best.slice(0, i).concat(best.slice(i, j + 1).reverse(), best.slice(j + 1));
          const e = evalRoute(cand, cap, widen);
          if (e.feasible && e.distance < bestEval.distance - 0.05) {
            best = cand; bestEval = e; improved = true;
          }
        }
      }
    }
    return best;
  }

  function solveRoutes(vehicles, cap, widen, useTwoOpt) {
    const unvisited = {};
    STOPS.forEach(s => unvisited[s.id] = true);
    const routes = [];
    for (let v = 0; v < vehicles; v++) {
      let order = [], time = 0, load = 0, prev = DEPOT;
      while (true) {
        let best = null, bestScore = Infinity;
        Object.keys(unvisited).forEach(function (id) {
          const st = stopById[id];
          if (load + st.demand > cap) return;
          const d = rDist(prev, st);
          const arr = time + d / 42 * 60;
          const w0 = st.win[0] - widen / 2, w1 = st.win[1] + widen / 2;
          const start = Math.max(arr, w0);
          if (start > w1 + 25) return;
          const score = d + Math.max(0, arr - w1) * 1.6 + Math.max(0, w0 - arr) * 0.35;
          if (score < bestScore) { bestScore = score; best = st; }
        });
        if (!best) break;
        const d = rDist(prev, best);
        const arr = time + d / 42 * 60;
        const w0 = best.win[0] - widen / 2;
        time = Math.max(arr, w0) + best.svc;
        load += best.demand;
        prev = best;
        order.push(best.id);
        delete unvisited[best.id];
      }
      if (!order.length) continue;
      if (useTwoOpt) order = twoOpt(order, cap, widen);
      const e = evalRoute(order, cap, widen);
      routes.push({ order: order, distance: e.distance, load: e.load, ontime: e.ontime, finish: e.finish });
    }
    return { routes: routes, unassigned: Object.keys(unvisited) };
  }

  function m05Map(routes) {
    const W = 700, H = 400, P = 26;
    const X = x => P + x / 100 * (W - 2 * P);
    const Y = y => P + y / 100 * (H - 2 * P);
    let out = '<svg viewBox="0 0 ' + W + ' ' + H + '" class="chart" style="min-height:310px">';
    out += '<defs><pattern id="rgrid" width="36" height="36" patternUnits="userSpaceOnUse"><path d="M36 0H0V36" fill="none" stroke="#eef5f7"/></pattern></defs>';
    out += '<rect x="' + P + '" y="' + P + '" width="' + (W - 2 * P) + '" height="' + (H - 2 * P) + '" rx="12" fill="#fbfdfe" stroke="#edf4f6"/>';
    out += '<rect x="' + P + '" y="' + P + '" width="' + (W - 2 * P) + '" height="' + (H - 2 * P) + '" rx="12" fill="url(#rgrid)"/>';
    out += '<path d="M' + X(8) + ' ' + Y(50) + ' Q' + X(46) + ' ' + Y(30) + ' ' + X(92) + ' ' + Y(48) + '" fill="none" stroke="#e6f1f4" stroke-width="7" stroke-linecap="round"/>';
    routes.forEach(function (r, ri) {
      const color = ROUTE_COLORS[ri % ROUTE_COLORS.length];
      let prev = DEPOT;
      const pts = [X(DEPOT.x) + ',' + Y(DEPOT.y)];
      r.order.forEach(function (id) {
        const st = stopById[id];
        pts.push(X(st.x) + ',' + Y(st.y));
        prev = st;
      });
      pts.push(X(DEPOT.x) + ',' + Y(DEPOT.y));
      out += '<polyline points="' + pts.join(' ') + '" fill="none" stroke="' + color + '" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" opacity=".85"/>';
    });
    STOPS.forEach(function (st) {
      let color = '#b7c8d0';
      let assigned = false;
      routes.forEach(function (r, ri) {
        if (r.order.indexOf(st.id) >= 0) { color = ROUTE_COLORS[ri % ROUTE_COLORS.length]; assigned = true; }
      });
      const x = X(st.x), y = Y(st.y);
      out += '<circle class="hit" cx="' + x + '" cy="' + y + '" r="7" fill="#fff" stroke="' + color + '" stroke-width="2.4" data-tip="' +
        C.esc('<b>' + st.name + '</b><br>需求 ' + st.demand + ' 箱 · 服务 ' + st.svc + ' 分钟<br>时间窗 ' + fmtMin(st.win[0]) + '–' + fmtMin(st.win[1])) + '"/>';
      out += '<text x="' + (x + 9) + '" y="' + (y + 3) + '" font-size="8.2" fill="' + (assigned ? '#46616f' : '#a4b7c0') + '">' + st.id + '</text>';
    });
    const dx = X(DEPOT.x), dy = Y(DEPOT.y);
    out += '<circle cx="' + dx + '" cy="' + dy + '" r="12" fill="#0e7490" opacity=".12"/>';
    out += '<rect x="' + (dx - 7) + '" y="' + (dy - 7) + '" width="14" height="14" rx="4" fill="#0e7490"/>';
    out += '<text x="' + (dx + 13) + '" y="' + (dy + 4) + '" font-size="9.5" font-weight="700" fill="#0b4d5e">配送中心</text>';
    // 车辆行驶动画：沿首条回路推进
    const anim = [[dx, dy]];
    if (routes[0]) {
      routes[0].order.forEach(function (id) { const st = stopById[id]; anim.push([X(st.x), Y(st.y)]); });
      anim.push([dx, dy]);
    }
    m05AnimPath = anim;
    out += '<g id="m05-veh" class="m05-veh" transform="translate(' + anim[0][0].toFixed(1) + ',' + anim[0][1].toFixed(1) + ')">' +
      '<circle r="11" fill="#fff" opacity=".92"/><g transform="translate(-9,-9)" style="color:#e8952f">' + C.icon('truck', 18) + '</g></g>';
    out += '</svg>';
    return out + '<div class="map-legend">' +
      '<span><i style="background:#0e7490"></i>配送中心</span>' +
      '<span><i style="background:#fff;border:2px solid #0e7490"></i>已分配门店</span>' +
      '<span><i style="background:#fff;border:2px solid #b7c8d0"></i>未分配 / 超出约束</span>' +
      '<span><i style="background:#e8952f"></i>配送车辆（行驶演示）</span></div>' +
      '<div class="m05-anim">' +
      '<button class="btn primary sm" id="m05-play">▶ 播放配送</button>' +
      '<button class="btn ghost sm" id="m05-anim-reset">重置</button>' +
      '<span class="m05-anim-hint">车辆沿 V1 回路行驶，演示配送过程</span></div>';
  }

  function fmtMin(m) {
    const h = Math.floor(m / 60) + 6, mm = Math.round(m % 60);
    return String(h).padStart(2, '0') + ':' + String(mm).padStart(2, '0');
  }

  function m05Table(res) {
    if (!res.routes.length) return '<div class="empty">没有可行路径，请增加车辆或放宽时间窗</div>';
    return '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>线路</th><th>停靠</th><th>里程</th><th>装载</th><th>装载率</th><th>准时</th><th>成本</th></tr></thead><tbody>' +
      res.routes.map(function (r, i) {
        const util = r.load / C.mstate('m05').cap;
        return '<tr><td><span style="display:inline-block;width:7px;height:7px;border-radius:2px;background:' + ROUTE_COLORS[i % 5] + ';margin-right:5px"></span>V' + (i + 1) + '</td>' +
          '<td class="num">' + r.order.length + ' 点</td><td class="num">' + f.f(r.distance, 1) + ' km</td>' +
          '<td class="num">' + r.load + ' 箱</td>' +
          '<td><div class="row" style="gap:5px"><div class="mini-bar" style="flex:1"><i style="width:' + clamp(util * 100, 0, 100) + '%;background:' + (util > 0.95 ? '#e8952f' : '#0f9f7a') + '"></i></div><span class="tiny mono">' + f.f(util * 100, 0) + '%</span></div></td>' +
          '<td class="num">' + r.ontime + '/' + r.order.length + '</td><td class="num">¥' + f.n(r.distance * 6.5 + 220) + '</td></tr>';
      }).join('') + '</tbody></table></div>';
  }

  M.m05 = {
    render() {
      const c = C.getCase();
      const s = C.mstate('m05', { vehicles: 3, cap: 380, widen: 40, twoOpt: true });
      const res = solveRoutes(s.vehicles, s.cap, s.widen, s.twoOpt);
      const totalDist = res.routes.reduce((a, r) => a + r.distance, 0);
      const served = res.routes.reduce((a, r) => a + r.order.length, 0);
      const ontime = res.routes.reduce((a, r) => a + r.ontime, 0);
      const load = res.routes.reduce((a, r) => a + r.load, 0);
      const capTotal = res.routes.length * s.cap;
      const cost = totalDist * 6.5 + res.routes.length * 220 + served * 12;
      const exposures = res.routes.reduce((a, r) => a + r.finish, 0) / 60;
      const baselineDist = STOPS.reduce((a, st) => a + rDist(DEPOT, st) * 2, 0);
      const baselineCost = baselineDist * 6.5 + STOPS.length * 220;
      const unassigned = res.unassigned.length;
      const util = capTotal ? load / capTotal : 0;
      const ontimeRate = served ? ontime / served : 0;

      return '<div class="kpis" style="margin-bottom:14px">' +
        C.kpi('总配送里程', f.f(totalDist, 1), 'km', '直送基线 ' + f.n(baselineDist) + ' km', '', true) +
        C.kpi('里程节约', f.f((1 - totalDist / baselineDist) * 100, 1), '%', '相对单点直送') +
        C.kpi('平均装载率', f.f(util * 100, 1), '%', res.routes.length + ' 辆车 · ' + served + ' 个点', util < 0.6 ? 'warn' : 'good') +
        C.kpi('时间窗达成', f.f(ontimeRate * 100, 1), '%', '目标 ' + f.f(C.state.service * 100, 0) + '%', ontimeRate < C.state.service ? 'bad' : 'good') +
        C.kpi('配送成本', '¥' + f.n(cost), '/日', '直送 ¥' + f.n(baselineCost) + '/日') +
        C.kpi('在途温度暴露', f.f(exposures, 1), 'h', '车辆数 ' + s.vehicles, exposures > 30 ? 'warn' : '') +
        '</div>' +
        '<div class="grid">' +
        C.panel({
          cls: 'span-8', title: '配送路径示意', sub: '不同颜色表示不同车辆的配送回路',
          right: '<span class="badge ' + (unassigned ? 'warn' : 'ok') + '">' + (unassigned ? unassigned + ' 个点未分配' : '全部覆盖') + '</span>',
          body: '<div id="m05-map">' + m05Map(res.routes) + '</div>' +
            '<div class="row mt8" style="justify-content:space-between"><span class="tiny muted">绿线内为同一车次 · 悬停查看需求与时间窗</span><span class="tiny muted">单点直送基线：' + STOPS.length + ' 车次 / ' + f.n(baselineDist) + ' km</span></div>'
        }) +
        C.panel({
          cls: 'span-4', title: '求解约束', sub: '车辆、容量与时间窗共同决定可行性',
          body:
            C.slider({ key: 'vehicles', label: '可用车辆数', min: 2, max: 5, step: 1, value: s.vehicles, display: s.vehicles + ' 辆', minLabel: '2', maxLabel: '5' }) +
            C.slider({ key: 'cap', label: '单车容量', min: 240, max: 520, step: 10, value: s.cap, display: s.cap + ' 箱', minLabel: '240', maxLabel: '520' }) +
            C.slider({ key: 'widen', label: '时间窗放宽', min: 0, max: 240, step: 10, value: s.widen, display: '±' + (s.widen / 2) + ' 分钟', minLabel: '0', maxLabel: '±120' }) +
            '<label class="switch" style="margin:10px 0 4px"><input type="checkbox" id="m05-2opt"' + (s.twoOpt ? ' checked' : '') + '><i></i>启用 2-opt 局部搜索</label>' +
            '<div class="callout mt12"><b>约束：</b>每点服务 8–16 分钟，车速 42 km/h，单次迟到容忍 25 分钟；2-opt 只在时间窗仍可行时接受改进。</div>' +
            '<div class="metric-row mt12"><span>未分配需求</span><b>' + (unassigned ? res.unassigned.length + ' 个点' : '0') + '</b></div>' +
            '<div class="metric-row"><span>车辆总容量</span><b>' + capTotal + ' 箱</b></div>' +
            '<div class="metric-row"><span>实际配送量</span><b>' + load + ' 箱</b></div>'
        }) +
        C.panel({ cls: 'span-7', title: '线路装载与里程', sub: '单车装载率与回路长度', body: m05Table(res) + '<div class="chart-note">若出现装载率过低，可减少车辆；若出现未分配点，应增加车辆或放宽时间窗。</div>' }) +
        C.panel({
          cls: 'span-5', title: '优化前后对比', sub: '单点直送 vs 路径优化',
          body: '<div class="metric-row"><span>单点直送</span><b>' + f.n(baselineDist) + ' km · ' + STOPS.length + ' 车次 · ¥' + f.n(baselineCost) + '</b></div>' +
            '<div class="metric-row"><span>路径优化</span><b>' + f.n(totalDist) + ' km · ' + res.routes.length + ' 车次 · ¥' + f.n(cost) + '</b></div>' +
            '<div class="hr"></div>' +
            '<div id="m05-chart">' + C.hbar([
              { label: '里程下降', value: (1 - totalDist / baselineDist), display: f.f((1 - totalDist / baselineDist) * 100, 1) + '%', color: '#0e7490' },
              { label: '配送成本下降', value: (1 - cost / baselineCost), display: f.f((1 - cost / baselineCost) * 100, 1) + '%', color: '#0f9f7a' },
              { label: '车次减少', value: 1 - res.routes.length / STOPS.length, display: f.f((1 - res.routes.length / STOPS.length) * 100, 0) + '%', color: '#22b8cf' }
            ], { max: 1 }) + '</div>' +
            '<div class="chart-note">代价是单点等待与温控暴露时间上升：多停靠会拉长在途时间，需在温控与成本间取平衡。</div>'
        }) +
        '</div>';
    },
    mount(root) {
      const s = C.mstate('m05', {});
      const rerun = function () { C.reRender(true); };
      C.bindRangeCommit(root, function (k, v) { s[k] = v; rerun(); });
      const sw = root.querySelector('#m05-2opt');
      if (sw) sw.addEventListener('change', function () { s.twoOpt = sw.checked; rerun(); });

      // 配送车辆行驶动画（复用 journey 动画模式）
      let aTimer = null, aStep = 0;
      const veh = root.querySelector('#m05-veh');
      const playBtn = root.querySelector('#m05-play');
      const aPaint = function () {
        if (!veh || !m05AnimPath.length) return;
        const p = m05AnimPath[aStep % m05AnimPath.length];
        veh.setAttribute('transform', 'translate(' + p[0].toFixed(1) + ',' + p[1].toFixed(1) + ')');
      };
      const aStop = function () { if (aTimer) { clearInterval(aTimer); aTimer = null; } };
      if (playBtn) playBtn.addEventListener('click', function () {
        if (aTimer) { aStop(); playBtn.textContent = '▶ 播放配送'; return; }
        playBtn.textContent = '⏸ 暂停';
        aTimer = setInterval(function () {
          aStep++;
          if (aStep >= m05AnimPath.length) aStep = 0;
          aPaint();
        }, 650);
      });
      const resetBtn = root.querySelector('#m05-anim-reset');
      if (resetBtn) resetBtn.addEventListener('click', function () {
        aStop(); aStep = 0; aPaint();
        if (playBtn) playBtn.textContent = '▶ 播放配送';
      });
      aPaint();
      const prevCleanup = C.runtime.cleanup;
      C.runtime.cleanup = function () { aStop(); if (typeof prevCleanup === 'function') prevCleanup(); };
    }
  };

  /* ============================================================
     06 保鲜周期与质量管理
     ============================================================ */
  function qualitySeries(c, scenario) {
    const prof = C.tempProfile(c, scenario);
    let F = 1;
    const q = [];
    prof.forEach(function (p) {
      F = Math.max(0, F - C.qualityFactor(c, p.temp) / c.shelfLife / 24);
      q.push(F);
    });
    return { prof: prof, q: q, final: F };
  }

  M.m06 = {
    render() {
      const c = C.getCase();
      const s = C.mstate('m06', { scenario: '标准冷链' });
      if (C.SCENARIOS.indexOf(s.scenario) < 0) s.scenario = '标准冷链';
      const qs = qualitySeries(c, s.scenario);
      const remain = qs.final * c.shelfLife;
      const loss = 1 - qs.final;
      const grade = qs.final > 0.7 ? 'A' : qs.final > 0.5 ? 'B' : qs.final > 0.3 ? 'C' : 'D';
      const exceed = qs.prof.filter(p => p.temp > c.tempMax).length;
      const labels = qs.prof.map(p => (p.hour % 6 === 0 ? 'D' + (p.day + 1) + ' ' + String(p.hour).padStart(2, '0') : ''));
      const xStep = qs.prof.length > 96 ? 24 : 12;
      const batches = C.batches(c);
      const sorted = batches.slice().sort((a, b) => b.ageRatio - a.ageRatio);
      const insight = {
        '标准冷链': '温度稳定在合规区间内，品质衰减接近理论曲线，可按 FEFO 正常出库。',
        '温度波动': '装卸与末端开门带来反复回温，品质衰减斜率明显变陡，需缩短可售窗口并前移出库。',
        '断链事故': '出现连续超温，货架期损失不可逆；应立即隔离批次、抽样检测并评估召回范围。'
      }[s.scenario];

      return '<div class="kpis" style="margin-bottom:14px">' +
        C.kpi('末端品质指数', f.f(qs.final * 100, 1), '%', '起点 100%', qs.final < 0.8 ? 'warn' : 'good', true) +
        C.kpi('剩余可售天数', f.f(remain, 1), '天', '理想条件 ' + c.shelfLife + ' 天', remain < c.shelfLife * 0.5 ? 'bad' : '') +
        C.kpi('品质等级', grade, '级', grade === 'A' ? '优先出库' : grade === 'B' ? '正常销售' : grade === 'C' ? '折价处理' : '隔离检测', grade === 'A' ? 'good' : grade === 'D' ? 'bad' : 'warn') +
        C.kpi('货架期消耗', f.f(loss * 100, 1), '%', '初始 ' + c.shelfLife + ' 天 · 剩余 ' + f.f(remain, 1) + ' 天', loss > 0.5 ? 'warn' : '') +
        C.kpi('温度暴露时长', exceed, '小时', '超出 ' + c.tempMax + '℃', exceed > 4 ? 'warn' : 'good') +
        '</div>' +
        '<div class="grid">' +
        C.panel({
          cls: 'span-3', title: '情景设置', sub: '同一批货，不同温度履历',
          body: '<div class="chips" id="m06-scenario" style="flex-direction:column;align-items:stretch">' +
            C.SCENARIOS.map(x => '<button class="chip' + (x === s.scenario ? ' on' : '') + '" data-scenario="' + x + '" style="justify-content:center;padding:7px 10px">' + x + '</button>').join('') +
            '</div>' +
            '<div class="hr"></div>' +
            '<div class="metric-row"><span>产品</span><b>' + c.product.split(' ')[0] + '</b></div>' +
            '<div class="metric-row"><span>温区</span><b>' + c.tempMin + '~' + c.tempMax + '℃</b></div>' +
            '<div class="metric-row"><span>总模拟时长</span><b>' + (qs.prof.length / 24) + ' 天</b></div>' +
            '<div class="metric-row"><span>采样点</span><b>' + qs.prof.length + ' 个</b></div>' +
            '<div class="callout mt12">' + insight + '</div>'
        }) +
        C.panel({
          cls: 'span-5', title: '温度履历', sub: '小时级温度序列与合规温区',
          right: '<span class="badge ' + (exceed ? 'warn' : 'ok') + '">' + (exceed ? exceed + ' 个超温点' : '全程合规') + '</span>',
          body: C.lineChart({
            labels: labels, height: 246, width: 470, unit: '℃', tipDigits: 1,
            yMin: c.tempMin - 2, yMax: c.tempMax + 4,
            bands: [{ from: c.tempMin, to: c.tempMax, color: '#22b8cf', opacity: 0.1, label: '合规温区' }],
            series: [{ name: '品温', color: c.accent, data: qs.prof.map(p => p.temp), area: true, dots: false, width: 2 }],
            xEvery: xStep
          }) + '<div class="chart-note">横轴标注 D1–D' + (qs.prof.length / 24) + '，每 6 小时显示一个刻度。</div>'
        }) +
        C.panel({
          cls: 'span-4', title: '品质衰减曲线', sub: '品质指数 F 随有效时间消耗下降',
          body: C.lineChart({
            labels: labels, height: 246, width: 360, unit: '%', tipDigits: 1, yMin: 0, yMax: 100,
            series: [{ name: '品质指数', color: '#0f9f7a', data: qs.q.map(v => v * 100), area: true, dots: false, width: 2.2 }],
            bands: [{ from: 70, to: 100, color: '#0f9f7a', opacity: 0.05 }, { from: 0, to: 30, color: '#e2556b', opacity: 0.07 }],
            xEvery: xStep
          }) + '<div class="chart-note">低于 30% 进入不可接受区间，需要隔离或转为加工用途。</div>'
        }) +
        C.panel({
          cls: 'span-7', title: 'FEFO 出库建议', sub: '先到期先出，按剩余货架期排序',
          body: '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>批次</th><th>入库时长</th><th>数量</th><th>均温</th><th>剩余货架期</th><th>品质</th><th>处置</th></tr></thead><tbody>' +
            sorted.map(function (b) {
              const rem = b.remaining * (s.scenario === '断链事故' ? 0.72 : s.scenario === '温度波动' ? 0.9 : 1);
              const g = rem > c.shelfLife * 0.5 ? 'A' : rem > c.shelfLife * 0.3 ? 'B' : 'C';
              const action = g === 'A' ? '优先出库' : g === 'B' ? '正常销售' : '折价 / 加工';
              return '<tr><td class="strong mono">' + b.id + '</td><td class="num">' + f.f(b.ageRatio * c.shelfLife, 1) + ' 天</td>' +
                '<td class="num">' + f.n(b.qty) + ' ' + c.unit + '</td><td class="num">' + f.f(b.avgTemp, 1) + '℃</td>' +
                '<td class="num">' + f.f(rem, 1) + ' 天</td><td><span class="badge ' + (g === 'A' ? 'ok' : g === 'B' ? 'info' : 'warn') + '">' + g + '</span></td>' +
                '<td>' + action + '</td></tr>';
            }).join('') + '</tbody></table></div><div class="chart-note">FEFO 规则可减少 30%–50% 的到期报损，但需要 WMS 批次与效期数据打通。</div>'
        }) +
        C.panel({
          cls: 'span-5', title: '温度—货架期速查', sub: 'Q10 = ' + c.q10 + ' 时的理论保质能力',
          body: '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>品温</th><th>相对理想温度</th><th>货架期</th><th>品质衰减速度</th></tr></thead><tbody>' +
            [c.ideal, c.ideal + 1, c.ideal + 2, c.tempMax, c.tempMax + 2].map(function (t) {
              const theta = C.qualityFactor(c, t);
              return '<tr><td class="num">' + f.f(t, 1) + '℃</td><td class="num">' + (t - c.ideal > 0 ? '+' : '') + f.f(t - c.ideal, 1) + '℃</td>' +
                '<td class="num">' + f.f(c.shelfLife / theta, 1) + ' 天</td><td class="num">' + f.f(theta, 2) + '×</td></tr>';
            }).join('') + '</tbody></table></div>' +
            '<div class="callout mt12"><b>管理动作：</b>入库快检 → 温度分区 → FEFO 拣选 → 效期预警（剩余 30% 触发促销）→ 异常批次隔离。</div>'
        }) +
        '</div>';
    },
    mount(root) {
      const s = C.mstate('m06', {});
      root.querySelector('#m06-scenario').addEventListener('click', function (e) {
        const b = e.target.closest('[data-scenario]'); if (!b) return;
        s.scenario = b.dataset.scenario;
        C.reRender(true);
      });
    }
  };

  /* ============================================================
     07 冷链质量追踪与风险控制
     ============================================================ */
  function batchRisk(c, b) {
    const devScore = b.nodes.reduce((a, n) => a + Math.abs(n.dev) * n.dur, 0);
    const exposed = b.nodes.reduce((a, n) => a + n.dur, 0);
    const risk = clamp(8 + devScore * 1.15 + b.ageRatio * 22, 4, 96);
    const factors = [
      { k: '温度偏离', v: clamp(devScore / 26, 0.08, 1) },
      { k: '暴露时长', v: clamp(exposed / 52, 0.1, 1) },
      { k: '节点复杂度', v: 0.62 },
      { k: '包装完整性', v: clamp(0.22 + b.ageRatio * 0.5, 0.1, 0.9) },
      { k: '延误风险', v: clamp(b.ageRatio * 1.15, 0.1, 0.95) }
    ];
    return { score: risk, factors: factors, devScore: devScore, exposed: exposed };
  }

  function riskMatrix(c, batches) {
    const W = 390, H = 290, P = 38;
    const X = v => P + v * (W - P - 18);
    const Y = v => H - P - v * (H - P - 22);
    let out = '<svg viewBox="0 0 ' + W + ' ' + H + '" class="chart">';
    out += '<rect x="' + P + '" y="22" width="' + (W - P - 18) + '" height="' + (H - P - 22) + '" rx="8" fill="#fbfdfe" stroke="#edf4f6"/>';
    out += '<rect x="' + P + '" y="22" width="' + ((W - P - 18) / 2) + '" height="' + ((H - P - 22) / 2) + '" fill="#fff8ec" opacity=".6"/>';
    out += '<text x="' + (P + 6) + '" y="36" font-size="8.5" fill="#a5804a">低概率 · 高影响</text>';
    out += '<rect x="' + (P + (W - P - 18) / 2) + '" y="' + (22 + (H - P - 22) / 2) + '" width="' + ((W - P - 18) / 2) + '" height="' + ((H - P - 22) / 2) + '" fill="#fdf0f2" opacity=".7"/>';
    out += '<text x="' + (W - 26) + '" y="' + (H - 26) + '" text-anchor="end" font-size="8.5" fill="#b06272">高概率 · 高影响</text>';
    [0, 0.5, 1].forEach(function (v) {
      out += '<line x1="' + P + '" y1="' + Y(v) + '" x2="' + (W - 18) + '" y2="' + Y(v) + '" stroke="#eef4f6"/>';
      out += '<line x1="' + X(v) + '" y1="22" x2="' + X(v) + '" y2="' + (H - P) + '" stroke="#eef4f6"/>';
    });
    out += '<text x="' + (W / 2) + '" y="' + (H - 10) + '" text-anchor="middle" font-size="9" fill="#879da8">发生概率 →</text>';
    out += '<text x="12" y="' + (H / 2) + '" font-size="9" fill="#879da8" transform="rotate(-90 12 ' + (H / 2) + ')">影响程度 →</text>';
    batches.forEach(function (b, i) {
      const r = batchRisk(c, b);
      const px = X(clamp(b.ageRatio * 1.25, 0.06, 0.96));
      const py = Y(clamp(b.qty * c.value / (c.dailyVolume * c.value) * 1.5, 0.08, 0.95));
      const chosen = i === C.mstate('m07', {}).batch;
      out += '<circle class="hit" cx="' + px + '" cy="' + py + '" r="' + (chosen ? 10 : 7) + '" fill="' + (r.score > 60 ? '#e2556b' : r.score > 40 ? '#e8952f' : '#0f9f7a') + '" opacity="' + (chosen ? 0.9 : 0.45) + '"' +
        ' data-tip="' + C.esc('<b>' + b.id + '</b><br>风险 ' + Math.round(r.score) + ' · 货值 ¥' + f.n(b.qty * c.value)) + '"/>';
      out += '<text x="' + (px + 11) + '" y="' + (py + 3) + '" font-size="8" fill="#5d7785">' + b.id + '</text>';
    });
    out += '</svg>';
    return out;
  }

  M.m07 = {
    render() {
      const c = C.getCase();
      const s = C.mstate('m07', { batch: 0 });
      const batches = C.batches(c);
      const b = batches[s.batch] || batches[0];
      const r = batchRisk(c, b);
      const badNodes = b.nodes.filter(n => Math.abs(n.dev) > 1.2).length;
      const affected = Math.round(b.qty * clamp(0.45 + r.score / 220, 0.4, 0.95));
      const exposureValue = affected * c.value;
      const action = r.score > 65 ? '隔离整批，抽样检测后决定放行' : r.score > 42 ? '限制性放行，缩短可售窗口' : '正常放行，保留温度记录';
      const actionTone = r.score > 65 ? 'bad' : r.score > 42 ? 'warn' : 'ok';

      return '<div class="kpis" style="margin-bottom:14px">' +
        C.kpi('风险评分', Math.round(r.score), '/100', r.score > 65 ? '高风险' : r.score > 42 ? '中风险' : '低风险', r.score > 65 ? 'bad' : r.score > 42 ? 'warn' : 'good', true) +
        C.kpi('异常节点', badNodes, '个', '共 ' + b.nodes.length + ' 个流转节点', badNodes ? 'warn' : 'good') +
        C.kpi('受影响数量', f.n(affected), c.unit, '批次总量 ' + f.n(b.qty), '') +
        C.kpi('暴露货值', '¥' + f.wan(exposureValue), '', '涉及 ' + c.stores + ' 家门店') +
        C.kpi('处置建议', r.score > 65 ? '隔离' : r.score > 42 ? '限制' : '放行', '', action, r.score > 65 ? 'bad' : r.score > 42 ? 'warn' : 'good') +
        '</div>' +
        '<div class="grid">' +
        C.panel({
          cls: 'span-4', title: '批次选择', sub: '同一产品，不同批次的温度履历',
          body: '<div class="chips" id="m07-batches">' + batches.map(function (x, i) {
            return '<button class="chip' + (i === s.batch ? ' on' : '') + '" data-batch="' + i + '">' + x.id + '</button>';
          }).join('') + '</div>' +
            '<div class="gauge-wrap mt12">' + C.gauge({
              value: r.score, max: 100, display: Math.round(r.score), label: '综合风险评分',
              color: r.score > 65 ? '#e2556b' : r.score > 42 ? '#e8952f' : '#0f9f7a'
            }) + '</div>' +
            '<div class="metric-row"><span>批次数量</span><b>' + f.n(b.qty) + ' ' + c.unit + '</b></div>' +
            '<div class="metric-row"><span>存储门店</span><b>' + b.store + '</b></div>' +
            '<div class="metric-row"><span>平均品温</span><b>' + f.f(b.avgTemp, 1) + ' ℃</b></div>' +
            '<div class="metric-row"><span>剩余货架期</span><b>' + f.f(b.remaining, 1) + ' 天</b></div>' +
            '<div class="callout ' + (r.score > 65 ? 'warn' : '') + ' mt12"><b>处置：</b>' + action + '。</div>'
        }) +
        C.panel({
          cls: 'span-4', title: '风险因子', sub: '五维风险评估', body: C.radar({
            axes: r.factors.map(x => x.k), size: 262,
            series: [{ name: b.id, color: r.score > 65 ? '#e2556b' : '#0e7490', data: r.factors.map(x => x.v) }]
          }) + '<div class="chart-note">包装完整性与延误风险为批次属性估计，温度与时长来自传感器实测。</div>'
        }) +
        C.panel({
          cls: 'span-4', title: '风险矩阵', sub: '概率 × 影响，气泡大小代表货值', body: riskMatrix(c, batches) +
            '<div class="chart-note">右上象限需要立即处置；左下象限可维持常规巡检。</div>'
        }) +
        C.panel({
          cls: 'span-6', title: '温度履历与责任链', sub: '从产地预冷到门店冷柜的完整追溯',
          body: '<div class="timeline">' + b.nodes.map(function (n) {
            const temp = c.ideal + n.dev;
            const tone = Math.abs(n.dev) > 1.6 ? 'bad' : Math.abs(n.dev) > 0.8 ? 'warn' : 'ok';
            return '<div class="tl-item ' + tone + '"><div class="tl-top"><span class="tl-title">' + n.name +
              ' <span class="badge ' + (tone === 'bad' ? 'bad' : tone === 'warn' ? 'warn' : 'ok') + '" style="margin-left:4px">' + (tone === 'bad' ? '异常' : tone === 'warn' ? '关注' : '正常') + '</span></span>' +
              '<span class="tl-time">' + f.f(n.dur, 1) + ' h</span></div>' +
              '<div class="tl-desc">品温 ' + f.f(temp, 1) + '℃ · 偏差 ' + (n.dev >= 0 ? '+' : '') + f.f(n.dev, 1) + '℃ · 责任方 ' + (n.role === '产地' ? '供应商' : n.role === '干线' ? '干线承运商' : n.role === '仓储' ? '冷库运营' : n.role === '城配' ? '城配车队' : '门店') + '</div></div>';
          }).join('') + '</div>'
        }) +
        C.panel({
          cls: 'span-6', title: '节点温度与偏差', sub: '异常定位与召回范围估算',
          body: '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>节点</th><th>品温</th><th>偏差</th><th>时长</th><th>状态</th><th>责任方</th></tr></thead><tbody>' +
            b.nodes.map(function (n) {
              const temp = c.ideal + n.dev;
              const tone = Math.abs(n.dev) > 1.6 ? 'bad' : Math.abs(n.dev) > 0.8 ? 'warn' : 'ok';
              return '<tr><td class="strong">' + n.name + '</td><td class="num">' + f.f(temp, 1) + '℃</td>' +
                '<td class="num" style="color:' + (Math.abs(n.dev) > 1.2 ? '#c2405a' : '#3c5766') + '">' + (n.dev >= 0 ? '+' : '') + f.f(n.dev, 1) + '℃</td>' +
                '<td class="num">' + f.f(n.dur, 1) + ' h</td><td><span class="badge ' + (tone === 'bad' ? 'bad' : tone === 'warn' ? 'warn' : 'ok') + '">' + (tone === 'bad' ? '超限' : tone === 'warn' ? '偏离' : '合规') + '</span></td>' +
                '<td>' + (n.role === '产地' ? '供应商' : n.role === '干线' ? '干线承运商' : n.role === '仓储' ? '冷库运营' : n.role === '城配' ? '城配车队' : '门店') + '</td></tr>';
            }).join('') + '</tbody></table></div>' +
            '<div class="callout ' + (r.score > 65 ? 'warn' : '') + ' mt12"><b>召回影响：</b>若判定为断链，需要隔离 <b>' + f.n(affected) + ' ' + c.unit + '</b>，涉及 <b>' + c.stores + '</b> 家门店，账面货值 <b>¥' + f.wan(exposureValue) + '</b>。</div>'
        }) +
        '</div>';
    },
    mount(root) {
      const s = C.mstate('m07', {});
      root.querySelector('#m07-batches').addEventListener('click', function (e) {
        const b = e.target.closest('[data-batch]'); if (!b) return;
        s.batch = parseInt(b.dataset.batch, 10);
        C.reRender(true);
      });
    }
  };

  /* ============================================================
     08 损耗分析与成本收益
     ============================================================ */
  function m08Calc(c, s) {
    const units = c.dailyVolume * (s.load / 100);
    const baseLoss = 0.028 + c.risk * 0.055;
    const lossRate = Math.max(0.004, baseLoss * (1 - s.improve / 100));
    const revenue = units * c.value * (1 + s.price / 100);
    const cogs = units * c.cost;
    const transport = units * (2.15 + (c.ambient > 28 ? 0.95 : 0.45));
    const warehouse = units * 1.15;
    const energy = units * ((c.ambient - c.ideal) * 0.0042 + 0.72) * s.energy;
    const lossCost = units * c.cost * lossRate;
    const admin = units * 0.32;
    const cost = cogs + transport + warehouse + energy + lossCost + admin;
    const profit = revenue - cost;
    const saving = (baseLoss - lossRate) * units * c.cost * 365;
    return {
      units, baseLoss, lossRate, revenue, cogs, transport, warehouse, energy, lossCost, admin, cost, profit,
      margin: revenue > 0 ? profit / revenue : 0, unitCost: units > 0 ? (cost - cogs) / units : 0, saving,
      roi: saving / 1200000
    };
  }

  M.m08 = {
    render() {
      const c = C.getCase();
      const s = C.mstate('m08', { improve: 34, energy: 0.85, load: 85, price: 0 });
      const r = m08Calc(c, s);
      const w = (v) => v / 10000;
      const items = [
        { label: '收入', value: w(r.revenue), type: 'total' },
        { label: '采购', value: -w(r.cogs) },
        { label: '运输', value: -w(r.transport) },
        { label: '仓储', value: -w(r.warehouse) },
        { label: '制冷', value: -w(r.energy) },
        { label: '损耗', value: -w(r.lossCost), color: '#e2556b' },
        { label: '管理', value: -w(r.admin) },
        { label: '日毛利', value: w(r.profit), type: 'total' }
      ];
      const profitCurve = [];
      const labels = [];
      for (let i = 0; i <= 12; i++) {
        const lr = i / 100;
        labels.push((i) + '%');
        profitCurve.push(w(r.revenue - (r.cost - r.lossCost) - r.units * c.cost * lr));
      }
      const currentIdx = Math.round(r.lossRate * 100);

      const schemes = [
        { name: '基础方案', loss: r.baseLoss, log: 1, svc: 0.94 },
        { name: '流程优化', loss: r.baseLoss * 0.72, log: 1.06, svc: 0.97 },
        { name: '智能冷链', loss: r.baseLoss * 0.48, log: 1.14, svc: 0.99 }
      ].map(function (x) {
        const costX = r.cogs + (r.transport + r.warehouse + r.energy) * x.log + r.units * c.cost * x.loss + r.admin;
        return { name: x.name, loss: x.loss, svc: x.svc, profit: r.revenue - costX, cost: costX };
      });
      const best = schemes.slice().sort((a, b) => b.profit - a.profit)[0];

      return '<div class="kpis" style="margin-bottom:14px">' +
        C.kpi('日毛利', '¥' + f.wan(r.profit), '', '毛利率 ' + f.f(r.margin * 100, 1) + '%', r.margin < 0.1 ? 'warn' : 'good', true) +
        C.kpi('单件冷链成本', '¥' + f.f(r.unitCost, 2), '/件', '不含采购成本') +
        C.kpi('日损耗金额', '¥' + f.wan(r.lossCost), '', '损耗率 ' + f.f(r.lossRate * 100, 1) + '%', r.lossRate > 0.07 ? 'bad' : '') +
        C.kpi('制冷能耗', '¥' + f.wan(r.energy), '/日', '电价 ' + f.f(s.energy, 2) + ' 元/kWh') +
        C.kpi('年化改善收益', '¥' + f.wan(r.saving), '', '相对基准损耗') +
        C.kpi('改善 ROI', f.f(r.roi, 2), '×', '投入 120 万/年', r.roi > 1 ? 'good' : 'warn') +
        '</div>' +
        '<div class="grid">' +
        C.panel({
          cls: 'span-3', title: '成本参数', sub: '调整损耗、能源与装载假设',
          body:
            C.slider({ key: 'improve', label: '损耗改善幅度', min: 0, max: 70, step: 1, value: s.improve, display: s.improve + ' %', minLabel: '0', maxLabel: '70%' }) +
            C.slider({ key: 'energy', label: '电价', min: 0.5, max: 1.4, step: 0.01, value: s.energy, display: f.f(s.energy, 2) + ' 元', minLabel: '0.50', maxLabel: '1.40' }) +
            C.slider({ key: 'load', label: '装载率', min: 60, max: 100, step: 1, value: s.load, display: s.load + ' %', minLabel: '60%', maxLabel: '100%' }) +
            C.slider({ key: 'price', label: '售价调整', min: -5, max: 10, step: 0.5, value: s.price, display: (s.price > 0 ? '+' : '') + f.f(s.price, 1) + ' %', minLabel: '−5%', maxLabel: '+10%' }) +
            '<div class="callout mt12">基准损耗率 <b>' + f.f(r.baseLoss * 100, 1) + '%</b>，改善后 <b>' + f.f(r.lossRate * 100, 1) + '%</b>。冷链投入的价值必须用“减少的货损 + 提升的售价”来衡量，而不是只看运费。</div>' +
            '<div class="metric-row mt12"><span>日配送件数</span><b>' + f.n(r.units) + '</b></div>' +
            '<div class="metric-row"><span>日收入</span><b>¥' + f.wan(r.revenue) + '</b></div>' +
            '<div class="metric-row"><span>日总成本</span><b>¥' + f.wan(r.cost) + '</b></div>'
        }) +
        C.panel({
          cls: 'span-5', title: '毛利瀑布', sub: '从收入到毛利的逐项扣减（万元 / 日）',
          body: C.waterfall({ items: items, height: 252, width: 440, unit: ' 万元' }) +
            '<div class="chart-note">损耗与制冷只占成本的一小部分，却直接决定毛利能否为正。</div>'
        }) +
        C.panel({
          cls: 'span-4', title: '成本结构', sub: '冷链相关成本占比',
          body: C.donut({
            items: [
              { label: '采购成本', value: r.cogs, color: '#9fb6c0' },
              { label: '运输', value: r.transport, color: '#0e7490' },
              { label: '仓储', value: r.warehouse, color: '#22b8cf' },
              { label: '制冷能耗', value: r.energy, color: '#7c6cf0' },
              { label: '损耗', value: r.lossCost, color: '#e2556b' },
              { label: '管理', value: r.admin, color: '#e8952f' }
            ], size: 168, stroke: 15, centerValue: '¥' + f.wan(r.profit), centerLabel: '日毛利', unit: '¥'
          }) + '<div class="chart-note">冷链可控成本（运输 + 仓储 + 能耗 + 损耗）合计占比 <b>' + f.f((r.transport + r.warehouse + r.energy + r.lossCost) / r.cost * 100, 1) + '%</b>。</div>'
        }) +
        C.panel({
          cls: 'span-7', title: '毛利—损耗率曲线', sub: '找到盈亏平衡的损耗上限',
          body: C.lineChart({
            labels: labels, height: 232, width: 590, unit: ' 万元', tipDigits: 2, yMin: Math.min(0, Math.min.apply(null, profitCurve)) - 0.5,
            series: [{ name: '日毛利', color: '#0f9f7a', data: profitCurve, area: true, dots: false, width: 2.2 }],
            markIndex: clamp(currentIdx, 0, 12), markLabel: '当前 ' + f.f(r.lossRate * 100, 1) + '%',
            maxXLabels: 8
          }) + '<div class="chart-note">当损耗率超过曲线与 0 轴的交点，冷链运营即进入亏损区；提升预冷与温控可直接把曲线整体上移。</div>'
        }) +
        C.panel({
          cls: 'span-5', title: '三类方案对比', sub: '投入强度与收益的取舍',
          body: '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>方案</th><th>损耗率</th><th>服务水平</th><th>日毛利</th><th>结论</th></tr></thead><tbody>' +
            schemes.map(function (x) {
              return '<tr' + (x.name === best.name ? ' style="background:#f4fcfd"' : '') + '><td class="strong">' + x.name + '</td>' +
                '<td class="num">' + f.f(x.loss * 100, 1) + '%</td><td class="num">' + f.f(x.svc * 100, 0) + '%</td>' +
                '<td class="num">¥' + f.wan(x.profit) + '</td>' +
                '<td>' + (x.name === best.name ? '<span class="badge ok">推荐</span>' : '<span class="badge neutral">备选</span>') + '</td></tr>';
            }).join('') + '</tbody></table></div>' +
            '<div class="callout mt12"><b>结论：</b>' + best.name + ' 在当前货值与温控条件下日毛利最高；若仅追求短期成本，基础方案的显性运费最低，但货损与缺货的隐性成本更高。</div>'
        }) +
        '</div>';
    },
    mount(root) {
      const s = C.mstate('m08', {});
      C.bindRangeCommit(root, function (k, v) { s[k] = v; C.reRender(true); });
    }
  };

})(window.CCLS);