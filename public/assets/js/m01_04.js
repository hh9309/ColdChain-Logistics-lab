/* ============================================================
   Modules 01–04
   ============================================================ */
(function (C) {
  'use strict';
  const M = C.modules = C.modules || {};
  const f = C.fmt;

  /* ============================================================
     01 冷链物流代数模型
     ============================================================ */
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  function m01Calc(c, p) {
    const theta = C.qualityFactor(c, p.T);
    const days = p.hours / 24;
    const F = clamp(1 - (days * theta) / c.shelfLife, 0.02, 1);
    const remain = (c.shelfLife * F) / theta;
    const units = c.dailyVolume * (p.load / 100);
    const transport = p.dist * 12 * (0.8 + 0.4 * (p.load / 100));
    const energy = Math.max(0, p.amb - p.T) * 0.18 * p.hours * (0.6 + 0.8 * (p.load / 100));
    const handling = units * 0.32;
    const wasteRate = (1 - F) * 0.35;
    const lossMoney = units * c.value * wasteRate;
    const total = transport + energy + handling + lossMoney;
    return {
      theta, F, remain, units, transport, energy, handling, lossMoney, total, wasteRate,
      unitCost: total / units, lossRate: 1 - F
    };
  }

  function m01KPIs(c, s, r) {
    return C.kpi('剩余可售天数', f.f(r.remain, 1), '天', '按当前温度续放的余量 · 标称 ' + c.shelfLife + ' 天', r.remain < c.shelfLife * 0.5 ? 'warn' : 'good', true) +
      C.kpi('品质指数 F', f.f(r.F * 100, 1), '%', '当前温控 ' + f.f(s.T, 1) + '℃', r.F < 0.85 ? 'warn' : 'good') +
      C.kpi('预计报损率', f.f(r.wasteRate * 100, 1), '%', '品质衰减 ' + f.f(r.lossRate * 100, 1) + '% · ¥' + f.n(r.lossMoney), r.wasteRate > 0.08 ? 'bad' : '') +
      C.kpi('单件冷链成本', '¥' + f.f(r.unitCost, 2), '/件', '含运输·制冷·货损') +
      C.kpi('本批装载量', f.n(r.units), c.unit, '装载率 ' + s.load + '%');
  }

  function m01Quality(c, s) {
    const pts = 15;
    const labels = [], cur = [], ideal = [];
    for (let i = 0; i < pts; i++) {
      const h = (s.hours * i) / (pts - 1);
      labels.push(i === 0 ? '0h' : f.f(h, 0) + 'h');
      cur.push(clamp(1 - (h / 24) * C.qualityFactor(c, s.T) / c.shelfLife, 0, 1) * 100);
      ideal.push(clamp(1 - (h / 24) / c.shelfLife, 0, 1) * 100);
    }
    const mark = pts - 1;
    return C.lineChart({
      labels: labels, yMin: 0, yMax: 100, height: 244, unit: '%', tipDigits: 1, markIndex: mark, markLabel: '交付',
      series: [
        { name: '理想温控', color: '#9fc3cd', data: ideal, dash: '4 4', dots: false, width: 1.6 },
        { name: '当前温控', color: c.accent, data: cur, area: true, width: 2.2 }
      ]
    }) + C.legend([{ color: c.accent, label: '当前温控 ' + f.f(s.T, 1) + '℃' }, { color: '#9fc3cd', label: '理想温控 ' + c.ideal + '℃' }]) +
      '<div class="chart-note">品质指数按线性累积衰减计算，温度偏离通过 Q10 系数放大时间效应。</div>';
  }

  function m01Shelf(c, s) {
    const lo = Math.round((c.tempMin - 3) * 2) / 2;
    const hi = Math.round((c.tempMax + 6) * 2) / 2;
    const labels = [], data = [];
    for (let i = 0; i <= 10; i++) {
      const t = lo + (hi - lo) * i / 10;
      labels.push(f.f(t, 1) + '℃');
      data.push(c.shelfLife / C.qualityFactor(c, t));
    }
    return C.lineChart({
      labels: labels, height: 210, width: 370, unit: ' 天', tipDigits: 1, color: '#0e7490',
      series: [{ name: '剩余货架期', color: '#0f9f7a', data: data, area: true, width: 2 }],
      yFmt: v => v >= 10 ? v.toFixed(0) : v.toFixed(1)
    }) + '<div class="chart-note">口径：假设货品从<b>满品质</b>出发、全程恒定该温度时的货架期（L₀/θ）。而上KPI“剩余可售天数”是已消耗部分时间后的余量，两者基准不同，不可直接比较。</div>';
  }

  function m01Cost(c, s, r) {
    const items = [
      { label: '运输', value: r.transport, color: '#0e7490' },
      { label: '制冷能耗', value: r.energy, color: '#22b8cf' },
      { label: '装卸管理', value: r.handling, color: '#7c6cf0' },
      { label: '品质货损', value: r.lossMoney, color: '#e2556b' }
    ];
    return C.donut({
      items: items, size: 168, stroke: 17, centerValue: '¥' + f.wan(r.total),
      centerLabel: '本批总成本', unit: '¥'
    }) + '<div class="chart-note">货损往往比运费更贵——这正是冷链投资的价值所在。</div>';
  }

  function m01Sens(c, s) {
    const base = m01Calc(c, s).unitCost;
    const cases = [
      { label: '温度 +1℃', p: Object.assign({}, s, { T: s.T + 1 }) },
      { label: '时长 +20%', p: Object.assign({}, s, { hours: s.hours * 1.2 }) },
      { label: '距离 +15%', p: Object.assign({}, s, { dist: s.dist * 1.15 }) },
      { label: '环境 +3℃', p: Object.assign({}, s, { amb: s.amb + 3 }) },
      { label: '装载率 −10pp', p: Object.assign({}, s, { load: Math.max(40, s.load - 10) }) }
    ];
    const rows = cases.map(function (x) {
      const v = m01Calc(c, x.p).unitCost;
      return { label: x.label, delta: (v - base) / base, color: v >= base ? '#e2556b' : '#0f9f7a', display: (v >= base ? '+' : '') + f.f((v - base) / base * 100, 1) + '%' };
    });
    const maxAbs = Math.max.apply(null, rows.map(r => Math.abs(r.delta))) || 0.01;
    let html = '<div style="display:flex;flex-direction:column;gap:10px">';
    rows.forEach(function (r) {
      const w = Math.abs(r.delta) / maxAbs * 100;
      html += '<div><div style="display:flex;justify-content:space-between;font-size:10.5px;color:#3c5766;margin-bottom:3px">' +
        '<span>' + r.label + '</span><b class="mono" style="font-size:10.5px;color:' + r.color + '">' + r.display + '</b></div>' +
        '<div style="height:6px;border-radius:4px;background:#eef4f6;position:relative">' +
        '<div style="position:absolute;height:100%;width:' + Math.max(2, w) + '%;border-radius:4px;background:' + r.color + ';opacity:.75"></div></div></div>';
    });
    html += '</div><div class="chart-note">单件冷链成本对参数的弹性（其余变量保持不变）。</div>';
    return html;
  }

  function m01Formula(c, s, r) {
    return '<div class="formula">' +
      '<span class="c">// 温度敏感系数：Q10 模型</span><br>' +
      '&theta; = Q<sub>10</sub><sup>(T &minus; T*) / 10</sup> = ' + c.q10 + '<sup>(' + f.f(s.T, 1) + ' &minus; ' + c.ideal + ')/10</sup> = <span class="k">' + f.f(r.theta, 3) + '</span><br><br>' +
      '<span class="c">// 有效时间消耗与品质指数</span><br>' +
      'D<sub>eff</sub> = (h / 24) &middot; &theta; = ' + f.f(s.hours, 0) + '/24 &times; ' + f.f(r.theta, 3) + ' = <span class="k">' + f.f((s.hours / 24) * r.theta, 2) + ' 天</span><br>' +
      'F = 1 &minus; D<sub>eff</sub> / L<sub>0</sub> = <span class="v">' + f.f(r.F, 3) + '</span> &nbsp;&rarr;&nbsp; L<sub>remain</sub> = ' + f.f(r.remain, 2) + ' 天<br>' +
      '<span class="c">// 可售价值折损（品质衰减中约 35% 转为报损）</span><br>' +
      'W = (1 &minus; F) &times; 0.35 = <span class="k">' + f.f(r.wasteRate * 100, 1) + '%</span><br><br>' +
      '<span class="c">// 单件冷链成本</span><br>' +
      'C<sub>unit</sub> = (&Sigma; C<sub>trans</sub>, C<sub>cold</sub>, C<sub>handling</sub>, C<sub>loss</sub>) / Q<br>' +
      '= (¥' + f.n(r.transport) + ' + ' + f.n(r.energy) + ' + ' + f.n(r.handling) + ' + ' + f.n(r.lossMoney) + ') / ' + f.n(r.units) + ' = <span class="k">¥' + f.f(r.unitCost, 2) + '</span>' +
      '</div>' +
      '<div class="callout" style="margin-top:10px">同一条代数链可以解释三件事：<b>温度每升 1℃</b>，货架期按 Q10 指数缩短；<b>时间</b>与温度是乘性关系；<b>货损成本</b>会随品质指数下降非线性放大。</div>';
  }

  function m01Summary(c, s, r) {
    return '<div class="metric-row"><span>Q10 温度系数</span><b>' + c.q10 + '</b></div>' +
      '<div class="metric-row"><span>有效时间消耗</span><b>' + f.f((s.hours / 24) * r.theta, 2) + ' 天</b></div>' +
      '<div class="metric-row"><span>交付品质指数</span><b>' + f.f(r.F * 100, 1) + '%</b></div>' +
      '<div class="metric-row"><span>损耗金额</span><b style="color:#c2405a">¥' + f.n(r.lossMoney) + '</b></div>' +
      '<div class="metric-row"><span>本批总成本</span><b>¥' + f.n(r.total) + '</b></div>';
  }

  M.m01 = {
    render() {
      const c = C.getCase();
      const s = C.mstate('m01', {});
      if (s.caseId !== c.id) {
        s.caseId = c.id;
        s.T = Math.round((c.ideal + 1) * 2) / 2;
        s.hours = 24; s.dist = 320; s.load = 82; s.amb = c.ambient;
      }
      const tMin = Math.round((c.tempMin - 3) * 2) / 2;
      const tMax = Math.round((c.tempMax + 6) * 2) / 2;
      s.T = clamp(s.T, tMin, tMax);
      const r = m01Calc(c, s);

      return '<div class="kpis" id="m01-kpis" style="margin-bottom:14px">' + m01KPIs(c, s, r) + '</div>' +
        '<div class="grid">' +
        C.panel({
          title: '参数调节台', sub: '拖动滑块，实时观察代数模型的响应', cls: 'span-3 accent',
          right: '<span class="badge info">' + c.tag + '</span>',
          body:
            '<div class="chips" id="m01-presets" style="margin-bottom:12px">' +
            ['标准方案', '高温装卸', '长途干线', '理想温控'].map((p, i) => '<button class="chip' + (i === 0 ? ' on' : '') + '" data-preset="' + p + '">' + p + '</button>').join('') + '</div>' +
            C.slider({ key: 'T', label: '设定温度 T', min: tMin, max: tMax, step: 0.5, value: s.T, display: f.f(s.T, 1) + ' ℃', minLabel: tMin + '℃', maxLabel: tMax + '℃' }) +
            C.slider({ key: 'hours', label: '运输 / 在库时长 h', min: 2, max: 96, step: 2, value: s.hours, display: s.hours + ' h', minLabel: '2h', maxLabel: '96h' }) +
            C.slider({ key: 'dist', label: '运输距离 d', min: 20, max: 1200, step: 10, value: s.dist, display: s.dist + ' km', minLabel: '20km', maxLabel: '1200km' }) +
            C.slider({ key: 'amb', label: '环境温度 T_amb', min: 5, max: 42, step: 1, value: s.amb, display: s.amb + ' ℃', minLabel: '5℃', maxLabel: '42℃' }) +
            C.slider({ key: 'load', label: '装载率 ρ', min: 40, max: 100, step: 1, value: s.load, display: s.load + ' %', minLabel: '40%', maxLabel: '100%' }) +
            '<div class="callout" style="margin-top:12px">基准参数：货架期 <b>' + c.shelfLife + ' 天</b>、Q10 <b>' + c.q10 + '</b>、货值 <b>¥' + f.n(c.value) + '/' + c.unit + '</b>。</div>'
        }) +
        C.panel({ cls: 'span-6', title: '品质衰减曲线', sub: '交付时点的品质指数决定可售天数与损耗', right: '<span class="badge neutral">F ∈ [0,1]</span>', body: '<div id="m01-qc">' + m01Quality(c, s) + '</div>' }) +
        C.panel({ cls: 'span-3', title: '成本结构', sub: '运输 / 制冷 / 装卸 / 货损', body: '<div id="m01-cost">' + m01Cost(c, s, r) + '</div>' }) +
        C.panel({ cls: 'span-4', title: '温度—货架期关系', sub: '固定 Q10 下的敏感性曲线', body: '<div id="m01-shelf">' + m01Shelf(c, s) + '</div>' }) +
        C.panel({ cls: 'span-4', title: '参数敏感性', sub: '单件成本相对基准的变化幅度', body: '<div id="m01-sens">' + m01Sens(c, s) + '</div>' }) +
        C.panel({ cls: 'span-4', title: '模型推导与代入', sub: '每一步都可核对', body: '<div id="m01-formula">' + m01Formula(c, s, r) + '</div>' }) +
        C.panel({
          cls: 'span-12', title: '本批实验读数', sub: '交付节点上的关键结果一览',
          body: '<div class="grid" style="gap:18px"><div class="span-6"><div id="m01-summary">' + m01Summary(c, s, r) + '</div></div>' +
            '<div class="span-6"><div class="callout"><b>实验建议：</b>先固定距离与时长，只调温度，观察剩余货架期的变化；再把温度调到最优，增加运输时长，比较两个变量的边际影响差异。这是理解冷链“温度 × 时间”乘性效应的最快路径。</div>' +
            '<div class="btn-row mt12"><a class="btn ghost sm" href="#m04">去温度监测验证 →</a><a class="btn ghost sm" href="#m06">查看保鲜期模型 →</a></div></div></div>'
        }) +
        '</div>';
    },
    mount(root) {
      const c = C.getCase();
      const s = C.mstate('m01', {});
      const update = function () {
        const r = m01Calc(c, s);
        root.querySelector('#m01-kpis').innerHTML = m01KPIs(c, s, r);
        root.querySelector('#m01-qc').innerHTML = m01Quality(c, s);
        root.querySelector('#m01-cost').innerHTML = m01Cost(c, s, r);
        root.querySelector('#m01-shelf').innerHTML = m01Shelf(c, s);
        root.querySelector('#m01-sens').innerHTML = m01Sens(c, s);
        root.querySelector('#m01-formula').innerHTML = m01Formula(c, s, r);
        root.querySelector('#m01-summary').innerHTML = m01Summary(c, s, r);
        C.setOut(root, 'T', f.f(s.T, 1) + ' ℃');
        C.setOut(root, 'hours', s.hours + ' h');
        C.setOut(root, 'dist', s.dist + ' km');
        C.setOut(root, 'amb', s.amb + ' ℃');
        C.setOut(root, 'load', s.load + ' %');
      };
      C.bindRange(root, function (k, v) { s[k] = v; update(); });
      root.querySelector('#m01-presets').addEventListener('click', function (e) {
        const b = e.target.closest('[data-preset]'); if (!b) return;
        const p = b.dataset.preset;
        if (p === '标准方案') { s.T = Math.round((c.ideal + 1) * 2) / 2; s.hours = 24; s.dist = 320; s.load = 82; s.amb = c.ambient; }
        if (p === '高温装卸') { s.T = Math.round((c.tempMax + 2) * 2) / 2; s.hours = 18; s.dist = 180; s.load = 70; s.amb = c.ambient + 4; }
        if (p === '长途干线') { s.T = Math.round((c.ideal + 1.5) * 2) / 2; s.hours = 48; s.dist = 900; s.load = 92; s.amb = c.ambient; }
        if (p === '理想温控') { s.T = c.ideal; s.hours = 12; s.dist = 100; s.load = 90; s.amb = c.ambient; }
        C.qsa('[data-preset]', root).forEach(x => x.classList.toggle('on', x === b));
        C.reRender(true);
      });
    }
  };

  /* ============================================================
     02 六大实战案例库
     ============================================================ */
  M.m02 = {
    render() {
      const s = C.mstate('m02', { filter: '全部', preview: C.state.caseId });
      const tags = ['全部'].concat(C.CASES.map(c => c.tag));
      const active = C.getCase();
      const avgShelf = C.CASES.reduce((a, c) => a + c.shelfLife, 0) / C.CASES.length;
      const avgValue = C.CASES.reduce((a, c) => a + c.value, 0) / C.CASES.length;

      const cards = C.CASES.filter(c => s.filter === '全部' || c.tag === s.filter).map(function (c) {
        const isLoaded = c.id === C.state.caseId;
        return '<article class="case-card' + (isLoaded ? ' loaded' : '') + (s.preview === c.id ? ' preview' : '') + '" data-case="' + c.id + '" style="--accent:' + c.accent + ';--accent2:' + c.accent2 + '">' +
          '<div class="cc-top"><span class="cc-id mono">' + c.id + '</span>' +
          (isLoaded ? '<span class="badge ok"><i class="bdot"></i>当前载入</span>' : '<span class="badge neutral">' + c.tag + '</span>') + '</div>' +
          '<h3 class="cc-title">' + c.name + '</h3>' +
          '<p class="cc-prod">' + c.product + ' · ' + c.unit + '</p>' +
          '<div class="cc-spark">' + C.spark(c.monthly, c.accent, 150, 34) + '<span>12 期货量趋势</span></div>' +
          '<div class="cc-metrics">' +
          '<div><span>日均货量</span><b>' + f.n(c.dailyVolume) + '</b></div>' +
          '<div><span>温区</span><b>' + c.tempMin + '~' + c.tempMax + '℃</b></div>' +
          '<div><span>货架期</span><b>' + c.shelfLife + '天</b></div>' +
          '<div><span>货值</span><b>¥' + f.n(c.value) + '</b></div>' +
          '</div>' +
          '<div class="tag-list" style="margin-top:9px">' + c.tags.map(t => '<span class="tag">' + t + '</span>').join('') + '</div>' +
          '<div class="cc-foot"><button class="btn ' + (isLoaded ? 'soft' : 'primary') + ' sm" data-load="' + c.id + '">' + (isLoaded ? '重新载入' : '载入实验台') + '</button>' +
          '<span class="tiny muted">Q10 ' + c.q10 + ' · 风险 ' + Math.round(c.risk * 100) + '</span></div>' +
          '</article>';
      }).join('');

      return '<div id="m02-root">' +
        '<div class="kpis" style="margin-bottom:14px">' +
        C.kpi('案例总数', '6', '个', '覆盖温度敏感型行业') +
        C.kpi('平均货架期', f.f(avgShelf, 0), '天', '从短保果蔬到冷冻食品') +
        C.kpi('平均单件货值', '¥' + f.n(avgValue), '', '医药案例拉高整体货值') +
        C.kpi('当前案例', active.short, '', active.tempMin + '~' + active.tempMax + '℃ · ' + active.region, 'good') +
        C.kpi('温区跨度', '−22 ~ 8', '℃', '冷藏 / 冷冻 / 恒温三大区间') +
        '</div>' +
        '<div class="grid">' +
        '<div class="span-12"><div class="spread" style="margin-bottom:10px"><div class="chips" id="m02-filter">' +
        tags.map(t => '<button class="chip' + (t === s.filter ? ' on' : '') + '" data-tag="' + t + '">' + (t === s.filter ? '<span class="tick">✓</span>' : '') + t + '</button>').join('') +
        '</div><span class="tiny muted">点击卡片预览，点击按钮载入实验台</span></div>' +
        '<div class="case-grid">' + cards + '</div></div>' +
        '<div class="span-6">' + C.panel({
          title: '案例要点 · <span id="m02-previewTitle">' + (C.getCaseById(s.preview) || active).short + '</span>',
          sub: '载入后，全站上下文（温区、货量、货值）立即切换', cls: 'accent',
          body: '<div id="m02-detail">' + m02Detail(C.getCaseById(s.preview) || active) + '</div>'
        }) + '</div>' +
        '<div class="span-6">' + C.panel({
          title: '案例横向对比', sub: '同样的代数模型，不同行业的敏感度差异',
          body: '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>案例</th><th>温区</th><th>货架期</th><th>Q10</th><th>日均货量</th><th>货值</th><th>风险</th></tr></thead><tbody>' +
            C.CASES.map(function (c) {
              return '<tr data-row="' + c.id + '" style="cursor:pointer">' +
                '<td class="strong"><span style="display:inline-block;width:6px;height:6px;border-radius:50%;background:' + c.accent + ';margin-right:5px"></span>' + c.short + '</td>' +
                '<td class="num">' + c.tempMin + '~' + c.tempMax + '℃</td><td class="num">' + c.shelfLife + ' 天</td>' +
                '<td class="num">' + c.q10 + '</td><td class="num">' + f.n(c.dailyVolume) + '</td><td class="num">¥' + f.n(c.value) + '</td>' +
                '<td><div class="mini-bar"><i style="width:' + (c.risk * 100) + '%;background:' + (c.risk > 0.6 ? '#e2556b' : c.risk > 0.45 ? '#e8952f' : '#0f9f7a') + '"></i></div></td></tr>';
            }).join('') + '</tbody></table></div><div class="chart-note">风险指数由温区宽度、货架期、货值与历史断链事件综合计算。</div>'
        }) + '</div>' +
        '</div></div>';
    },
    mount(root) {
      const s = C.mstate('m02', {});
      const load = function (id) {
        C.state.caseId = id;
        const sel = document.getElementById('caseSelect');
        if (sel) sel.value = id;
        C.toast('已载入 ' + id + ' · ' + C.getCaseById(id).short);
        C.reRender();
      };
      root.querySelector('#m02-root').addEventListener('click', function (e) {
        const loadBtn = e.target.closest('[data-load]');
        if (loadBtn) { load(loadBtn.dataset.load); return; }
        const card = e.target.closest('[data-case]');
        if (card) {
          s.preview = card.dataset.case;
          C.qsa('.case-card', root).forEach(x => x.classList.toggle('preview', x.dataset.case === s.preview));
          root.querySelector('#m02-detail').innerHTML = m02Detail(C.getCaseById(s.preview));
          root.querySelector('#m02-previewTitle').textContent = C.getCaseById(s.preview).short;
          return;
        }
        const chip = e.target.closest('[data-tag]');
        if (chip) {
          s.filter = chip.dataset.tag;
          C.reRender(true);
          return;
        }
        const row = e.target.closest('[data-row]');
        if (row) {
          s.preview = row.dataset.row;
          C.qsa('.case-card', root).forEach(x => x.classList.toggle('preview', x.dataset.case === s.preview));
          root.querySelector('#m02-detail').innerHTML = m02Detail(C.getCaseById(s.preview));
          root.querySelector('#m02-previewTitle').textContent = C.getCaseById(s.preview).short;
        }
      });
    }
  };

  function m02Detail(c) {
    return '<div class="row" style="gap:8px;margin-bottom:8px">' +
      '<span class="badge info">' + c.tag + '</span><span class="badge neutral">' + c.region + '</span><span class="badge neutral">' + c.origin + ' → ' + c.dc + '</span></div>' +
      '<p style="font-size:11.5px;color:#3c5766;line-height:1.75">' + c.challenge + '</p>' +
      '<div class="metric-row"><span>温区 / 理想温度</span><b>' + c.tempMin + '~' + c.tempMax + '℃ / ' + c.ideal + '℃</b></div>' +
      '<div class="metric-row"><span>货架期 / Q10</span><b>' + c.shelfLife + ' 天 / ' + c.q10 + '</b></div>' +
      '<div class="metric-row"><span>日均货量</span><b>' + f.n(c.dailyVolume) + ' ' + c.unit + '</b></div>' +
      '<div class="metric-row"><span>终端门店 / 车辆</span><b>' + c.stores + ' 家 / ' + c.vehicles + ' 辆</b></div>' +
      '<div class="metric-row"><span>单件货值 / 成本</span><b>¥' + f.n(c.value) + ' / ¥' + f.n(c.cost) + '</b></div>' +
      '<div class="btn-row mt12"><button class="btn primary sm" data-load="' + c.id + '">载入该案例</button>' +
      '<a class="btn ghost sm" href="#m04">温度档案 →</a><a class="btn ghost sm" href="#m08">成本测算 →</a></div>';
  }

  /* ============================================================
     03 冷链网络设计
     ============================================================ */
  const SITE_COLORS = { SH: '#0e7490', BJ: '#2563eb', GZ: '#0f9f7a', CD: '#7c6cf0', WH: '#e8952f', XA: '#e2556b' };

  function comboK(arr, k) {
    const out = [];
    (function rec(start, cur) {
      if (cur.length === k) { out.push(cur.slice()); return; }
      for (let i = start; i < arr.length; i++) { cur.push(arr[i]); rec(i + 1, cur); cur.pop(); }
    })(0, []);
    return out;
  }

  function m03Solve(c, selected, radius, region) {
    const sites = C.SITES.filter(s => selected.indexOf(s.id) >= 0);
    const pts = C.DEMAND.filter(p => !region || p.region === region).map(p => Object.assign({}, p, { d: p.demand * (0.75 + c.dailyVolume / 9000) }));
    if (!sites.length || !pts.length) return { sites: sites, pts: pts, ok: false, fixed: 0, transport: 0, energy: 0, total: 0, coverage: 0, service: 0, co2: 0, avgDist: 0, links: [], loads: {} };
    const loads = {}; sites.forEach(s => loads[s.id] = 0);
    let tCost = 0, cov = 0, dSum = 0, dWeight = 0, tonkm = 0;
    const links = [];
    pts.forEach(function (p) {
      let best = null, bd = Infinity;
      sites.forEach(function (s) {
        const d = C.haversine(p, s);
        if (d < bd) { bd = d; best = s; }
      });
      loads[best.id] += p.d;
      const annual = p.d * bd * 2 * 0.075 * 365;
      tCost += annual;
      if (bd <= radius) cov += p.d;
      dSum += bd * p.d; dWeight += p.d;
      tonkm += p.d * bd * 2 * 365;
      links.push({ from: best.id, to: p.city, dist: bd, demand: p.d });
    });
    let capScore = 0, capWeight = 0;
    sites.forEach(function (s) {
      const load = loads[s.id];
      const sc = Math.min(1, s.cap / Math.max(1, load));
      capScore += sc * load; capWeight += load;
    });
    const fixed = sites.reduce((a, s) => a + s.fixed, 0) * 10000;
    const energy = Object.keys(loads).reduce((a, id) => a + loads[id] * 0.85 * 10000, 0);
    const total = fixed + tCost + energy;
    const coverage = dWeight > 0 ? cov / dWeight : 0;
    const service = coverage * 0.62 + (capWeight > 0 ? capScore / capWeight : 0) * 0.38;
    const co2 = (tonkm * 0.105 + energy / 10000 * 0.62 * 1000) / 1000;
    return {
      ok: true, sites: sites, pts: pts, loads: loads, fixed: fixed, transport: tCost, energy: energy,
      total: total, coverage: coverage, service: service, co2: co2, avgDist: dWeight > 0 ? dSum / dWeight : 0, links: links
    };
  }

  function m03BestCurve(c, region, radius) {
    const ids = C.SITES.map(s => s.id);
    const out = [];
    for (let k = 1; k <= 6; k++) {
      const combos = comboK(ids, k);
      let best = Infinity;
      combos.forEach(function (cb) {
        const r = m03Solve(c, cb, radius, region);
        if (r.ok) best = Math.min(best, r.total);
      });
      out.push(best === Infinity ? 0 : best / 10000);
    }
    return out;
  }

  function m03Map(c, sol, selected, radius) {
    const W = 690, H = 390, P = 24;
    const px = lon => P + C.project(lon, 0).x * (W - 2 * P);
    const py = lat => P + C.project(0, lat).y * (H - 2 * P);
    // 服务半径 km → 像素（按纬度方向近似换算，1°纬度≈111km）
    const degPx = Math.abs(py(30) - py(31));
    const rr = (radius || 320) / 111 * degPx;
    let out = '<svg viewBox="0 0 ' + W + ' ' + H + '" class="chart" style="min-height:300px">';
    out += '<defs><pattern id="mgrid" width="34" height="34" patternUnits="userSpaceOnUse"><path d="M34 0H0V34" fill="none" stroke="#eef5f7" stroke-width="1"/></pattern></defs>';
    out += '<rect x="' + P + '" y="' + P + '" width="' + (W - 2 * P) + '" height="' + (H - 2 * P) + '" rx="12" fill="#fbfdfe" stroke="#edf4f6"/>';
    out += '<rect x="' + P + '" y="' + P + '" width="' + (W - 2 * P) + '" height="' + (H - 2 * P) + '" rx="12" fill="url(#mgrid)"/>';
    [['华北', 116.5, 40.2], ['华东', 119.2, 31.6], ['华南', 113.4, 23.6], ['西部', 103.2, 32.2]].forEach(function (r) {
      out += '<text x="' + px(r[1]) + '" y="' + py(r[2]) + '" font-size="22" font-weight="700" fill="#eaf2f5" text-anchor="middle" letter-spacing="3">' + r[0] + '</text>';
    });
    // links
    sol.links.forEach(function (l) {
      const site = C.SITES.filter(s => s.id === l.from)[0];
      const p = C.DEMAND.filter(d => d.city === l.to)[0];
      if (!site || !p) return;
      out += '<line x1="' + px(site.lon) + '" y1="' + py(site.lat) + '" x2="' + px(p.lon) + '" y2="' + py(p.lat) + '" stroke="' + (SITE_COLORS[l.from] || '#0e7490') + '" stroke-width="1" opacity="' + (l.dist > 1400 ? 0.18 : 0.34) + '"/>';
    });
    // origins → nearest site
    const wantProduct = c.tag === '乳制品' ? '乳品' : c.tag === '医药疫苗' ? '生物制品' : c.tag === '水产品' ? '水产' : c.tag === '果蔬' ? '果蔬' : c.tag === '冷冻食品' ? '速冻' : '蔬菜';
    const origin = C.ORIGINS.filter(o => o.product === wantProduct)[0] || C.ORIGINS[0];
    if (sol.sites.length) {
      let best = null, bd = Infinity;
      sol.sites.forEach(s => { const d = C.haversine(origin, s); if (d < bd) { bd = d; best = s; } });
      if (best) {
        out += '<line x1="' + px(origin.lon) + '" y1="' + py(origin.lat) + '" x2="' + px(best.lon) + '" y2="' + py(best.lat) + '" stroke="#0f9f7a" stroke-width="1.5" stroke-dasharray="4 4" opacity=".6"/>';
      }
    }
    // demand
    sol.pts.forEach(function (p) {
      const link = sol.links.filter(l => l.to === p.city)[0];
      const color = link ? SITE_COLORS[link.from] : '#9aafb9';
      const r = 3 + Math.sqrt(p.d) * 0.42;
      out += '<circle class="hit" cx="' + px(p.lon) + '" cy="' + py(p.lat) + '" r="' + r.toFixed(1) + '" fill="' + color + '" opacity=".22" data-tip="' + C.esc('<b>' + p.city + '</b><br>需求 ' + f.f(p.d, 0) + ' 吨/日<br>归属 ' + (link ? link.from : '未分配') + ' · ' + f.f(link ? link.dist : 0, 0) + ' km') + '"/>';
      out += '<circle cx="' + px(p.lon) + '" cy="' + py(p.lat) + '" r="2" fill="' + color + '"/>';
    });
    // sites
    sol.sites.forEach(function (s) {
      const x = px(s.lon), y = py(s.lat), col = SITE_COLORS[s.id];
      out += '<circle cx="' + x + '" cy="' + y + '" r="' + rr.toFixed(1) + '" fill="' + col + '" opacity=".05" stroke="' + col + '" stroke-opacity=".18" stroke-dasharray="3 3"/>';
      out += '<circle cx="' + x + '" cy="' + y + '" r="11" fill="' + col + '" opacity=".12"/>';
      out += '<rect x="' + (x - 5) + '" y="' + (y - 5) + '" width="10" height="10" rx="2.5" fill="#fff" stroke="' + col + '" stroke-width="2.5" transform="rotate(45 ' + x + ' ' + y + ')"/>';
      out += '<text x="' + (x + 12) + '" y="' + (y + 3) + '" font-size="9.5" font-weight="600" fill="#3c5766">' + s.city + '</text>';
    });
    // origins
    if (origin) {
      const x = px(origin.lon), y = py(origin.lat);
      out += '<polygon points="' + x + ',' + (y - 6) + ' ' + (x + 6) + ',' + (y + 5) + ' ' + (x - 6) + ',' + (y + 5) + '" fill="#0f9f7a"/>';
      out += '<text x="' + (x + 9) + '" y="' + (y - 7) + '" font-size="9" fill="#0b7a5d" font-weight="600">' + origin.city + ' 产地</text>';
    }
    out += '</svg>';
    return out + '<div class="map-legend">' +
      '<span><i style="background:#0f9f7a;clip-path:polygon(50% 0,100% 100%,0 100%)"></i>产地</span>' +
      '<span><i style="background:#0e7490;transform:rotate(45deg);border-radius:2px"></i>启用冷库 / DC</span>' +
      '<span><i style="background:#9aafb9;border-radius:50%"></i>需求点（大小 = 货量）</span>' +
      '<span><i style="background:#0e7490;opacity:.35"></i>服务指派</span></div>';
  }

  M.m03 = {
    render() {
      const c = C.getCase();
      const s = C.mstate('m03', { selected: ['SH', 'BJ', 'GZ'], radius: 320 });
      s.selected = s.selected.filter(id => C.SITES.some(x => x.id === id));
      if (!s.selected.length) s.selected = ['SH'];
      const region = C.activeRegion();
      const sol = m03Solve(c, s.selected, s.radius, region);
      const best = m03BestCurve(c, region, s.radius);
      const optimal = best.indexOf(Math.min.apply(null, best)) + 1;

      return '<div class="kpis" style="margin-bottom:14px">' +
        C.kpi('年物流总成本', '¥' + f.n(sol.total / 10000), '万', '固定 + 运输 + 能耗') +
        C.kpi('加权平均距离', f.f(sol.avgDist, 0), 'km', '需求点到归属冷库', sol.avgDist > 900 ? 'warn' : '') +
        C.kpi('服务半径覆盖', f.f(sol.coverage * 100, 1), '%', '半径 ' + s.radius + ' km 内', sol.coverage < 0.7 ? 'warn' : 'good') +
        C.kpi('综合服务水平', f.f(sol.service * 100, 1), '%', '目标 ' + (C.state.service * 100) + '%', sol.service < C.state.service ? 'bad' : 'good', true) +
        C.kpi('碳排放', f.n(sol.co2), '吨/年', '运输 + 制冷能耗') +
        C.kpi('启用冷库', s.selected.length, '个', '候选 ' + C.SITES.length + ' 个') +
        '</div>' +
        '<div class="grid">' +
        C.panel({
          cls: 'span-8', title: '网络布局示意', sub: '产地 → 冷库 / 配送中心 → 需求点，连线表示当前指派关系',
          right: '<span class="badge info">' + (region ? region + ' 区域' : '全国网络') + '</span>',
          body: m03Map(c, sol, s.selected, s.radius)
        }) +
        C.panel({
          cls: 'span-4', title: '设计与约束', sub: '勾选候选冷库，调整服务半径', cls2: '',
          body:
            '<div class="ctrl"><div class="ctrl-head"><label>候选冷库 / 配送中心</label><span class="val">' + s.selected.length + ' / 6</span></div>' +
            '<div class="chips" id="m03-sites">' + C.SITES.map(function (x) {
              const on = s.selected.indexOf(x.id) >= 0;
              return '<button class="chip' + (on ? ' on' : '') + '" data-site="' + x.id + '">' + (on ? '<span class="tick">✓</span>' : '') + x.city + '</button>';
            }).join('') + '</div>' +
            '<div class="chart-note">点击切换启用状态，系统自动重新指派需求点并重算成本。</div></div>' +
            C.slider({ key: 'radius', label: '服务半径 R', min: 150, max: 600, step: 10, value: s.radius, display: s.radius + ' km', minLabel: '150km', maxLabel: '600km' }) +
            '<div class="hr"></div>' +
            '<div class="metric-row"><span>固定投入</span><b>¥' + f.n(sol.fixed / 10000) + ' 万/年</b></div>' +
            '<div class="metric-row"><span>运输成本</span><b>¥' + f.n(sol.transport / 10000) + ' 万/年</b></div>' +
            '<div class="metric-row"><span>制冷能耗</span><b>¥' + f.n(sol.energy / 10000) + ' 万/年</b></div>' +
            '<div class="metric-row"><span>最优站点数</span><b>' + optimal + ' 个</b></div>' +
            '<div class="callout mt12">当前启用 <b>' + s.selected.length + ' 个</b>冷库，' + (s.selected.length === optimal ? '已接近成本最优区间。' : '与最优站点数相差 <b>' + Math.abs(s.selected.length - optimal) + ' 个</b>，可继续比较。') + '</div>'
        }) +
        C.panel({
          cls: 'span-5', title: '成本—站点数曲线', sub: '枚举全部组合，取每个站点数下的最小年成本',
          body: '<div id="m03-curve">' + m03Curve(best, optimal, s.selected.length) + '</div>' +
            '<div class="chart-note">曲线呈 U 形：站点增加会抬高固定投入，但压缩干线距离与配送成本。</div>'
        }) +
        C.panel({
          cls: 'span-7', title: '候选节点评估', sub: '装载率与服务覆盖', body: m03Table(sol, s.selected)
        }) +
        '</div>';
    },
    mount(root) {
      const c = C.getCase();
      const s = C.mstate('m03', {});
      root.querySelector('#m03-sites').addEventListener('click', function (e) {
        const b = e.target.closest('[data-site]'); if (!b) return;
        const id = b.dataset.site;
        const i = s.selected.indexOf(id);
        if (i >= 0) { if (s.selected.length <= 1) { C.toast('至少保留一个冷库节点', 'warn'); return; } s.selected.splice(i, 1); }
        else s.selected.push(id);
        C.reRender(true);
      });
      C.bindRangeCommit(root, function (k, v) { s[k] = v; C.reRender(true); });
    }
  };

  function m03Curve(best, optimal, current) {
    const labels = best.map((_, i) => (i + 1) + ' 库');
    return C.barChart({
      labels: labels, height: 218, width: 430, unit: ' 万元',
      series: [{ name: '最优年成本', color: '#22b8cf', data: best }]
    }) + '<div class="chart-note">最优站点数：<b>' + optimal + ' 个</b>（¥' + f.f(Math.min.apply(null, best), 0) + ' 万/年）；当前启用 <b>' + current + ' 个</b>。</div>';
  }

  function m03Table(sol, selected) {
    if (!sol.ok) return '<div class="empty">请至少启用一个冷库节点</div>';
    return '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>节点</th><th>区域</th><th>固定成本</th><th>容量</th><th>承载货量</th><th>装载率</th><th>状态</th></tr></thead><tbody>' +
      C.SITES.map(function (s) {
        const on = selected.indexOf(s.id) >= 0;
        const load = sol.loads[s.id] || 0;
        const util = Math.min(1.2, load / s.cap);
        return '<tr style="opacity:' + (on ? 1 : 0.55) + '"><td class="strong">' + s.city + '</td><td>' + s.region + '</td>' +
          '<td class="num">¥' + s.fixed + ' 万</td><td class="num">' + s.cap + ' 吨/日</td><td class="num">' + f.f(load, 0) + ' 吨/日</td>' +
          '<td><div class="row" style="gap:5px"><div class="mini-bar" style="flex:1"><i style="width:' + Math.min(100, util * 100) + '%;background:' + (util > 1 ? '#e2556b' : util > 0.85 ? '#e8952f' : '#0f9f7a') + '"></i></div><span class="tiny mono">' + f.f(util * 100, 0) + '%</span></div></td>' +
          '<td>' + (on ? '<span class="badge ok">已启用</span>' : '<span class="badge neutral">候选</span>') + '</td></tr>';
      }).join('') + '</tbody></table></div>' +
      '<div class="chart-note">装载率超过 100% 表示容量不足，需要扩建冷库或改由邻近节点分担。</div>';
  }

  /* ============================================================
     04 温度监测与预警
     ============================================================ */
  const SENSOR_COLORS = ['#0e7490', '#22b8cf', '#e8952f', '#7c6cf0'];

  function m04Alerts(c, sensors, upper, lower, minDur) {
    const range = upper - lower;
    const out = [];
    // 构造 alert 时一次性补全所有派生属性，避免依赖后续遍历补值（消除类型耦合）
    const make = function (se, si, type, start, end, peak, jump) {
      return {
        type: type, start: start, end: end, peak: peak, jump: jump,
        sensor: se, si: si, dur: end - start + 1,
        dev: type === '超温' ? peak - upper : type === '低温' ? lower - peak : (jump || 0)
      };
    };
    sensors.forEach(function (se, si) {
      const local = [];
      let cur = null;
      se.data.forEach(function (v, h) {
        const type = v > upper ? '超温' : v < lower ? '低温' : null;
        if (type) {
          if (cur && cur.type === type && cur.end === h - 1) { cur.end = h; cur.peak = type === '超温' ? Math.max(cur.peak, v) : Math.min(cur.peak, v); }
          else { if (cur) local.push(cur); cur = { type: type, start: h, end: h, peak: v }; }
        } else if (cur) { local.push(cur); cur = null; }
      });
      if (cur) local.push(cur);
      // 超温/低温区间在收尾时补全元数据
      local.forEach(function (a) {
        a.sensor = se; a.si = si; a.dur = a.end - a.start + 1;
        a.dev = a.type === '超温' ? a.peak - upper : lower - a.peak;
      });
      local.forEach(a => out.push(a));
      // 异常波动为独立事件，直接构造完整对象
      for (let h = 1; h < se.data.length; h++) {
        const d = Math.abs(se.data[h] - se.data[h - 1]);
        if (d > range * 0.55) out.push(make(se, si, '异常波动', h - 1, h, Math.max(se.data[h], se.data[h - 1]), d));
      }
    });
    return out.filter(a => a.dur >= minDur);
  }

  function m04Chart(c, sd, visible, upper, lower) {
    const series = visible.map(function (se, i) {
      return { name: se.name, color: SENSOR_COLORS[sd.sensors.indexOf(se)], data: se.data, width: 1.9, dots: false };
    });
    return C.lineChart({
      labels: sd.labels, height: 258, unit: '℃', tipDigits: 1, yMin: Math.min(lower, c.tempMin) - 1.5, yMax: Math.max(upper, c.tempMax) + 3,
      bands: [{ from: lower, to: upper, color: '#22b8cf', opacity: 0.09, label: '合规温区', labelColor: '#4d8b9b' }],
      series: series, markIndex: 9, markLabel: '干线', maxXLabels: 12
    }) + C.legend(visible.map(function (se) {
      return { color: SENSOR_COLORS[sd.sensors.indexOf(se)], label: se.name };
    }));
  }

  function m04Table(alerts, upper) {
    if (!alerts.length) return '<div class="empty">当前规则下未触发报警，温控状态良好</div>';
    return '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>时段</th><th>测点</th><th>类型</th><th>峰值</th><th>持续</th><th>等级</th></tr></thead><tbody>' +
      alerts.slice(0, 9).map(function (a) {
        const grade = a.type === '异常波动' ? 'warn' : (a.dev > 3 ? 'bad' : 'warn');
        return '<tr><td class="num">' + String(a.start).padStart(2, '0') + ':00–' + String(a.end).padStart(2, '0') + ':59</td>' +
          '<td>' + a.sensor.name.split(' ')[0] + '</td>' +
          '<td><span class="badge ' + (a.type === '超温' ? 'bad' : a.type === '低温' ? 'info' : 'warn') + '">' + a.type + '</span></td>' +
          '<td class="num">' + f.f(a.peak, 1) + '℃</td><td class="num">' + a.dur + ' h</td>' +
          '<td><span class="badge ' + grade + '">' + (grade === 'bad' ? '高风险' : '需关注') + '</span></td></tr>';
      }).join('') + '</tbody></table></div>' +
      '<div class="chart-note">报警阈值：上限 ' + f.f(upper, 1) + '℃；仅展示前 9 条，持续时长不足的抖动已被过滤。</div>';
  }

  M.m04 = {
    render() {
      const c = C.getCase();
      const s = C.mstate('m04', {});
      if (s.caseId !== c.id) { s.caseId = c.id; s.upper = c.tempMax; s.lower = c.tempMin; s.dur = 1; s.sensor = 'all'; }
      s.upper = clamp(s.upper, c.tempMax, c.tempMax + 4);
      s.lower = clamp(s.lower, c.tempMin - 4, c.tempMin);
      if (s.lower >= s.upper) s.lower = s.upper - 0.5;
      const sd = C.sensorData(c);
      const visible = s.sensor === 'all' ? sd.sensors : sd.sensors.filter(x => x.id === s.sensor);
      const alerts = m04Alerts(c, sd.sensors, s.upper, s.lower, s.dur);
      const totalDur = alerts.reduce((a, x) => a + x.dur, 0);
      const maxDev = alerts.length ? Math.max.apply(null, alerts.map(a => a.dev)) : 0;
      const risk = Math.min(98, alerts.length * 7 + totalDur * 2 + maxDev * 4);

      return '<div class="kpis" style="margin-bottom:14px">' +
        C.kpi('触发报警', alerts.length, '起', '规则：持续 ≥ ' + s.dur + ' 小时', alerts.length > 4 ? 'warn' : 'good') +
        C.kpi('累计超温时长', totalDur, '小时', '24 小时监测窗口', totalDur > 6 ? 'bad' : '') +
        C.kpi('最大温度偏差', f.f(maxDev, 1), '℃', '超出上限的峰值') +
        C.kpi('风险指数', Math.round(risk), '/100', risk > 60 ? '建议立即处置' : risk > 35 ? '需重点巡检' : '整体可控', risk > 60 ? 'bad' : risk > 35 ? 'warn' : 'good', true) +
        C.kpi('窗口内预计超温', Math.round(alerts.length * C.state.horizon * 0.85), '次', C.state.horizon + ' 天计划窗口', '') +
        '</div>' +
        '<div class="grid">' +
        C.panel({
          cls: 'span-8', title: '温度监测曲线', sub: '24 小时多测点温度序列与合规温区',
          right: '<span class="badge ' + (alerts.length ? 'warn' : 'ok') + '">' + (alerts.length ? '存在偏差' : '全部合规') + '</span>',
          body: '<div id="m04-chart">' + m04Chart(c, sd, visible, s.upper, s.lower) + '</div>' +
            '<div class="row mt8" id="m04-sensors">' + C.chips([{ value: 'all', label: '全部测点' }].concat(sd.sensors.map(x => ({ value: x.id, label: x.name.split(' ')[0] }))), s.sensor) + '</div>'
        }) +
        C.panel({
          cls: 'span-4', title: '报警规则', sub: '阈值与持续时间决定灵敏度',
          body:
            C.slider({ key: 'upper', label: '温度上限 T_max', min: c.tempMax, max: c.tempMax + 4, step: 0.5, value: s.upper, display: f.f(s.upper, 1) + ' ℃', minLabel: c.tempMax + '℃', maxLabel: (c.tempMax + 4) + '℃' }) +
            C.slider({ key: 'lower', label: '温度下限 T_min', min: c.tempMin - 4, max: c.tempMin, step: 0.5, value: s.lower, display: f.f(s.lower, 1) + ' ℃', minLabel: (c.tempMin - 4) + '℃', maxLabel: c.tempMin + '℃' }) +
            C.slider({ key: 'dur', label: '报警持续时间阈值', min: 1, max: 4, step: 1, value: s.dur, display: s.dur + ' 小时', minLabel: '1h', maxLabel: '4h' }) +
            '<div class="callout warn mt12"><b>连锁规则：</b>同一测点连续 3 个采样点超限，自动升级为断链事件并冻结该批次出库。</div>' +
            '<div class="metric-row mt12"><span>监测测点</span><b>' + sd.sensors.length + ' 个</b></div>' +
            '<div class="metric-row"><span>采样频率</span><b>1 次 / 小时</b></div>' +
            '<div class="metric-row"><span>平均响应时长</span><b>18 分钟</b></div>'
        }) +
        C.panel({
          cls: 'span-6', title: '测点 × 时段温度热力图', sub: '颜色越暖表示偏离理想温区越明显', body:
            C.heat({
              rows: sd.sensors.map(x => x.name.split(' ')[0]), cols: sd.labels, values: sd.sensors.map(x => x.data),
              lo: c.tempMin - 1, hi: c.tempMax + (c.tempMax - c.tempMin) * 0.9, unit: '℃', cellW: 21, cellH: 24, labelW: 70, colEvery: 4
            }) + '<div class="chart-note">月台与车厢尾部在装卸时段出现明显回温，是断链的高发位置。</div>'
        }) +
        C.panel({
          cls: 'span-6', title: '报警清单', sub: '按规则过滤后的事件流', right: '<span class="badge neutral">' + alerts.length + ' 条</span>',
          body: '<div id="m04-table">' + m04Table(alerts, s.upper) + '</div>'
        }) +
        '</div>';
    },
    mount(root) {
      const c = C.getCase();
      const s = C.mstate('m04', {});
      const update = function () {
        const sd = C.sensorData(c);
        const visible = s.sensor === 'all' ? sd.sensors : sd.sensors.filter(x => x.id === s.sensor);
        const alerts = m04Alerts(c, sd.sensors, s.upper, s.lower, s.dur);
        root.querySelector('#m04-chart').innerHTML = m04Chart(c, sd, visible, s.upper, s.lower);
        root.querySelector('#m04-table').innerHTML = m04Table(alerts, s.upper);
        const totalDur = alerts.reduce((a, x) => a + x.dur, 0);
        const maxDev = alerts.length ? Math.max.apply(null, alerts.map(a => a.dev)) : 0;
        const risk = Math.min(98, alerts.length * 7 + totalDur * 2 + maxDev * 4);
        const kpis = root.querySelector('.kpis');
        if (kpis) kpis.innerHTML =
          C.kpi('触发报警', alerts.length, '起', '规则：持续 ≥ ' + s.dur + ' 小时', alerts.length > 4 ? 'warn' : 'good') +
          C.kpi('累计超温时长', totalDur, '小时', '24 小时监测窗口', totalDur > 6 ? 'bad' : '') +
          C.kpi('最大温度偏差', f.f(maxDev, 1), '℃', '超出上限的峰值') +
          C.kpi('风险指数', Math.round(risk), '/100', risk > 60 ? '建议立即处置' : risk > 35 ? '需重点巡检' : '整体可控', risk > 60 ? 'bad' : risk > 35 ? 'warn' : 'good', true) +
          C.kpi('窗口内预计超温', Math.round(alerts.length * C.state.horizon * 0.85), '次', C.state.horizon + ' 天计划窗口');
        C.setOut(root, 'upper', f.f(s.upper, 1) + ' ℃');
        C.setOut(root, 'lower', f.f(s.lower, 1) + ' ℃');
        C.setOut(root, 'dur', s.dur + ' 小时');
      };
      C.bindRange(root, function (k, v) { s[k] = v; update(); });
      root.querySelector('#m04-sensors').addEventListener('click', function (e) {
        const b = e.target.closest('[data-val]'); if (!b) return;
        s.sensor = b.dataset.val;
        C.qsa('.chip', root.querySelector('#m04-sensors')).forEach(x => x.classList.toggle('on', x.dataset.val === s.sensor));
        update();
      });
    }
  };

})(window.CCLS);
