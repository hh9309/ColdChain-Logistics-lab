/* ============================================================
   Cold Chain Logistics Studio — app shell / router / context
   ============================================================ */
(function (C) {
  'use strict';

  const MODULES = [
    { id: 'm01', num: '01', title: '冷链物流代数模型', short: '代数模型', layer: 1, layerName: '第一层 · 理论与案例', icon: 'flask',
      desc: '把温度、时间、距离与成本写成可计算的代数关系，观察参数扰动如何改变品质衰减、剩余货架期与单件冷链成本。' },
    { id: 'm02', num: '02', title: '六大实战案例库', short: '案例库', layer: 1, layerName: '第一层 · 理论与案例', icon: 'layers',
      desc: '六个温度敏感行业的真实业务形态，一键载入温区、货量、货值与风险参数，为后续所有实验提供统一上下文。' },
    { id: 'm03', num: '03', title: '冷链网络设计', short: '网络设计', layer: 2, layerName: '第二层 · 网络与监测', icon: 'network',
      desc: '在产地、冷库、配送中心与终端之间完成选址—分配决策，权衡固定投入、运输成本、覆盖半径与服务水平。' },
    { id: 'm04', num: '04', title: '温度监测与预警', short: '温度预警', layer: 2, layerName: '第二层 · 网络与监测', icon: 'thermo',
      desc: '模拟多测点温度序列，识别超温、断链与异常波动，形成报警分级、根因定位与处置闭环。' },
    { id: 'm05', num: '05', title: '冷链运输路径优化', short: '路径优化', layer: 3, layerName: '第三层 · 运输与质量', icon: 'route',
      desc: '在车辆容量、客户时间窗与温区约束下构建配送路径，比较优化前后的里程、装载率与时间窗达成率。' },
    { id: 'm06', num: '06', title: '保鲜周期与质量管理', short: '保鲜质量', layer: 3, layerName: '第三层 · 运输与质量', icon: 'clock',
      desc: '基于 Q10 温度敏感模型推演品质衰减，计算剩余货架期、可售窗口与 FEFO 出库顺序。' },
    { id: 'm07', num: '07', title: '质量追踪与风险控制', short: '追溯风控', layer: 3, layerName: '第三层 · 运输与质量', icon: 'shield',
      desc: '从批次到节点还原温度履历，量化风险评分并定位异常环节，评估召回影响范围与处置优先级。' },
    { id: 'm08', num: '08', title: '损耗分析与成本收益', short: '成本收益', layer: 4, layerName: '第四层 · 成本与仿真', icon: 'coins',
      desc: '拆解运输、仓储、制冷能耗与损耗成本，测算冷链投入的边际收益、毛利结构与盈亏平衡点。' },
    { id: 'm09', num: '09', title: '冷链协同与仿真沙盘', short: '仿真沙盘', layer: 4, layerName: '第四层 · 成本与仿真', icon: 'play',
      desc: '把订单、库存、车辆与制冷可靠性放进同一时间轴，观察协同运行中的拥堵、缺货、超温与损耗。' },
    { id: 'm10', num: '10', title: 'Python 求解与 AI 诊断', short: 'Python · AI', layer: 5, layerName: '第五层 · 计算与决策', icon: 'code',
      desc: '用 Python 复现路径优化、损耗计算与温度异常检测，并由 AI 诊断引擎输出原因排序与行动建议。' },
    { id: 'm11', num: '11', title: '知识导引与报告导出', short: '知识与报告', layer: 5, layerName: '第五层 · 计算与决策', icon: 'book',
      desc: '沿五阶段学习路径串联全部实验，汇总关键指标与结论，生成可下载的冷链分析报告。' }
  ];
  C.MODULES = MODULES;
  C.MODULE_MAP = MODULES.reduce((a, m) => { a[m.id] = m; return a; }, {});
  C.runtime = { cleanup: null };

  const state = C.state;
  try {
    const saved = localStorage.getItem('ccls.visited');
    if (saved) state.visited = JSON.parse(saved) || {};
  } catch (e) { }

  const view = document.getElementById('view');
  const nav = document.getElementById('nav');
  const app = document.getElementById('app');
  const crumbName = document.getElementById('crumbName');
  const sideCase = document.getElementById('sideCase');

  /* ---------- sidebar ---------- */
  function buildNav() {
    let html = '';
    [1, 2, 3, 4, 5].forEach(function (layer) {
      const items = MODULES.filter(m => m.layer === layer);
      if (!items.length) return;
      html += '<div class="nav-group"><div class="nav-label">' + items[0].layerName + '</div>';
      items.forEach(function (m) {
        html += '<a class="nav-item" href="#' + m.id + '" data-mod="' + m.id + '">' +
          '<span class="num">' + m.num + '</span>' +
          '<span class="ni">' + C.icon(m.icon, 15) + '</span>' +
          '<span class="t">' + m.title + '</span><i class="state"></i></a>';
      });
      html += '</div>';
    });
    nav.innerHTML = html;
    nav.addEventListener('click', function (e) {
      if (e.target.closest('.nav-item')) app.classList.remove('nav-open');
    });
  }

  function updateNav() {
    C.qsa('.nav-item', nav).forEach(function (a) {
      a.classList.toggle('active', a.dataset.mod === state.current);
      a.classList.toggle('visited', !!state.visited[a.dataset.mod]);
    });
    const visited = MODULES.filter(m => state.visited[m.id]).length;
    document.getElementById('progressText').textContent = visited + ' / 11';
    document.getElementById('progressBar').style.width = Math.max(4, visited / 11 * 100) + '%';
  }

  function paintSideCase() {
    const c = C.getCase();
    sideCase.innerHTML = '<span class="dot"></span><b>' + c.id + ' · ' + c.short + '</b>';
    sideCase.title = c.name;
  }

  /* ---------- header ---------- */
  function pageHead(m) {
    const c = C.getCase();
    return '<div class="page-head"><div class="ph-left">' +
      '<div class="eyebrow">' + m.layerName + ' · 模块 ' + m.num + '</div>' +
      '<h1>' + m.title + '</h1>' +
      '<p class="page-desc">' + m.desc + '</p></div>' +
      '<div class="ph-right">' +
      '<span class="pill"><span class="dot" style="background:' + c.accent + '"></span>' + c.tag + ' · 全程温控</span>' +
      '<span class="pill">温区 <b>' + c.tempMin + ' ~ ' + c.tempMax + '℃</b></span>' +
      '<span class="pill">货架期 <b>' + c.shelfLife + ' 天</b></span>' +
      '<span class="pill">计划窗口 <b>' + state.horizon + ' 天</b></span>' +
      '</div></div>';
  }

  /* ---------- render ---------- */
  function render(id, opts) {
    opts = opts || {};
    const mod = C.modules[id] ? id : 'm01';
    const meta = C.MODULE_MAP[mod];
    if (typeof C.runtime.cleanup === 'function') {
      try { C.runtime.cleanup(); } catch (e) { }
    }
    C.runtime.cleanup = null;
    state.current = mod;
    C.visited(mod);
    paintSideCase();
    const body = C.modules[mod] && C.modules[mod].render ? C.modules[mod].render() : '<div class="empty">模块建设中</div>';
    view.innerHTML = pageHead(meta) + body;
    crumbName.textContent = meta.title;
    document.title = meta.title + ' · Cold Chain Logistics Studio';
    updateNav();
    if (C.modules[mod] && C.modules[mod].mount) {
      try { C.modules[mod].mount(view); } catch (e) { console.error('[mount ' + mod + ']', e); }
    }
    C.bindTips();
    if (!opts.keepScroll) window.scrollTo({ top: 0, behavior: 'auto' });
  }
  C.reRender = function (keepScroll) { render(state.current, { keepScroll: !!keepScroll }); };

  /* ---------- context slicers ---------- */
  function buildCaseSelect() {
    const sel = document.getElementById('caseSelect');
    sel.innerHTML = C.CASES.map(c => '<option value="' + c.id + '">' + c.id + ' · ' + c.short + '</option>').join('');
    sel.value = state.caseId;
  }
  function syncSegs() {
    const set = function (id, val) {
      C.qsa('button', document.getElementById(id)).forEach(b => b.classList.toggle('on', b.dataset.val === String(val)));
    };
    set('horizonSeg', state.horizon);
    set('serviceSeg', state.service);
    set('regionSeg', state.region);
  }
  function bindContext() {
    document.getElementById('caseSelect').addEventListener('change', function (e) {
      state.caseId = e.target.value;
      C.toast('已载入 ' + state.caseId + ' · ' + C.getCase().short + ' 实验上下文');
      C.reRender();
    });
    document.getElementById('horizonSeg').addEventListener('click', function (e) {
      const b = e.target.closest('button'); if (!b) return;
      state.horizon = parseInt(b.dataset.val, 10); syncSegs(); C.reRender(true);
    });
    document.getElementById('serviceSeg').addEventListener('click', function (e) {
      const b = e.target.closest('button'); if (!b) return;
      state.service = parseFloat(b.dataset.val); syncSegs(); C.reRender(true);
    });
    document.getElementById('regionSeg').addEventListener('click', function (e) {
      const b = e.target.closest('button'); if (!b) return;
      state.region = b.dataset.val; syncSegs(); C.reRender(true);
    });
    document.getElementById('resetCtx').addEventListener('click', function () {
      state.caseId = 'CASE-01'; state.horizon = 7; state.service = 0.98; state.region = 'all';
      state.mstate = {};
      document.getElementById('caseSelect').value = state.caseId;
      syncSegs();
      C.toast('实验上下文已重置');
      C.reRender();
    });
    document.getElementById('menuBtn').addEventListener('click', function () {
      app.classList.toggle('nav-open');
    });
    document.getElementById('navScrim').addEventListener('click', function () {
      app.classList.remove('nav-open');
    });
  }

  /* ---------- router ---------- */
  function route() {
    const hash = (location.hash || '').replace('#', '');
    render(C.MODULE_MAP[hash] ? hash : 'm01');
  }

  buildNav();
  try {
    const cid = new URLSearchParams(location.search).get('case');
    if (cid && C.CASES.some(x => x.id === cid)) state.caseId = cid;
  } catch (e) { }
  buildCaseSelect();
  syncSegs();
  bindContext();
  window.addEventListener('hashchange', route);
  if (!location.hash) location.hash = '#m01';
  route();

})(window.CCLS);