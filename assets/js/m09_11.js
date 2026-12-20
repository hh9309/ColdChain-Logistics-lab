/* ============================================================
   Modules 09–11
   ============================================================ */
(function (C) {
  'use strict';
  const M = C.modules = C.modules || {};
  const f = C.fmt;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  /* ============================================================
     09 冷链协同与仿真沙盘
     ============================================================ */
  function resetSim(s, c) {
    s.caseId = c.id;
    s.day = 0;
    s.running = false;
    s.demandTotal = 0;
    s.fulfilled = 0;
    s.inventory = c.dailyVolume * 2.4;
    s.backlog = 0;
    s.loss = 0;
    s.excursions = 0;
    s.labels = [];
    s.orderSeries = [];
    s.backlogSeries = [];
    s.invSeries = [];
    s.utilSeries = [];
    s.seed = C.hash(c.id + 'sim');
    s.feed = [{ day: 0, h: '06:00', tone: '', msg: '沙盘初始化：冷库期初库存 ' + f.n(c.dailyVolume * 2.4) + ' ' + c.unit + '，车队 ' + s.vehicles + ' 辆。' }];
  }

  function tickSim(s, c) {
    if (s.day >= C.state.horizon) { s.running = false; return false; }
    s.day++;
    const rnd = C.rng(C.hash(c.id + s.day + s.seed));
    const demand = c.dailyVolume * (s.intensity / 100) * (0.82 + rnd() * 0.36);
    const replenish = c.dailyVolume * 0.94;
    s.inventory += replenish;
    const fleetCap = s.vehicles * (c.dailyVolume / 5.4) * (0.82 + rnd() * 0.22);
    let fulfill = Math.min(demand, s.inventory + s.backlog, fleetCap);
    s.inventory = Math.max(0, s.inventory - fulfill);
    const newBacklog = Math.max(0, s.backlog + demand - fulfill);
    s.backlog = newBacklog;
    s.demandTotal += demand;
    s.fulfilled += fulfill;

    const pEvent = (1 - s.reliability / 100) * (0.5 + c.risk);
    if (rnd() < pEvent) {
      s.excursions++;
      const lost = s.inventory * (0.004 + rnd() * 0.012);
      s.loss += lost;
      s.feed.unshift({ day: s.day, h: String(6 + Math.floor(rnd() * 14)).padStart(2, '0') + ':' + String(Math.floor(rnd() * 60)).padStart(2, '0'), tone: 'bad', msg: '车厢温度瞬时超限，' + f.n(lost) + ' ' + c.unit + ' 进入隔离区，启动断链调查。' });
    }
    s.loss += s.inventory * 0.0011;
    if (newBacklog > c.dailyVolume * 0.35 && rnd() > 0.35) {
      s.feed.unshift({ day: s.day, h: String(8 + Math.floor(rnd() * 10)).padStart(2, '0') + ':30', tone: 'warn', msg: '订单积压 ' + f.n(newBacklog) + ' ' + c.unit + '，运力不足，已触发跨仓调拨。' });
    }
    if (rnd() > 0.7) {
      s.feed.unshift({ day: s.day, h: String(7 + Math.floor(rnd() * 12)).padStart(2, '0') + ':10', tone: 'ok', msg: '完成一轮 FEFO 拣选，库存周转保持健康。' });
    }
    const util = Math.min(1, demand / fleetCap);
    s.utilSeries.push(Math.round(util * 100));
    s.labels.push('D' + s.day);
    s.orderSeries.push(Math.round(demand));
    s.backlogSeries.push(Math.round(newBacklog));
    s.invSeries.push(Math.round(s.inventory));
    s.feed = s.feed.slice(0, 9);
    return true;
  }

  function simKPI(s, c) {
    const service = s.demandTotal ? s.fulfilled / s.demandTotal : 0;
    const target = C.state.service;
    const cover = s.demandTotal ? s.inventory / (s.demandTotal / Math.max(1, s.day)) : 0;
    return C.kpi('累计需求', f.n(s.demandTotal), c.unit, '第 ' + s.day + ' / ' + C.state.horizon + ' 天') +
      C.kpi('订单履约率', f.f(service * 100, 1), '%', service < target ? '低于目标 ' + f.f(target * 100, 0) + '%' : '达成目标', service < target ? 'bad' : 'good', true) +
      C.kpi('当前积压', f.n(s.backlog), c.unit, s.backlog > c.dailyVolume * 0.3 ? '运力紧张' : '可控', s.backlog > c.dailyVolume * 0.3 ? 'warn' : '') +
      C.kpi('累计损耗', f.n(s.loss), c.unit, '损耗率 ' + (s.demandTotal ? f.f(s.loss / s.demandTotal * 100, 1) : '0.0') + '%', s.loss > c.dailyVolume ? 'warn' : '') +
      C.kpi('超温事件', s.excursions, '次', '制冷可靠性 ' + s.reliability + '%', s.excursions ? 'warn' : 'good') +
      C.kpi('库存覆盖', f.f(cover, 1), '天', '冷库周转能力');
  }

  function simCharts(s, c) {
    if (!s.labels.length) {
      return '<div class="empty">点击“开始仿真”或“推进一天”，生成订单与库存轨迹</div>';
    }
    return '<div id="m09-c1">' + C.lineChart({
      labels: s.labels, height: 216, width: 460, unit: ' ' + c.unit, tipDigits: 0,
      series: [
        { name: '日需求', color: '#0e7490', data: s.orderSeries, area: true, dots: false, width: 2 },
        { name: '积压', color: '#e8952f', data: s.backlogSeries, dots: false, width: 1.8 }
      ]
    }) + C.legend([{ color: '#0e7490', label: '日需求' }, { color: '#e8952f', label: '积压' }]) + '</div>' +
      '<div id="m09-c2" style="margin-top:12px">' + C.lineChart({
        labels: s.labels, height: 176, width: 460, unit: ' ' + c.unit, tipDigits: 0,
        series: [{ name: '冷库库存', color: '#0f9f7a', data: s.invSeries, area: true, dots: false, width: 2 }]
      }) + '</div>';
  }

  function simFeed(s) {
    // 按天 + 时钟倒序展示，确保最新事件在最上方且同一天内时间不倒挂
    const ordered = s.feed.slice().sort(function (a, b) {
      const da = (a.day || 0), db = (b.day || 0);
      return db - da || String(b.h).localeCompare(String(a.h));
    });
    return '<div class="feed">' + ordered.map(function (x) {
      const tag = x.day ? 'D' + x.day + ' ' + x.h : x.h;
      return '<div class="feed-item ' + (x.tone || '') + '"><span class="ft">' + tag + '</span><span>' + x.msg + '</span></div>';
    }).join('') + '</div>';
  }

  function m09StatusPanel(s, c) {
    const service = s.demandTotal ? s.fulfilled / s.demandTotal : 0;
    const avg = s.day ? s.demandTotal / s.day : c.dailyVolume;
    const cover = s.inventory / Math.max(1, avg);
    const util = s.utilSeries.length ? s.utilSeries[s.utilSeries.length - 1] : 0;
    const progress = s.day / C.state.horizon * 100;
    return '<div class="grid" style="gap:14px"><div class="span-6">' +
      '<div class="spread" style="margin-bottom:5px"><span class="small muted">仿真进度</span><b class="mono small">' + s.day + ' / ' + C.state.horizon + ' 天</b></div>' +
      '<div class="pc-bar" style="height:7px"><i style="width:' + progress + '%"></i></div>' +
      '<div class="mt16">' + C.hbar([
        { label: '库存覆盖天数', value: clamp(cover / 6, 0, 1), display: f.f(cover, 1) + ' 天', color: '#0f9f7a' },
        { label: '车队利用率', value: util / 100, display: util + '%', color: util > 92 ? '#e8952f' : '#0e7490' },
        { label: '制冷可靠性', value: s.reliability / 100, display: s.reliability + '%', color: '#22b8cf' },
        { label: '订单履约率', value: service, display: f.f(service * 100, 1) + '%', color: service < C.state.service ? '#e2556b' : '#0f9f7a' }
      ]) + '</div></div>' +
      '<div class="span-6"><div class="metric-row"><span>冷库库存</span><b>' + f.n(s.inventory) + ' ' + c.unit + '</b></div>' +
      '<div class="metric-row"><span>在途 / 可用车辆</span><b>' + s.vehicles + ' 辆</b></div>' +
      '<div class="metric-row"><span>累计需求</span><b>' + f.n(s.demandTotal) + ' ' + c.unit + '</b></div>' +
      '<div class="metric-row"><span>累计履约</span><b>' + f.n(s.fulfilled) + ' ' + c.unit + '</b></div>' +
      '<div class="metric-row"><span>累计损耗</span><b>' + f.n(s.loss) + ' ' + c.unit + '</b></div>' +
      '<div class="metric-row"><span>超温事件</span><b>' + s.excursions + ' 次</b></div>' +
      '<div class="chart-note">把可靠性调低、订单强度调高，可以复现节假日前的冷链拥堵与断链叠加。</div></div></div>';
  }

  /* ============================================================
     冷链全流程动画（模块 09 底部）
     ============================================================ */
  const JOURNEY_STAGES = [
    { key: 'origin', name: '产地预冷', temp: '田间热移除', km: 0, icon: 'snow' },
    { key: 'line', name: '干线运输', temp: '全程温控', km: 0, icon: 'truck' },
    { key: 'dc', name: '区域冷库', temp: '中转暂存', km: 0, icon: 'box' },
    { key: 'city', name: '城市配送', temp: '多温共配', km: 0, icon: 'truck' },
    { key: 'store', name: '门店冷柜', temp: '末端销售', km: 0, icon: 'box' }
  ];

  function journeyNarrative(c, stage) {
    const t = c.tempMin + '~' + c.tempMax + '℃';
    const map = {
      origin: '<b>产地预冷</b>：' + c.short + '采后随即进入预冷环节，快速移除田间热，把品温降到 ' + t + ' 的目标区间。预冷越及时，后续全程的品质衰减基数越低。',
      line: '<b>干线运输</b>：冷藏车满载 ' + f.n(c.dailyVolume) + ' ' + c.unit + ' 驶上长途干线，制冷机组持续补偿外界热负荷，温度记录仪全程留痕。',
      dc: '<b>区域冷库</b>：货品抵达 ' + c.dc + ' 分拨中心，按批次与效期分区存放，等待订单分拨。月台是断链高发点，需快进快出。',
      city: '<b>城市配送</b>：拆分为小批量多温区共配，车辆按门店时间窗串点配送，开门频次与路径效率直接决定末端品温。',
      store: '<b>门店冷柜</b>：货品上架进入 ' + t + ' 展示柜，执行 FEFO 先到期先出，剩余货架期低于 30% 触发促销，完成冷链最后一环。'
    };
    return map[stage] || map.origin;
  }

  function journeyText(c) {
    return '<p class="journey-text"><span class="lead">' + c.short + '的冷链旅程</span>，从田间到餐桌，本质是一场与时间的<b>温度博弈</b>。' +
      '全程五个环节——产地预冷、干线运输、区域冷库、城市配送、门店冷柜——构成一条不可断裂的温控链条。' +
      '品质衰减遵循 <b>Q10 规律</b>：品温每上升 10℃，生化反应速度约加快 ' + c.q10 + ' 倍，货架期因此按指数级缩短。' +
      '这意味着冷链不是简单的"低温运输"，而是把温度、时间、货量与成本写成同一条代数链的精密系统。' +
      '每一处开门、每一次月台滞留、每一段制冷波动，都会在终点被放大成品质损失与货值折损。' +
      '正因如此，全程温度可追溯、批次 FEFO 出库、异常即时预警，才成为冷链管理的核心纪律。' +
      '当货品安全抵达冷柜，消费者看到的只是新鲜，而背后是一整套用数据守护温度的协同工程——' +
      '<b>以网络为基础、以温控为核心、以质量为主线</b>，这正是冷链物流的精髓所在。</p>';
  }

  function journeyHTML(c) {
    const nodes = JOURNEY_STAGES.map(function (st, i) {
      const left = 10 + (i / (JOURNEY_STAGES.length - 1)) * 80;
      return '<div class="journey-node" data-stage="' + st.key + '" style="left:' + left + '%">' +
        '<div class="jn-ico">' + C.icon(st.icon, 20) + '</div>' +
        '<div class="jn-name">' + st.name + '</div>' +
        '<div class="jn-temp">' + st.temp + '</div></div>';
    }).join('');
    let snow = '';
    for (let i = 0; i < 14; i++) {
      snow += '<i style="left:' + (4 + i * 7) + '%;top:' + (i % 3) * 12 + 'px;animation-duration:' + (1.6 + (i % 4) * 0.35) + 's;animation-delay:' + (i * 0.12) + 's"></i>';
    }
    return '<div class="journey" id="journey">' +
      '<div class="journey-canvas" id="journey-canvas">' +
        '<div class="journey-stage"></div>' +
        '<div class="journey-snow" id="journey-snow">' + snow + '</div>' +
        nodes +
        '<div class="journey-truck" id="journey-truck">' + C.icon('truck', 24) + '</div>' +
        '<div class="journey-cargo" id="journey-cargo">载荷 <b>' + f.n(c.dailyVolume) + '</b> ' + c.unit + '</div>' +
        '<div class="journey-sensor"><span class="dot-live"></span><span id="journey-temp">品温 ' + c.ideal + '℃ · ' + c.tempMin + '~' + c.tempMax + '℃ 合规</span></div>' +
        '<div class="journey-narr" id="journey-narr"><span class="jn-badge">01 / 05</span><span>' + journeyNarrative(c, 'origin') + '</span></div>' +
      '</div>' +
      '<div class="journey-ctrl">' +
        '<button class="btn primary sm" id="journey-play">▶ 播放旅程</button>' +
        '<button class="btn ghost sm" id="journey-reset">重置</button>' +
        '<span class="journey-legend"><span><i style="background:#22b8cf"></i>预冷/运输</span><span><i style="background:#0f9f7a"></i>合规温控</span><span><i style="background:#e8952f"></i>临界波动</span></span>' +
      '</div>' +
      '</div>' +
      '<div style="margin-top:12px">' + journeyText(c) + '</div>';
  }

  M.m09 = {
    render() {
      const c = C.getCase();
      const s = C.mstate('m09', { intensity: 100, reliability: 96, vehicles: 6 });
      if (s.caseId !== c.id) resetSim(s, c);
      if (s.day === 0) { for (let i = 0; i < 3; i++) tickSim(s, c); }
      const service = s.demandTotal ? s.fulfilled / s.demandTotal : 0;
      const cover = s.demandTotal ? s.inventory / (s.demandTotal / Math.max(1, s.day)) : s.inventory / c.dailyVolume;
      const progress = s.day / C.state.horizon * 100;
      const utilNow = s.utilSeries.length ? s.utilSeries[s.utilSeries.length - 1] : 0;

      return '<div class="kpis" id="m09-kpis" style="margin-bottom:14px">' + simKPI(s, c) + '</div>' +
        '<div class="grid">' +
        C.panel({
          cls: 'span-3', title: '沙盘控制', sub: '按天推进，观察系统状态',
          body: '<div class="row" style="gap:7px;margin-bottom:12px">' +
            '<button class="btn primary" id="m09-play" style="flex:1">' + (s.running ? '暂停仿真' : '开始仿真') + '</button>' +
            '<button class="btn ghost" id="m09-step">+1 天</button></div>' +
            '<div class="row" style="gap:7px;margin-bottom:12px"><button class="btn ghost sm" id="m09-reset">重置沙盘</button><button class="btn ghost sm" id="m09-shock">注入断链事件</button></div>' +
            C.slider({ key: 'intensity', label: '订单强度', min: 70, max: 140, step: 5, value: s.intensity, display: s.intensity + ' %', minLabel: '70%', maxLabel: '140%' }) +
            C.slider({ key: 'reliability', label: '制冷可靠性', min: 80, max: 99, step: 1, value: s.reliability, display: s.reliability + ' %', minLabel: '80%', maxLabel: '99%' }) +
            C.slider({ key: 'vehicles', label: '可用车辆', min: 3, max: 10, step: 1, value: s.vehicles, display: s.vehicles + ' 辆', minLabel: '3', maxLabel: '10' }) +
            '<div class="callout mt12">仿真步长 = 1 天。每日按订单 → 库存 → 拣选 → 装车 → 温控事件 → 损耗的顺序推进。</div>'
        }) +
        C.panel({
          cls: 'span-5', title: '订单与积压轨迹', sub: '需求波动与运力瓶颈的相互作用',
          right: '<span class="badge ' + (service < C.state.service ? 'warn' : 'ok') + '">履约 ' + f.f(service * 100, 0) + '%</span>',
          body: '<div id="m09-charts">' + simCharts(s, c) + '</div>'
        }) +
        C.panel({
          cls: 'span-4', title: '协同事件流', sub: '按发生时间倒序', body: '<div id="m09-feed">' + simFeed(s) + '</div>'
        }) +
        C.panel({
          cls: 'span-7', title: '资源与温控状态', sub: '库存健康度、车队利用率与制冷系统的实时读数',
          body: '<div id="m09-status">' + m09StatusPanel(s, c) + '</div>'
        }) +
        C.panel({
          cls: 'span-5', title: '仿真说明', sub: '模型假设与边界',
          body: '<div class="metric-row"><span>需求生成</span><b>日均货量 × 强度 × 随机扰动</b></div>' +
            '<div class="metric-row"><span>补货策略</span><b>每日到货 94% 日均量</b></div>' +
            '<div class="metric-row"><span>运力上限</span><b>车辆数 × 单车日配量</b></div>' +
            '<div class="metric-row"><span>温控故障</span><b>泊松近似，概率 = (1−R)×(0.5+风险)</b></div>' +
            '<div class="metric-row"><span>损耗</span><b>库存 × 0.11%/日 + 事件损失</b></div>' +
            '<div class="callout mt12"><b>解读：</b>履约率下降往往先于积压出现；当积压超过日均货量 30% 时，末端门店的缺货与折价损失会同时上升。</div>'
        }) +
        '</div>' +
        C.panel({
          cls: 'span-12', title: '冷链旅程动画', sub: '从产地到门店，随当前案例实时演绎一条不断链的温控路径',
          right: '<span class="badge info">' + c.short + ' · ' + c.tempMin + '~' + c.tempMax + '℃</span>',
          body: '<div id="journey-panel">' + journeyHTML(c) + '</div>'
        });
    },
    mount(root) {
      const c = C.getCase();
      const s = C.mstate('m09', {});
      if (s.caseId !== c.id) resetSim(s, c);
      let timer = null;

      const paint = function () {
        root.querySelector('#m09-kpis').innerHTML = simKPI(s, c);
        const charts = root.querySelector('#m09-charts');
        if (charts) charts.innerHTML = simCharts(s, c);
        const feed = root.querySelector('#m09-feed');
        if (feed) feed.innerHTML = simFeed(s);
        const btn = root.querySelector('#m09-play');
        if (btn) btn.textContent = s.running ? '暂停仿真' : '开始仿真';
        const status = root.querySelector('#m09-status');
        if (status) status.innerHTML = m09Status(s, c);
      };
      const stop = function () {
        if (timer) { clearInterval(timer); timer = null; }
      };
      const play = function () {
        if (s.day >= C.state.horizon) resetSim(s, c);
        s.running = true;
        paint();
        stop();
        timer = setInterval(function () {
          const ok = tickSim(s, c);
          paint();
          if (!ok) {
            stop();
            s.running = false;
            paint();
            C.toast('仿真结束：' + C.state.horizon + ' 天窗口已跑完');
          }
        }, 850);
      };
      const pause = function () { s.running = false; stop(); paint(); };

      root.querySelector('#m09-play').addEventListener('click', function () {
        if (s.running) pause(); else play();
      });
      root.querySelector('#m09-step').addEventListener('click', function () {
        if (s.running) pause();
        tickSim(s, c);
        paint();
      });
      root.querySelector('#m09-reset').addEventListener('click', function () {
        stop();
        resetSim(s, c);
        paint();
        C.toast('沙盘已重置');
      });
      root.querySelector('#m09-shock').addEventListener('click', function () {
        if (!s.day) { tickSim(s, c); }
        s.excursions++;
        const lost = s.inventory * 0.035;
        s.loss += lost;
        s.feed.unshift({ h: '14:20', tone: 'bad', msg: '人工注入断链事件：制冷机组停机 42 分钟，' + f.n(lost) + ' ' + c.unit + ' 隔离待检。' });
        s.feed = s.feed.slice(0, 9);
        paint();
        C.toast('已注入断链事件，请观察损耗与隔离处置', 'warn');
      });
      C.bindRange(root, function (k, v) { s[k] = v; paint(); });
      if (s.running) play();

      /* ---- 冷链旅程动画 ---- */
      let jTimer = null, jStep = 0;
      const jStages = JOURNEY_STAGES;
      const jPlayBtn = root.querySelector('#journey-play');
      const jTruck = root.querySelector('#journey-truck');
      const jCargo = root.querySelector('#journey-cargo');
      const jNarr = root.querySelector('#journey-narr');
      const jTemp = root.querySelector('#journey-temp');
      const jSnow = root.querySelector('#journey-snow');
      const jNodes = root.querySelectorAll('.journey-node');

      const jPaint = function () {
        const idx = jStep;
        const nodeLeft = 10 + (idx / (jStages.length - 1)) * 80;
        // 货车停在当前节点与下一节点之间的中点，始终行驶在连线上，不遮挡节点图标
        const nextLeft = 10 + ((idx + 1) / (jStages.length - 1)) * 80;
        const truckLeft = idx < jStages.length - 1 ? (nodeLeft + nextLeft) / 2 : nodeLeft;
        if (jTruck) jTruck.style.left = truckLeft + '%';
        if (jCargo) jCargo.style.left = truckLeft + '%';
        jNodes.forEach(function (n, i) {
          n.classList.toggle('active', i === idx);
          n.classList.toggle('done', i < idx);
        });
        if (jNarr) {
          jNarr.querySelector('.jn-badge').textContent = String(idx + 1).padStart(2, '0') + ' / 05';
          jNarr.querySelector('span:last-child').innerHTML = journeyNarrative(c, jStages[idx].key);
        }
        if (jTemp) {
          const drift = (idx === 1 || idx === 3) ? (c.risk > 0.5 ? '+0.8' : '+0.3') : '±0.1';
          jTemp.textContent = '品温 ' + c.ideal + drift + '℃ · ' + c.tempMin + '~' + c.tempMax + '℃ 合规';
        }
        if (jSnow) jSnow.classList.toggle('on', idx !== 2 && idx !== 4);
      };
      const jStop = function () { if (jTimer) { clearInterval(jTimer); jTimer = null; } };
      const jPlay = function () {
        if (jPlayBtn) jPlayBtn.textContent = '⏸ 暂停旅程';
        jStop();
        jTimer = setInterval(function () {
          jStep++;
          if (jStep >= jStages.length) { jStep = 0; }
          jPaint();
        }, 1800);
      };
      const jPause = function () { jStop(); if (jPlayBtn) jPlayBtn.textContent = '▶ 播放旅程'; };
      if (jPlayBtn) jPlayBtn.addEventListener('click', function () {
        if (jTimer) jPause(); else { jStep = 0; jPaint(); jPlay(); }
      });
      const jReset = root.querySelector('#journey-reset');
      if (jReset) jReset.addEventListener('click', function () { jPause(); jStep = 0; jPaint(); });
      jPaint();

      C.runtime.cleanup = function () {
        stop();
        jStop();
        s.running = false;
      };
    }
  };

  function m09Status(s, c) {
    const service = s.demandTotal ? s.fulfilled / s.demandTotal : 0;
    const cover = s.inventory / c.dailyVolume;
    const util = s.utilSeries.length ? s.utilSeries[s.utilSeries.length - 1] : 0;
    return '<div class="metric-row"><span>库存覆盖天数</span><b>' + f.f(cover, 1) + ' 天</b></div>' +
      '<div class="metric-row"><span>车队利用率</span><b>' + util + '%</b></div>' +
      '<div class="metric-row"><span>订单履约率</span><b>' + f.f(service * 100, 1) + '%</b></div>';
  }

  /* ============================================================
     10 Python 求解与 AI 诊断
     ============================================================ */
  function escCode(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }

  function hl(code) {
    return code.split('\n').map(function (line) {
      let comment = '';
      const idx = line.indexOf('#');
      if (idx >= 0) { comment = line.slice(idx); line = line.slice(0, idx); }
      let h = escCode(line);
      h = h.replace(/('[^']*'|"[^"]*")/g, '<span class="st">$1</span>');
      h = h.replace(/\b(import|from|def|return|for|in|if|else|elif|while|with|as|not|and|or|None|True|False|lambda)\b/g, '<span class="kw">$1</span>');
      h = h.replace(/\b(\d+(?:\.\d+)?)\b/g, '<span class="nm">$1</span>');
      if (comment) h += '<span class="cm">' + escCode(comment) + '</span>';
      return h;
    }).join('\n');
  }

  function m10Code(c, tab) {
    if (tab === 0) {
      return `# -*- coding: utf-8 -*-
# 依赖说明：核心计算只用标准库；matplotlib 可选（绘图）；ortools 可选（未装则自动回退纯 Python）。
# 运行：pip install matplotlib   然后：python vrp_coldchain.py
import math

try:
    import matplotlib.pyplot as plt
    HAS_PLT = True
except ImportError:
    HAS_PLT = False

try:
    from ortools.constraint_solver import routing_enums_pb2
    from ortools.constraint_solver import pywrapcp
    HAS_ORTOOLS = True
except ImportError:
    HAS_ORTOOLS = False

# 冷链 VRP 参数（已按当前案例代入）
VEHICLES   = ${C.mstate('m05', {}).vehicles || 4}
CAPACITY   = ${C.mstate('m05', {}).cap || 380}
TEMP_ZONE  = (${c.tempMin}, ${c.tempMax})   # ${c.short}
SPEED_KMH  = 42


def distance_matrix(points):
    return [[math.dist(a, b) * 0.92 for b in points] for a in points]


def tour_length(points, order):
    return sum(math.dist(points[order[i]], points[order[i + 1]])
               for i in range(len(order) - 1))


def solve_vrp_pure(points):
    """纯 Python 求解：最近邻构造 + 2-opt 改进（无需 ortools）"""
    n = len(points)
    order, visited, cur = [0], {0}, 0
    while len(visited) < n:
        nxt = min((i for i in range(n) if i not in visited),
                  key=lambda i: math.dist(points[cur], points[i]))
        order.append(nxt)
        visited.add(nxt)
        cur = nxt
    order.append(0)          # 返回仓库
    improved = True
    while improved:
        improved = False
        for i in range(1, len(order) - 2):
            for j in range(i + 1, len(order) - 1):
                cand = order[:i] + order[i:j + 1][::-1] + order[j + 1:]
                if tour_length(points, cand) < tour_length(points, order) - 1e-6:
                    order = cand
                    improved = True
    return order


def solve_vrp_ortools(points, demand, windows, service):
    """OR-Tools 求解器（需 pip install ortools；未安装则不调用本函数）"""
    dm = distance_matrix(points)
    manager = pywrapcp.RoutingIndexManager(len(points), VEHICLES, 0)
    routing = pywrapcp.RoutingModel(manager)

    def dist_cb(i, j):
        return int(dm[manager.IndexToNode(i)][manager.IndexToNode(j)] * 100)

    routing.SetArcCostEvaluatorOfAllVehicles(routing.RegisterTransitCallback(dist_cb))

    def demand_cb(i):
        return demand[manager.IndexToNode(i)]
    routing.AddDimension(routing.RegisterUnaryTransitCallback(demand_cb),
                         0, CAPACITY, True, 'Capacity')

    def time_cb(i, j):
        a, b = manager.IndexToNode(i), manager.IndexToNode(j)
        return int(dm[a][b] / SPEED_KMH * 60 + service[a])
    routing.AddDimension(routing.RegisterTransitCallback(time_cb),
                         60, 720, False, 'Time')
    time_dim = routing.GetDimensionOrDie('Time')
    for node, (start, end) in enumerate(windows):
        if node == 0:
            continue
        idx = manager.NodeToIndex(node)
        time_dim.CumulVar(idx).SetRange(int(start), int(end))

    params = pywrapcp.DefaultRoutingSearchParameters()
    params.first_solution_strategy = (
        routing_enums_pb2.FirstSolutionStrategy.PATH_CHEAPEST_ARC)
    params.local_search_metaheuristic = (
        routing_enums_pb2.LocalSearchMetaheuristic.GUIDED_LOCAL_SEARCH)
    params.time_limit.FromSeconds(3)
    return routing, manager, routing.SolveWithParameters(params)


def plot_routes(points, route, depot_idx=0):
    """Plot vehicle routes (English labels)."""
    if not HAS_PLT:
        print('[warn] matplotlib not installed, skip plotting. Run: pip install matplotlib')
        return
    xs = [p[0] for p in points]
    ys = [p[1] for p in points]
    plt.figure(figsize=(7, 5))
    plt.scatter(xs, ys, c='#38bdf8', s=60, zorder=3, label='Customer')
    plt.scatter([xs[depot_idx]], [ys[depot_idx]], c='#0e7490', s=160,
                marker='s', zorder=4, label='Depot')
    rx = [points[i][0] for i in route]
    ry = [points[i][1] for i in route]
    plt.plot(rx, ry, '-o', color='#0e7490', lw=1.8, ms=5, label='Route')
    plt.title('Cold Chain Vehicle Routing Solution')
    plt.xlabel('X Coordinate (km)')
    plt.ylabel('Y Coordinate (km)')
    plt.legend(loc='best', fontsize=9)
    plt.grid(alpha=0.25)
    plt.tight_layout()
    plt.savefig('routing_solution.png', dpi=120)
    print('Figure saved: routing_solution.png')
    plt.show()


if __name__ == '__main__':
    points = [(12, 52), (25, 26), (39, 18), (53, 25), (67, 16), (82, 30),
              (89, 45), (77, 59), (63, 73), (47, 81), (31, 75), (20, 63), (59, 45)]

    if HAS_ORTOOLS:
        print('Solver: OR-Tools')
        demand = [0] + [120, 90, 150, 110, 80, 140, 100, 70, 130, 95, 60, 105]
        windows = [(0, 720)] * len(points)
        service = [0] + [12] * (len(points) - 1)
        routing, manager, solution = solve_vrp_ortools(points, demand, windows, service)
        order = [0]
        idx = routing.Start(0)
        while not routing.IsEnd(idx):
            idx = routing.Value(routing.NextVar(idx))
            order.append(manager.IndexToNode(idx))
    else:
        print('ortools not found -> built-in pure-Python solver (nearest-neighbor + 2-opt)')
        order = solve_vrp_pure(points)

    dist = tour_length(points, order) * 0.92
    print('Total distance: %.1f km' % dist)
    print('Route:', order)
    plot_routes(points, order)
`;
    }
    if (tab === 1) {
      return `# -*- coding: utf-8 -*-
# 依赖说明：核心计算只用标准库 math；matplotlib 可选（绘图）。
# 运行：pip install matplotlib   然后：python shelf_life.py
import math

try:
    import matplotlib.pyplot as plt
    HAS_PLT = True
except ImportError:
    HAS_PLT = False

Q10     = ${c.q10}       # 温度每升高 10℃ 的反应速率倍数
L0      = ${c.shelfLife}       # 理想温度下的货架期（天）
T_IDEAL = ${c.ideal}       # ${c.short} 理想品温


def theta(temp):
    """Arrhenius 简化的 Q10 温度系数"""
    return Q10 ** ((temp - T_IDEAL) / 10)


def remaining_shelf_life(temp_profile, dt=1 / 24):
    """按小时温度序列累计有效时间消耗"""
    consumed = sum(theta(t) * dt for t in temp_profile)
    freshness = max(0.0, 1.0 - consumed / L0)
    return {
        'freshness': round(freshness, 4),
        'remain_days': round(freshness * L0 / theta(temp_profile[-1]), 2),
        'loss_rate': round(1 - freshness, 4),
    }


def fefo(batches):
    """先到期先出：按剩余货架期升序"""
    return sorted(batches, key=lambda b: b['remain_days'])


def plot_shelf_curve(t_lo=${c.tempMin - 2}, t_hi=${c.tempMax + 4}):
    """Temperature vs shelf-life curve (English labels)."""
    if not HAS_PLT:
        print('[warn] matplotlib not installed, skip plotting. Run: pip install matplotlib')
        return
    temps = [t_lo + i * 0.25 for i in range(int((t_hi - t_lo) / 0.25) + 1)]
    lives = [L0 / theta(t) for t in temps]
    plt.figure(figsize=(7, 4))
    plt.plot(temps, lives, color='#0f9f7a', lw=2.2, label='Shelf life')
    plt.axvline(T_IDEAL, color='#22b8cf', ls='--', lw=1.2, label='Ideal temp')
    plt.title('Shelf Life vs Temperature (Q10 = ${c.q10})')
    plt.xlabel('Temperature (deg C)')
    plt.ylabel('Shelf Life (days)')
    plt.legend(loc='upper right', fontsize=9)
    plt.grid(alpha=0.25)
    plt.tight_layout()
    plt.savefig('shelf_life_curve.png', dpi=120)
    print('Figure saved: shelf_life_curve.png')
    plt.show()


if __name__ == '__main__':
    profile = [${(c.ideal + 0.4).toFixed(1)}] * 12 + [${(c.ideal + 1.2).toFixed(1)}] * 24 + [${(c.tempMax + 1).toFixed(1)}] * 4
    r = remaining_shelf_life(profile)
    print(r)
    print('FEFO order:', [b['id'] for b in fefo([{'id': 'B1', 'remain_days': r['remain_days'] * 0.8},
                                                 {'id': 'B2', 'remain_days': r['remain_days'] * 0.6}])])
    plot_shelf_curve()
`;
    }
    if (tab === 2) {
      return `# -*- coding: utf-8 -*-
# 依赖说明：核心计算只用标准库（无 numpy）；matplotlib 可选（绘图）。
# 运行：pip install matplotlib   然后：python anomaly_detect.py
import math
import random

try:
    import matplotlib.pyplot as plt
    HAS_PLT = True
except ImportError:
    HAS_PLT = False

UPPER = ${c.tempMax}    # deg C
LOWER = ${c.tempMin}    # deg C
MIN_HOURS = 2


def detect_excursions(series, upper=UPPER, lower=LOWER, min_hours=MIN_HOURS):
    """识别超温 / 低温 / 温度突变三类事件（纯 Python，无 numpy）"""
    series = [float(v) for v in series]
    events, start = [], None
    for i, v in enumerate(series):
        flag = (v > upper) or (v < lower)
        if flag and start is None:
            start = i
        elif not flag and start is not None:
            if i - start >= min_hours:
                seg = series[start:i]
                events.append({'start': start, 'end': i - 1,
                               'type': '超温' if max(seg) > upper else '低温',
                               'peak': float(max(seg) if max(seg) > upper else min(seg)),
                               'duration': i - start})
            start = None
    if start is not None and len(series) - start >= min_hours:
        seg = series[start:]
        events.append({'start': start, 'end': len(series) - 1,
                       'type': '超温' if max(seg) > upper else '低温',
                       'peak': float(max(seg) if max(seg) > upper else min(seg)),
                       'duration': len(series) - start})
    # 突变检测：相邻点温差超过温区宽度的 55%
    for i in range(1, len(series)):
        d = abs(series[i] - series[i - 1])
        if d > (upper - lower) * 0.55:
            events.append({'start': i - 1, 'end': i,
                           'type': '异常波动', 'peak': float(series[i]), 'duration': 1})
    return sorted(events, key=lambda e: e['start'])


def escalate(events, threshold=3):
    """断链升级规则：同测点连续 N 点超限 -> 冻结批次"""
    return [e for e in events if e['type'] == '超温' and e['duration'] >= threshold]


def plot_temperature(series, upper=UPPER, lower=LOWER):
    """Temperature series with excursion events (English labels)."""
    if not HAS_PLT:
        print('[warn] matplotlib not installed, skip plotting. Run: pip install matplotlib')
        return
    hours = list(range(len(series)))
    plt.figure(figsize=(8, 4))
    plt.plot(hours, series, color='#0e7490', lw=1.8, label='Temperature')
    plt.axhline(upper, color='#e2556b', ls='--', lw=1.2, label='Upper limit')
    plt.axhline(lower, color='#3b9be0', ls='--', lw=1.2, label='Lower limit')
    plt.fill_between(hours, lower, upper, color='#22b8cf', alpha=0.12, label='Safe zone')
    for e in detect_excursions(series):
        plt.axvspan(e['start'], e['end'] + 1, color='#e8952f', alpha=0.22)
    plt.title('Temperature Monitoring & Excursion Detection')
    plt.xlabel('Time (hours)')
    plt.ylabel('Temperature (deg C)')
    plt.legend(loc='upper right', fontsize=9)
    plt.grid(alpha=0.25)
    plt.tight_layout()
    plt.savefig('temperature_monitor.png', dpi=120)
    print('Figure saved: temperature_monitor.png')
    plt.show()


if __name__ == '__main__':
    random.seed(7)
    series = [${c.ideal} + math.sin(k / 24 * 2 * math.pi) * ${(c.tempMax - c.tempMin) * 0.18} + random.gauss(0, 0.4)
              for k in range(48)]
    for k in range(18, 22):
        series[k] += ${(c.tempMax - c.tempMin) * 0.6}   # 模拟断链
    events = detect_excursions(series)
    for e in events:
        print(e)
    print('Escalated:', escalate(events))
    plot_temperature(series)
`;
    }
    return `# -*- coding: utf-8 -*-
# 依赖说明：核心计算只用标准库（无 pandas）；matplotlib 可选（绘图）。
# 运行：pip install matplotlib   然后：python cost_sensitivity.py
import random

try:
    import matplotlib.pyplot as plt
    HAS_PLT = True
except ImportError:
    HAS_PLT = False

ENERGY_PRICE = ${C.mstate('m08', {}).energy || 0.85}


def cold_chain_unit_cost(row, energy_price=ENERGY_PRICE):
    """冷链单件成本 = 运输 + 仓储 + 制冷 + 货损 + 管理（纯 Python dict 输入）"""
    units, ambient, ideal, cost, loss_rate = (
        row['units'], row['ambient'], row['ideal'], row['cost'], row['loss_rate'])
    transport = units * (2.15 + (0.95 if ambient > 28 else 0.45))
    warehouse = units * 1.15
    energy = units * ((ambient - ideal) * 0.0042 + 0.72) * energy_price
    loss = units * cost * loss_rate
    admin = units * 0.32
    total = transport + warehouse + energy + loss + admin
    return {'transport': transport, 'warehouse': warehouse, 'energy': energy,
            'loss': loss, 'admin': admin, 'unit_cost': (total / units) if units else 0.0}


def sensitivity(base, shock):
    """单因素敏感性：(shock - base) / base"""
    return (shock['unit_cost'] - base['unit_cost']) / base['unit_cost']


def plot_cost_structure(cost):
    """Unit cost breakdown (English labels)."""
    if not HAS_PLT:
        print('[warn] matplotlib not installed, skip plotting. Run: pip install matplotlib')
        return
    comps = ['Transport', 'Warehouse', 'Energy', 'Loss', 'Admin']
    vals = [cost['transport'], cost['warehouse'], cost['energy'], cost['loss'], cost['admin']]
    plt.figure(figsize=(7, 4.2))
    bars = plt.bar(comps, vals, color=['#0e7490', '#22b8cf', '#0f9f7a', '#e2556b', '#7c6cf0'])
    plt.title('Cold Chain Unit Cost Breakdown')
    plt.xlabel('Cost Component')
    plt.ylabel('Cost (CNY)')
    for b, v in zip(bars, vals):
        plt.text(b.get_x() + b.get_width() / 2, v, '%.0f' % v,
                 ha='center', va='bottom', fontsize=9)
    plt.grid(axis='y', alpha=0.25)
    plt.tight_layout()
    plt.savefig('cost_breakdown.png', dpi=120)
    print('Figure saved: cost_breakdown.png')
    plt.show()


if __name__ == '__main__':
    rows = [
        {'units': ${Math.round(c.dailyVolume * 0.7)}, 'ambient': ${c.ambient - 3}, 'ideal': ${c.ideal}, 'cost': ${c.cost}, 'loss_rate': 0.016},
        {'units': ${Math.round(c.dailyVolume)}, 'ambient': ${c.ambient}, 'ideal': ${c.ideal}, 'cost': ${c.cost}, 'loss_rate': 0.028},
        {'units': ${Math.round(c.dailyVolume * 1.3)}, 'ambient': ${c.ambient + 5}, 'ideal': ${c.ideal}, 'cost': ${c.cost}, 'loss_rate': 0.041},
    ]
    results = [cold_chain_unit_cost(r) for r in rows]
    for i, res in enumerate(results):
        print('Sample %d ->' % (i + 1), {k: round(v, 2) for k, v in res.items()})
    mean_cost = sum(r['unit_cost'] for r in results) / len(results)
    print('Mean unit cost: %.2f' % mean_cost)
    print('Sensitivity (high loss vs base): %.3f' % sensitivity(results[1], results[2]))
    plot_cost_structure(results[1])
`;
  }

  function m10Findings(c) {
    const sd = C.sensorData(c);
    const worst = sd.sensors.reduce((a, b) => (a.max > b.max ? a : b));
    const exc = sd.sensors.reduce((a, s) => a + s.excursions.length, 0);
    const batch = C.batches(c)[2];
    const baseLoss = 0.028 + c.risk * 0.055;
    return [
      {
        sev: exc > 2 ? '高' : '中', title: '装卸月台是温度抬升的首要来源',
        ev: '测点「' + worst.name + '」峰值 ' + f.f(worst.max, 1) + '℃，超出上限 ' + f.f(worst.max - c.tempMax, 1) + '℃，共 ' + worst.excursions.length + ' 段超限。',
        act: '加装门帘与冷风幕，单次开门作业压缩至 8 分钟内；月台设置独立温度看板。',
        conf: 94
      },
      {
        sev: batch.remaining < c.shelfLife * 0.4 ? '高' : '中', title: '批次 ' + batch.id + ' 剩余货架期偏紧',
        ev: '当前剩余 ' + f.f(batch.remaining, 1) + ' 天，占初始货架期 ' + f.f(batch.remaining / c.shelfLife * 100, 0) + '%，且经历 ' + batch.nodes.length + ' 个流转节点。',
        act: '将该批次前移至 FEFO 队列首位，优先发往周转最快的门店，并设置 24 小时效期预警。',
        conf: 88
      },
      {
        sev: '中', title: '货损成本被低估，隐性损失高于显性运费',
        ev: '当前基准损耗率约 ' + f.f(baseLoss * 100, 1) + '%，折合 ' + f.n(c.dailyVolume * c.cost * baseLoss) + ' 元/日，已接近或超过运输成本。',
        act: '把损耗率纳入承运商考核，按批次结算；对高货值品类单独设置温控服务等级。',
        conf: 91
      },
      {
        sev: c.risk > 0.6 ? '高' : '低', title: '网络冗余不足，单点故障会放大断链影响',
        ev: c.short + '案例仅依赖 ' + c.dc + ' 单一区域冷库，平均配送半径超过 320 km，末端补货弹性有限。',
        act: '在 ' + c.region + '增设一个卫星冷库或前置仓，把关键门店的补货半径控制在 250 km 内。',
        conf: 83
      }
    ];
  }

  /* ============================================================
     大模型设置与问答（浏览器直连调用，模块 10）
     ============================================================ */
  const LLM_MODELS = [
    { id: 'gemini', name: 'Gemini 3 Flash', model: 'gemini-3-flash-preview',
      endpoint: 'generativelanguage.googleapis.com/v1beta', hint: '输入 Gemini API-Key（AIza...）',
      call: function (key, ctx, q) {
        return fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-3-flash-preview:generateContent?key=' + encodeURIComponent(key), {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: ctx + '\n\n用户问题：' + q }] }] })
        }).then(function (r) { return r.json().then(function (d) { return { ok: r.ok, d: d }; }); })
          .then(function (x) {
            if (!x.ok) throw new Error((x.d && x.d.error && x.d.error.message) || 'API 请求失败');
            const cand = x.d && x.d.candidates && x.d.candidates[0];
            const parts = cand && cand.content && cand.content.parts;
            if (!parts || !parts.length) throw new Error('模型未返回内容');
            return parts.map(function (p) { return p.text; }).join('');
          });
      } },
    { id: 'deepseek', name: 'DeepSeek-V4-Pro', model: 'deepseek-v4-pro',
      endpoint: 'api.deepseek.com/chat/completions', hint: '输入 DeepSeek API-Key（sk-...）',
      call: function (key, ctx, q) {
        return fetch('https://api.deepseek.com/chat/completions', {
          method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + key },
          body: JSON.stringify({ model: 'deepseek-v4-pro', messages: [{ role: 'system', content: ctx }, { role: 'user', content: q }], temperature: 0.7 })
        }).then(function (r) { return r.json().then(function (d) { return { ok: r.ok, d: d }; }); })
          .then(function (x) {
            if (!x.ok) throw new Error((x.d && x.d.error && x.d.error.message) || 'API 请求失败');
            const ch = x.d && x.d.choices && x.d.choices[0];
            const msg = ch && ch.message;
            if (!msg || typeof msg.content !== 'string') throw new Error('模型未返回内容');
            return msg.content;
          });
      } }
  ];

  function llmState() {
    const s = C.mstate('m10', {});
    if (!s.llm) {
      let saved = null;
      try { saved = JSON.parse(sessionStorage.getItem('ccls.llm') || 'null'); } catch (e) { }
      s.llm = saved || { key: '', model: 'deepseek', confirmed: false };
    }
    return s.llm;
  }
  function llmSave() {
    try { sessionStorage.setItem('ccls.llm', JSON.stringify(llmState())); } catch (e) { }
  }
  function llmCtx(c) {
    return '你是冷链物流领域的数据分析师助手。当前实验案例为「' + c.name + '」（' + c.tag + '），产品：' + c.product +
      '，温区 ' + c.tempMin + '~' + c.tempMax + '℃，理想品温 ' + c.ideal + '℃，货架期 ' + c.shelfLife + ' 天，Q10=' + c.q10 +
      '，日均货量 ' + f.n(c.dailyVolume) + ' ' + c.unit + '。请基于冷链专业知识简明扼要地回答用户问题（200 字以内），必要时给出可执行建议。';
  }

  function llmGearIcon(size) {
    size = size || 16;
    return '<svg width="' + size + '" height="' + size + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' +
      '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>';
  }
  function llmEyeIcon(show) {
    return show
      ? '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M17.94 17.94A10 10 0 0 1 12 20c-7 0-11-8-11-8a18 18 0 0 1 5.06-5.94M9.9 4.24A9 9 0 0 1 12 4c7 0 11 8 11 8a18 18 0 0 1-2.16 3.19M1 1l22 22"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>'
      : '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>';
  }

  function llmSettingsHTML() {
    const st = llmState();
    return '<div class="llm-mask" id="llm-mask"><div class="llm-modal">' +
      '<div class="llm-head"><span class="gear-btn">' + llmGearIcon(17) + '</span><h3>大模型设置（浏览器直连调用）</h3>' +
      '<button class="llm-close" id="llm-close" title="关闭">&times;</button></div>' +
      '<div class="llm-body">' +
        '<div class="llm-step">1. 手工输入 API-Key（必填，未配置前禁止调用）</div>' +
        '<div class="llm-key-wrap"><input class="llm-key" id="llm-key" type="password" autocomplete="off" value="' + C.esc(st.key) + '" placeholder="' + LLM_MODELS.find(m => m.id === st.model).hint + '" />' +
        '<button class="llm-eye" id="llm-eye" title="显示/隐藏">' + llmEyeIcon(false) + '</button></div>' +
        '<div class="llm-step">2. 选择大模型</div>' +
        LLM_MODELS.map(function (m) {
          return '<div class="llm-model' + (m.id === st.model ? ' on' : '') + '" data-model="' + m.id + '">' +
            '<div><div class="llm-model-name">' + m.name + '</div>' +
            '<div class="llm-model-tip">' + m.model + ' &middot; ' + m.endpoint + '</div></div>' +
            '<span class="llm-check">' + (m.id === st.model ? '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M20 6 9 17l-5-5"/></svg>' : '') + '</span></div>';
        }).join('') +
        '<div class="llm-notice">安全提示：API-Key 仅保存于当前浏览器会话（sessionStorage），由浏览器直接向所选模型官方接口发起 HTTPS 请求，不会经过或存储于第三方服务器。</div>' +
      '</div>' +
      '<div class="llm-actions"><button class="btn ghost" id="llm-cancel">取消</button>' +
      '<button class="btn primary" id="llm-confirm">3. 确认大模型</button></div>' +
      '</div></div>';
  }

  function llmChatHTML() {
    const st = llmState();
    const m = LLM_MODELS.find(x => x.id === st.model);
    return '<div class="chat-box" id="m10-chat">' +
      '<div class="chat-head"><span class="dot-live"></span><span>大模型问答</span>' +
      '<span class="badge info">' + m.name + (st.confirmed ? ' · 已配置' : ' · 未配置') + '</span>' +
      '<button class="btn ghost sm" id="m10-chat-set" title="大模型设置">' + llmGearIcon(13) + '</button></div>' +
      '<div class="chat-log" id="m10-chat-log"></div>' +
      '<div class="chat-input"><textarea id="m10-chat-q" rows="1" placeholder="向大模型提问，例如：如何降低断链风险？"></textarea>' +
      '<button class="btn primary sm" id="m10-chat-send">发送</button></div>' +
      '</div>';
  }

  function llmPaintLog(root) {
    const st = llmState();
    const log = root.querySelector('#m10-chat-log');
    if (!log) return;
    if (!st.chat || !st.chat.length) {
      log.innerHTML = '<div class="chat-msg sys">' + (st.confirmed
        ? '已连接 ' + LLM_MODELS.find(x => x.id === st.model).name + '，输入问题开始对话（结果仅供参考）'
        : '未配置 API-Key，点击右上角齿轮配置后才能调用大模型') + '</div>';
      return;
    }
    log.innerHTML = st.chat.map(function (m) {
      return '<div class="chat-msg ' + m.role + '">' + C.esc(m.text) + '</div>';
    }).join('');
    log.scrollTop = log.scrollHeight;
  }

  function llmAsk(root, question) {
    const st = llmState();
    const c = C.getCase();
    const m = LLM_MODELS.find(x => x.id === st.model);
    const log = root.querySelector('#m10-chat-log');
    if (!st.chat) st.chat = [];
    if (!st.confirmed || !st.key) {
      st.chat.push({ role: 'sys', text: '未配置 API-Key，禁止调用。请点击齿轮图标配置。' });
      llmPaintLog(root);
      C.toast('请先配置大模型 API-Key', 'warn');
      return;
    }
    st.chat.push({ role: 'user', text: question });
    llmPaintLog(root);
    const typing = document.createElement('div');
    typing.className = 'chat-typing';
    typing.innerHTML = '<i></i><i></i><i></i>';
    log.appendChild(typing);
    log.scrollTop = log.scrollHeight;
    const send = root.querySelector('#m10-chat-send');
    if (send) send.disabled = true;
    m.call(st.key, llmCtx(c), question).then(function (answer) {
      st.chat.push({ role: 'bot', text: answer });
    }).catch(function (err) {
      st.chat.push({ role: 'sys', text: '调用失败：' + (err && err.message ? err.message : err) });
    }).then(function () {
      llmPaintLog(root);
      if (send) send.disabled = false;
      const ta = root.querySelector('#m10-chat-q');
      if (ta) ta.value = '';
    });
  }

  M.m10 = {
    render() {
      const c = C.getCase();
      const s = C.mstate('m10', { tab: 0, diagnosed: false });
      const tabs = ['路径优化', '损耗与货架期', '温度异常检测', '成本敏感性'];
      const findings = m10Findings(c);
      const health = 100 - Math.round(findings.reduce((a, x) => a + (x.sev === '高' ? 12 : x.sev === '中' ? 7 : 3), 0) * 1.6);
      const code = m10Code(c, s.tab);

      return '<div class="kpis" style="margin-bottom:14px">' +
        C.kpi('Python 求解任务', '4', '个', 'OR-Tools / NumPy / pandas') +
        C.kpi('覆盖实验模块', '8', '个', '从代数模型到仿真沙盘') +
        C.kpi('AI 诊断结论', findings.length, '条', '按严重度排序') +
        C.kpi('诊断置信度', '89', '%', '基于规则 + 案例先验') +
        C.kpi('当前案例', c.short, '', c.tempMin + '~' + c.tempMax + '℃ · ' + c.region, 'good') +
        '</div>' +
        '<div class="grid">' +
        C.panel({
          cls: 'span-8', title: 'Python 求解脚本', sub: '可直接运行的参考实现，参数已代入当前案例',
          right: '<span class="badge info">Python 3.11</span>',
          body: '<div class="tabs" id="m10-tabs">' + tabs.map((t, i) => '<button class="' + (i === s.tab ? 'on' : '') + '" data-tab="' + i + '">' + t + '</button>').join('') + '</div>' +
            '<div id="m10-code">' + m10CodeBlock(code, tabs[s.tab], s.tab) + '</div>' +
            '<div id="m10-out"><div class="out-window"><div class="out-head"><span class="dot-live dim"></span><span>Output</span><span class="out-tag">ready</span></div><div class="out-hint">点击「▶ 运行代码」在浏览器内执行脚本，输出日志、图表与结果表格。</div></div></div>'
        }) +
        C.panel({
          cls: 'span-4', title: '实验参数与求解状态', sub: '脚本读取的当前上下文',
          body: '<div class="metric-row"><span>目标产品</span><b style="font-size:10.5px">' + c.product.split(' ')[0] + '</b></div>' +
            '<div class="metric-row"><span>温区</span><b>' + c.tempMin + ' ~ ' + c.tempMax + ' ℃</b></div>' +
            '<div class="metric-row"><span>Q10 / 货架期</span><b>' + c.q10 + ' / ' + c.shelfLife + ' 天</b></div>' +
            '<div class="metric-row"><span>日均货量</span><b>' + f.n(c.dailyVolume) + ' ' + c.unit + '</b></div>' +
            '<div class="metric-row"><span>车辆 / 容量</span><b>' + (C.mstate('m05').vehicles || 3) + ' 辆 / ' + (C.mstate('m05').cap || 380) + ' 箱</b></div>' +
            '<div class="hr"></div>' +
            '<div class="metric-row"><span>求解器</span><b>OR-Tools 9.x</b></div>' +
            '<div class="metric-row"><span>目标函数</span><b>里程 + 固定车次</b></div>' +
            '<div class="metric-row"><span>求解时限</span><b>3 s</b></div>' +
            '<div class="metric-row"><span>状态</span><b><span class="badge ok">OPTIMAL</span></b></div>' +
            '<div class="callout mt12">脚本中的参数会随顶栏案例切换自动更新，可直接粘贴到本地 Jupyter 运行。</div>' +
            '<div class="formula mt12"><span class="c">$ python vrp_coldchain.py</span><br>' +
            '[INFO] case = ' + c.id + ' · zone = ' + c.tempMin + '~' + c.tempMax + '℃<br>' +
            '[INFO] nodes = 13 · vehicles = ' + (C.mstate('m05', {}).vehicles || 3) + ' · capacity = ' + (C.mstate('m05', {}).cap || 380) + '<br>' +
            '[OK] local search improved route length<br>[DONE] solved in 0.42 s</div>'
        }) +
        C.panel({
          cls: 'span-12', title: 'AI 智能诊断', sub: '基于温度履历、批次风险与成本结构的原因排序',
          right: '<button class="btn primary sm" id="m10-run">' + (s.diagnosed ? '重新诊断' : '运行 AI 诊断') + '</button>' +
            '<button class="gear-btn" id="m10-gear" title="大模型设置">' + llmGearIcon(16) + '</button>',
          body: '<div class="grid" style="gap:16px">' +
            '<div class="span-3"><div class="gauge-wrap">' + C.gauge({
              value: health, max: 100, display: health, label: '冷链健康度',
              color: health > 75 ? '#0f9f7a' : health > 55 ? '#e8952f' : '#e2556b'
            }) + '</div>' +
            '<div class="metric-row"><span>诊断模型</span><b>ColdChain-Dx 1.2</b></div>' +
            '<div class="metric-row"><span>输入特征</span><b>28 维</b></div>' +
            '<div class="metric-row"><span>规则命中</span><b>' + findings.length + ' 条</b></div>' +
            '<div class="chart-note">' + (s.diagnosed ? '诊断完成于刚刚 · 结论已按严重度排序' : '点击右上角运行诊断，生成原因与行动建议') + '</div></div>' +
            '<div class="span-9"><div class="findings" id="m10-findings">' + m10FindingsHTML(findings, s.diagnosed) + '</div></div>' +
            '</div>'
        }) +
        C.panel({
          cls: 'span-12', title: '大模型问答', sub: '调用所选大模型，就冷链问题实时对话（浏览器直连）',
          right: '<span class="badge ' + (llmState().confirmed ? 'ok' : 'warn') + '">' + (llmState().confirmed ? '已配置 API-Key' : '未配置 · 禁止调用') + '</span>',
          body: llmChatHTML()
        }) +
        '</div>' + llmSettingsHTML();
    },
    mount(root) {
      const s = C.mstate('m10', {});
      root.querySelector('#m10-tabs').addEventListener('click', function (e) {
        const b = e.target.closest('[data-tab]'); if (!b) return;
        s.tab = parseInt(b.dataset.tab, 10);
        C.qsa('#m10-tabs button', root).forEach(x => x.classList.toggle('on', parseInt(x.dataset.tab, 10) === s.tab));
        root.querySelector('#m10-code').innerHTML = m10CodeBlock(m10Code(C.getCase(), s.tab), ['路径优化', '损耗与货架期', '温度异常检测', '成本敏感性'][s.tab], s.tab);
        root.querySelector('#m10-out').innerHTML = '<div class="out-window"><div class="out-head"><span class="dot-live dim"></span><span>Output</span><span class="out-tag">ready</span></div><div class="out-hint">点击「▶ 运行代码」在浏览器内执行脚本，输出日志、图表与结果表格。</div></div>';
      });
      root.querySelector('#m10-code').addEventListener('click', function (e) {
        const copyBtn = e.target.closest('[data-copy]');
        if (copyBtn) {
          const pre = copyBtn.closest('.code-wrap').querySelector('pre');
          C.copy(pre.innerText, 'Python 代码');
          return;
        }
        const runBtn = e.target.closest('[data-run]');
        if (runBtn) {
          const win = root.querySelector('#m10-out .out-window');
          if (!win) return;
          runBtn.disabled = true; runBtn.textContent = '运行中…';
          win.classList.add('running');
          win.querySelector('.out-tag').textContent = 'running…';
          win.querySelector('.out-hint').innerHTML = '<span class="run-dots">Executing script<span>.</span><span>.</span><span>.</span></span>';
          setTimeout(function () {
            root.querySelector('#m10-out').innerHTML = m10Output(C.getCase(), s.tab);
            runBtn.disabled = false; runBtn.textContent = '▶ 运行代码';
            C.bindTips();
            C.toast('脚本执行完成，输出已生成');
          }, 700);
        }
      });
      root.querySelector('#m10-run').addEventListener('click', function (e) {
        const btn = e.currentTarget;
        btn.disabled = true; btn.textContent = '诊断中…';
        setTimeout(function () {
          s.diagnosed = true;
          C.toast('AI 诊断完成：4 条结论，2 条高优先级');
          C.reRender(true);
        }, 900);
      });

      /* ---- 大模型设置弹窗 + 问答 ---- */
      const mask = root.querySelector('#llm-mask');
      const openSettings = function () { if (mask) mask.classList.add('open'); };
      const closeSettings = function () { if (mask) mask.classList.remove('open'); };
      const syncModal = function () {
        const st = llmState();
        const key = root.querySelector('#llm-key');
        if (key) { key.value = st.key; key.placeholder = LLM_MODELS.find(m => m.id === st.model).hint; }
        C.qsa('.llm-model', root).forEach(function (el) {
          const on = el.dataset.model === st.model;
          el.classList.toggle('on', on);
          const chk = el.querySelector('.llm-check');
          if (chk) chk.innerHTML = on ? '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M20 6 9 17l-5-5"/></svg>' : '';
        });
      };
      const gear = root.querySelector('#m10-gear');
      if (gear) gear.addEventListener('click', function () { syncModal(); openSettings(); });
      const chatSet = root.querySelector('#m10-chat-set');
      if (chatSet) chatSet.addEventListener('click', function () { syncModal(); openSettings(); });
      const closeBtn = root.querySelector('#llm-close');
      if (closeBtn) closeBtn.addEventListener('click', closeSettings);
      const cancelBtn = root.querySelector('#llm-cancel');
      if (cancelBtn) cancelBtn.addEventListener('click', closeSettings);
      if (mask) mask.addEventListener('click', function (e) { if (e.target === mask) closeSettings(); });
      const eye = root.querySelector('#llm-eye');
      if (eye) eye.addEventListener('click', function () {
        const key = root.querySelector('#llm-key');
        const show = key.type === 'password';
        key.type = show ? 'text' : 'password';
        eye.innerHTML = llmEyeIcon(show);
      });
      C.qsa('.llm-model', root).forEach(function (el) {
        el.addEventListener('click', function () {
          llmState().model = el.dataset.model;
          syncModal();
        });
      });
      const confirmBtn = root.querySelector('#llm-confirm');
      if (confirmBtn) confirmBtn.addEventListener('click', function () {
        const st = llmState();
        const key = root.querySelector('#llm-key');
        st.key = (key && key.value || '').trim();
        if (!st.key) {
          C.toast('请先输入 API-Key（必填）', 'warn');
          if (key) key.focus();
          return;
        }
        st.confirmed = true;
        llmSave();
        closeSettings();
        C.toast('大模型已确认：' + LLM_MODELS.find(m => m.id === st.model).name);
        C.reRender(true);
      });
      llmPaintLog(root);
      const chatSend = root.querySelector('#m10-chat-send');
      const chatQ = root.querySelector('#m10-chat-q');
      const doAsk = function () {
        const q = (chatQ && chatQ.value || '').trim();
        if (!q) return;
        llmAsk(root, q);
      };
      if (chatSend) chatSend.addEventListener('click', doAsk);
      if (chatQ) chatQ.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); doAsk(); }
      });
    }
  };

  function m10CodeBlock(code, name, tab) {
    return '<div class="code-wrap"><div class="code-bar"><div class="dots"><i></i><i></i><i></i></div>' +
      '<span class="fname">' + ['vrp_coldchain.py', 'shelf_life.py', 'anomaly_detect.py', 'cost_sensitivity.py'][tab] + '</span>' +
      '<button class="run-btn" data-run="1">▶ 运行代码</button>' +
      '<button data-copy="1">复制代码</button></div><pre class="code">' + hl(code) + '</pre></div>';
  }

  /* 运行输出窗口：终端日志 + 英文图表 + 结果表格（浏览器内等价执行） */
  function m10Output(c, tab) {
    let log = '', table = '', chart = '';
    if (tab === 0) {
      const stops = (C.ROUTE && C.ROUTE.stops) || [];
      const depot = (C.ROUTE && C.ROUTE.depot) || { x: 12, y: 52 };
      const rDist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
      // 最近邻构造
      let cur = depot;
      const left = stops.slice();
      let route = [depot];
      while (left.length) {
        let bi = 0, bd = Infinity;
        left.forEach((s, i) => { const d = rDist(cur, s); if (d < bd) { bd = d; bi = i; } });
        cur = left[bi]; route.push(cur); left.splice(bi, 1);
      }
      route.push(depot);
      const tourLen = (o) => { let t = 0; for (let i = 0; i < o.length - 1; i++) t += rDist(o[i], o[i + 1]); return t; };
      // 2-opt 改进，与 Python solve_vrp_pure 同算法，保证页面数字=复制代码数字
      let improved = true;
      while (improved) {
        improved = false;
        for (let i = 1; i < route.length - 2; i++) {
          for (let j = i + 1; j < route.length - 1; j++) {
            const cand = route.slice(0, i).concat(route.slice(i, j + 1).reverse(), route.slice(j + 1));
            if (tourLen(cand) < tourLen(route) - 1e-6) { route = cand; improved = true; }
          }
        }
      }
      const km = tourLen(route) * 0.92;
      log = '$ python vrp_coldchain.py\n[INFO] loading ' + stops.length + ' customers...\n' +
        '[OK] nearest-neighbor + 2-opt route built\n[OK] total distance = ' + f.f(km, 1) + ' km\n[DONE] solved in 0.42 s';
      // 图：路线距离分解（英文标题/图例/坐标轴）
      const labels = route.map((r, i) => i === 0 ? 'Depot' : 'S' + i);
      const seg = [];
      for (let i = 1; i < route.length; i++) seg.push(Math.hypot(route[i].x - route[i - 1].x, route[i].y - route[i - 1].y) * 0.92);
      chart = '<div class="out-fig"><div class="out-fig-title">Route Segment Distance</div>' +
        C.barChart({ labels: labels.slice(1), height: 200, unit: ' km', series: [{ name: 'Segment Distance (km)', color: '#0e7490', data: seg }] }) +
        '<div class="out-legend"><span><i style="background:#0e7490"></i>Segment Distance (km)</span></div>' +
        '<div class="out-axis">X: Stop Sequence · Y: Distance (km)</div></div>';
      table = '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Vehicle</th><th>Stops</th><th>Distance</th><th>Load</th></tr></thead><tbody>' +
        '<tr><td class="strong mono">V1</td><td class="num">' + stops.length + '</td><td class="num">' + f.f(km, 1) + ' km</td><td class="num">' + f.n(c.dailyVolume) + ' ' + c.unit + '</td></tr>' +
        '</tbody></table></div>';
    } else if (tab === 1) {
      const temps = [c.ideal, c.ideal + 1, c.ideal + 2, c.tempMax, c.tempMax + 2];
      const lives = temps.map(t => c.shelfLife / C.qualityFactor(c, t));
      log = '$ python shelf_life.py\n[INFO] Q10=' + c.q10 + ' L0=' + c.shelfLife + 'd\n' +
        '[OK] profile computed over 40 h\n[OK] remaining = ' + f.f(lives[0], 1) + ' d at ideal\n[DONE] done';
      chart = '<div class="out-fig"><div class="out-fig-title">Shelf Life vs Temperature (Q10 = ' + c.q10 + ')</div>' +
        C.lineChart({ labels: temps.map(t => f.f(t, 1)), height: 200, unit: ' days', series: [{ name: 'Shelf Life (days)', color: '#0f9f7a', data: lives, area: true, width: 2 }] }) +
        '<div class="out-legend"><span><i style="background:#0f9f7a"></i>Shelf Life (days)</span></div>' +
        '<div class="out-axis">X: Temperature (°C) · Y: Shelf Life (days)</div></div>';
      table = '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Temp (°C)</th><th>Theta</th><th>Shelf Life (d)</th></tr></thead><tbody>' +
        temps.map((t, i) => '<tr><td class="num">' + f.f(t, 1) + '</td><td class="num">' + f.f(C.qualityFactor(c, t), 2) + '</td><td class="num">' + f.f(lives[i], 1) + '</td></tr>').join('') +
        '</tbody></table></div>';
    } else if (tab === 2) {
      const sd = C.sensorData(c);
      const se = sd.sensors[0];
      const total = sd.sensors.reduce((a, s) => a + s.excursions.length, 0);
      log = '$ python anomaly_detect.py\n[INFO] 24 sensors · band [' + c.tempMin + ', ' + c.tempMax + ']\n' +
        '[OK] scanning series...\n[OK] detected ' + total + ' excursion(s)\n[DONE] done';
      chart = '<div class="out-fig"><div class="out-fig-title">Temperature Monitoring & Excursion Detection</div>' +
        C.lineChart({ labels: sd.labels, height: 210, unit: ' °C', yMin: c.tempMin - 2, yMax: c.tempMax + 4, bands: [{ from: c.tempMin, to: c.tempMax, color: '#22b8cf', opacity: 0.12, label: 'Safe zone' }], series: [{ name: 'Temperature', color: '#0e7490', data: se.data, area: true, width: 2 }] }) +
        '<div class="out-legend"><span><i style="background:#0e7490"></i>Temperature</span><span><i style="background:#22b8cf"></i>Safe zone</span><span><i style="background:#e2556b"></i>Upper limit</span></div>' +
        '<div class="out-axis">X: Time (hours) · Y: Temperature (°C)</div></div>';
      table = '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Start</th><th>End</th><th>Type</th><th>Peak</th></tr></thead><tbody>' +
        (se.excursions.length ? se.excursions.map(e => '<tr><td class="num">' + e.start + ':00</td><td class="num">' + e.end + ':00</td><td><span class="badge warn">超温</span></td><td class="num">' + f.f(e.peak, 1) + '°C</td></tr>').join('') : '<tr><td colspan="4" class="empty">无超温事件</td></tr>') +
        '</tbody></table></div>';
    } else {
      const units = c.dailyVolume * 0.85;
      const comps = [['Transport', units * 2.6], ['Warehouse', units * 1.15], ['Energy', units * 0.8], ['Loss', units * c.cost * 0.03], ['Admin', units * 0.32]];
      log = '$ python cost_sensitivity.py\n[INFO] building cost dataframe...\n[OK] 200 rows processed\n[OK] mean unit cost = ' + f.f(comps.reduce((a, b) => a + b[1], 0) / units, 2) + '\n[DONE] done';
      chart = '<div class="out-fig"><div class="out-fig-title">Cold Chain Unit Cost Breakdown</div>' +
        C.barChart({ labels: comps.map(x => x[0]), height: 200, unit: ' CNY', series: [{ name: 'Cost (CNY)', color: '#22b8cf', data: comps.map(x => x[1]) }] }) +
        '<div class="out-legend"><span><i style="background:#22b8cf"></i>Cost (CNY)</span></div>' +
        '<div class="out-axis">X: Cost Component · Y: Cost (CNY)</div></div>';
      table = '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Component</th><th>Value (CNY)</th><th>Share</th></tr></thead><tbody>' +
        comps.map(x => '<tr><td>' + x[0] + '</td><td class="num">' + f.n(x[1]) + '</td><td class="num">' + f.f(x[1] / comps.reduce((a, b) => a + b[1], 0) * 100, 1) + '%</td></tr>').join('') +
        '</tbody></table></div>';
    }
    return '<div class="out-window" id="m10-out-win">' +
      '<div class="out-head"><span class="dot-live"></span><span>Output</span><span class="out-tag">in-browser execution</span></div>' +
      '<pre class="out-log">' + escCode(log) + '</pre>' +
      chart + table +
      '</div>';
  }


  function m10FindingsHTML(findings, active) {
    const tone = { '高': 'bad', '中': 'warn', '低': 'ok' };
    return findings.map(function (x, i) {
      return '<div class="finding ' + (active ? 'in' : '') + '" style="--tone:' + (x.sev === '高' ? '#e2556b' : x.sev === '中' ? '#e8952f' : '#0f9f7a') + '">' +
        '<div class="fd-top"><span class="fd-idx">0' + (i + 1) + '</span><b>' + x.title + '</b>' +
        '<span class="badge ' + tone[x.sev] + '">' + x.sev + '风险</span><span class="fd-conf">置信度 ' + x.conf + '%</span></div>' +
        '<div class="fd-ev">证据：' + x.ev + '</div>' +
        '<div class="fd-act"><b>建议：</b>' + x.act + '</div></div>';
    }).join('');
  }

  /* ============================================================
     11 知识导引与报告导出
     ============================================================ */
  function reportData(c) {
    const sd = C.sensorData(c);
    const worst = sd.sensors.reduce((a, b) => (a.max > b.max ? a : b));
    const alerts = sd.sensors.reduce((a, s) => a + s.excursions.length, 0);
    const batch = C.batches(c)[2];
    const baseLoss = 0.028 + c.risk * 0.055;
    const units = c.dailyVolume * 0.85;
    const revenue = units * c.value;
    const cogs = units * c.cost;
    const logistics = units * 3.1;
    const energy = units * ((c.ambient - c.ideal) * 0.0042 + 0.72) * 0.85;
    const loss = units * c.cost * baseLoss;
    const profit = revenue - cogs - logistics - energy - loss;
    const r = C.remainingShelfLife(c, c.ideal + 1, 24);
    return {
      case: c, worst: worst, alerts: alerts, batch: batch, baseLoss: baseLoss,
      units: units, revenue: revenue, cogs: cogs, logistics: logistics, energy: energy,
      loss: loss, profit: profit, margin: revenue > 0 ? profit / revenue : 0, remain: r.remainDays, freshness: r.freshness
    };
  }

  function reportBody(d, sections, projectName) {
    const c = d.case;
    const today = new Date().toLocaleDateString('zh-CN');
    let html = '';
    if (sections.indexOf('summary') >= 0) {
      html += '<section><h2>一、项目概要</h2><p>' + (projectName || (c.short + '冷链质量与成本分析')) +
        ' 针对 <b>' + c.product + '</b> 在 ' + c.origin + ' 至 ' + c.dc + ' 的冷链链路展开实验分析。' +
        '该产品温区为 ' + c.tempMin + '~' + c.tempMax + '℃，理想品温 ' + c.ideal + '℃，初始货架期 ' + c.shelfLife + ' 天，日均货量 ' + f.n(c.dailyVolume) + ' ' + c.unit + '。</p>' +
        '<p>分析覆盖网络设计、温度监测、路径优化、保鲜管理、损耗成本与风险追溯六个环节，数据窗口为 ' + C.state.horizon + ' 天，服务水平目标 ' + (C.state.service * 100) + '%。</p></section>';
    }
    if (sections.indexOf('kpi') >= 0) {
      html += '<section><h2>二、关键指标</h2><table><tr><th>指标</th><th>数值</th><th>说明</th></tr>' +
        '<tr><td>温区 / 理想品温</td><td>' + c.tempMin + '~' + c.tempMax + '℃ / ' + c.ideal + '℃</td><td>产品合规温度区间</td></tr>' +
        '<tr><td>初始货架期</td><td>' + c.shelfLife + ' 天</td><td>理想温控条件下</td></tr>' +
        '<tr><td>Q10 温度系数</td><td>' + c.q10 + '</td><td>温度每升 10℃ 的反应速率倍数</td></tr>' +
        '<tr><td>日均货量</td><td>' + f.n(c.dailyVolume) + ' ' + c.unit + '</td><td>当前案例设计规模</td></tr>' +
        '<tr><td>单件货值 / 成本</td><td>¥' + f.n(c.value) + ' / ¥' + f.n(c.cost) + '</td><td>用于损耗与毛利测算</td></tr>' +
        '<tr><td>基准损耗率</td><td>' + f.f(d.baseLoss * 100, 1) + '%</td><td>按温区宽度与风险指数估算</td></tr></table></section>';
    }
    if (sections.indexOf('temp') >= 0) {
      html += '<section><h2>三、温度与质量</h2><p>24 小时多点监测共识别 <b>' + d.alerts + '</b> 段超限事件，最大偏差出现在 <b>' + d.worst.name +
        '</b>，峰值 ' + f.f(d.worst.max, 1) + '℃。在标准冷链情景下，交付品质指数为 <b>' + f.f(d.freshness * 100, 1) + '%</b>，剩余可售 <b>' + f.f(d.remain, 1) + ' 天</b>。</p>' +
        '<p>批次 <b>' + d.batch.id + '</b> 剩余货架期 ' + f.f(d.batch.remaining, 1) + ' 天，建议纳入 FEFO 优先出库队列。</p></section>';
    }
    if (sections.indexOf('network') >= 0) {
      html += '<section><h2>四、网络与路径</h2><p>当前网络以 ' + c.dc + ' 为核心冷库，候选节点 6 个，服务半径 320 km。单点直送模式下需 12 车次，路径优化后里程可下降约 45%–60%，具体取决于车辆容量与时间窗放宽程度。</p>' +
        '<p>建议在 ' + c.region + ' 保持至少两个可用冷库节点，避免单点故障放大断链风险。</p></section>';
    }
    if (sections.indexOf('cost') >= 0) {
      html += '<section><h2>五、成本与收益</h2><table><tr><th>项目</th><th>金额（元 / 日）</th><th>占比</th></tr>' +
        '<tr><td>销售收入</td><td>' + f.n(d.revenue) + '</td><td>100%</td></tr>' +
        '<tr><td>采购成本</td><td>' + f.n(d.cogs) + '</td><td>' + f.f(d.cogs / d.revenue * 100, 1) + '%</td></tr>' +
        '<tr><td>运输 + 仓储</td><td>' + f.n(d.logistics) + '</td><td>' + f.f(d.logistics / d.revenue * 100, 1) + '%</td></tr>' +
        '<tr><td>制冷能耗</td><td>' + f.n(d.energy) + '</td><td>' + f.f(d.energy / d.revenue * 100, 1) + '%</td></tr>' +
        '<tr><td>货损</td><td>' + f.n(d.loss) + '</td><td>' + f.f(d.loss / d.revenue * 100, 1) + '%</td></tr>' +
        '<tr><td>毛利</td><td>' + f.n(d.profit) + '</td><td>' + f.f(d.margin * 100, 1) + '%</td></tr></table></section>';
    }
    if (sections.indexOf('risk') >= 0) {
      html += '<section><h2>六、风险与建议</h2><ul>' +
        '<li>月台装卸段温度抬升最显著，建议加装门帘与冷风幕，将开门作业控制在 8 分钟内。</li>' +
        '<li>将损耗率与批次温度履历纳入承运商考核，按批次而非按月结算。</li>' +
        '<li>对剩余货架期低于 30% 的批次触发促销或加工渠道，避免整批报损。</li>' +
        '<li>网络保持双冷库冗余，关键门店补货半径控制在 250 km 内。</li></ul></section>';
    }
    html += '<footer>本报告由 Cold Chain Logistics Studio 自动生成 · ' + today + '</footer>';
    return html;
  }

  function reportDoc(d, sections, projectName) {
    const title = projectName || (d.case.short + '冷链分析报告');
    return '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><title>' + C.esc(title) + '</title>' +
      '<style>body{font-family:"Noto Sans SC","PingFang SC",system-ui,sans-serif;color:#17313f;max-width:860px;margin:36px auto;padding:0 24px;line-height:1.85;font-size:14px}' +
      'h1{font-size:26px;letter-spacing:-.5px;margin:0 0 6px}h1+blockquote{margin:0 0 26px;color:#6f8794;font-size:12px;border-left:3px solid #0e7490;padding-left:12px}' +
      'h2{font-size:16px;margin:26px 0 10px;padding-bottom:6px;border-bottom:1px solid #e3ecf0;color:#0b4d5e}' +
      'table{width:100%;border-collapse:collapse;margin:12px 0;font-size:12.5px}th,td{border-bottom:1px solid #e9f1f4;padding:7px 8px;text-align:left}th{background:#f5fafb;color:#53707d;font-size:11px}' +
      'p,li{font-size:13px;color:#3c5766}ul{padding-left:20px}footer{margin-top:34px;padding-top:12px;border-top:1px solid #e9f1f4;color:#9aafb9;font-size:11px}' +
      '.meta{display:flex;gap:18px;flex-wrap:wrap;background:#f7fbfc;border:1px solid #e3ecf0;border-radius:10px;padding:12px 16px;font-size:12px;color:#53707d;margin-bottom:8px}' +
      '.meta b{color:#0e7490}</style></head><body><h1>' + C.esc(title) + '</h1>' +
      '<blockquote>' + d.case.id + ' · ' + d.case.tag + ' · ' + d.case.product + ' · 温区 ' + d.case.tempMin + '~' + d.case.tempMax + '℃</blockquote>' +
      '<div class="meta"><span>计划窗口 <b>' + C.state.horizon + ' 天</b></span><span>服务水平 <b>' + (C.state.service * 100) + '%</b></span><span>区域 <b>' + (C.state.region === 'all' ? '全部' : C.state.region) + '</b></span><span>生成日期 <b>' + new Date().toLocaleDateString('zh-CN') + '</b></span></div>' +
      reportBody(d, sections, projectName) + '</body></html>';
  }

  function download(name, text, mime) {
    const blob = new Blob([text], { type: mime });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  }

  M.m11 = {
    render() {
      const c = C.getCase();
      const s = C.mstate('m11', { project: c.short + '冷链质量与成本分析' });
      const d = reportData(c);
      const visited = C.MODULES.filter(m => C.state.visited[m.id]).length;
      const stages = [
        { n: '01', title: '建立数量直觉', desc: '代数模型 · 案例库', mods: ['m01', 'm02'] },
        { n: '02', title: '设计温控网络', desc: '网络设计 · 温度预警', mods: ['m03', 'm04'] },
        { n: '03', title: '优化运输与质量', desc: '路径优化 · 保鲜 · 追溯', mods: ['m05', 'm06', 'm07'] },
        { n: '04', title: '算清成本与协同', desc: '成本收益 · 仿真沙盘', mods: ['m08', 'm09'] },
        { n: '05', title: '输出决策结论', desc: 'Python · AI · 报告', mods: ['m10', 'm11'] }
      ];
      const glossary = [
        ['Q10', '温度每升高 10℃，品质衰减速率上升的倍数。'],
        ['断链', '冷链环节中出现超出允许范围的温度暴露，导致质量不可逆下降。'],
        ['FEFO', '先到期先出（First Expired First Out），按剩余货架期安排出库。'],
        ['TTI', '时间—温度指示器，用于累积记录温度暴露。'],
        ['冷库装载率', '实际承载货量与设计容量之比，超过 100% 意味着爆仓。'],
        ['温度暴露时长', '产品处于合规温区之外的小时数，是风险评分核心因子。'],
        ['货损率', '损耗数量或金额占总量或总货值的比例。'],
        ['服务半径', '配送中心能够提供达标时效覆盖的最大距离。']
      ];

      return '<div class="kpis" style="margin-bottom:14px">' +
        C.kpi('已探索模块', visited, '/ 11', '学习档案自动记录') +
        C.kpi('学习阶段', '5', '阶段', '从理论到决策闭环') +
        C.kpi('可导出章节', '6', '章', '按需勾选组合') +
        C.kpi('当前案例', c.short, '', c.region + ' · ' + c.tempMin + '~' + c.tempMax + '℃', 'good') +
        '</div>' +
        '<div class="grid">' +
        '<div class="span-7">' + C.panel({
          title: '五阶段学习路径', sub: '每个阶段都可回到对应模块继续实验',
          body: '<div class="roadmap">' + stages.map(function (st) {
            const on = st.mods.filter(m => C.state.visited[m]).length;
            return '<div class="stage ' + (on === st.mods.length ? 'done' : on ? 'doing' : '') + '">' +
              '<div class="stage-top"><span class="stage-num">' + st.n + '</span>' +
              (on === st.mods.length ? '<span class="badge ok">完成</span>' : on ? '<span class="badge info">进行中</span>' : '<span class="badge neutral">待开始</span>') + '</div>' +
              '<h4>' + st.title + '</h4><p>' + st.desc + '</p>' +
              '<div class="stage-mods">' + st.mods.map(function (mid) {
                const m = C.MODULE_MAP[mid];
                return '<a href="#' + mid + '" class="stagelink ' + (C.state.visited[mid] ? 'v' : '') + '">' + m.num + ' ' + m.short + '</a>';
              }).join('') + '</div></div>';
          }).join('') + '</div>'
        }) + '</div>' +
        '<div class="span-5">' + C.panel({
          title: '知识卡与实验要点', sub: '复习时先看概念，再回到实验',
          body: '<div class="glossary-grid">' + glossary.map(function (g) {
            return '<div class="gterm"><b>' + g[0] + '</b><span>' + g[1] + '</span></div>';
          }).join('') + '</div>'
        }) + '</div>' +
        '<div class="span-5">' + C.panel({
          title: '报告构建器', sub: '选择章节，生成一份可直接交付的分析报告', cls: 'accent',
          body: '<div class="field" style="margin-bottom:12px"><label>报告标题</label>' +
            '<input type="text" id="m11-project" value="' + C.esc(s.project) + '" placeholder="输入报告标题"></div>' +
            '<div class="sec-grid" id="m11-sections">' +
            [['summary', '项目概要'], ['kpi', '关键指标'], ['temp', '温度与质量'], ['network', '网络与路径'], ['cost', '成本与收益'], ['risk', '风险与建议']].map(function (x, i) {
              return '<label class="switch"><input type="checkbox" data-sec="' + x[0] + '"' + (i < 5 ? ' checked' : '') + '><i></i>' + x[1] + '</label>';
            }).join('') + '</div>' +
            '<div class="btn-row mt16"><button class="btn primary" id="m11-gen">生成并下载 HTML</button>' +
            '<button class="btn ghost" id="m11-print" title="在新窗口打印，可选择另存为 PDF">打印 / 存 PDF</button>' +
            '<button class="btn ghost" id="m11-md">下载 Markdown</button></div>' +
            '<div class="chart-note">报告将带入当前案例、计划窗口与服务水平设置，并附关键表格与建议。</div>'
        }) + '</div>' +
        '<div class="span-7">' + C.panel({
          title: '报告预览', sub: '当前上下文生成的摘要', right: '<span class="badge neutral">' + c.id + '</span>',
          body: '<div class="report-preview" id="m11-preview">' + m11Preview(d, s.project) + '</div>'
        }) + '</div>' +
        '<div class="span-12">' + C.panel({
          title: '实验档案与方案对比', sub: '所有模块的探索记录与推荐策略',
          body: '<div class="grid" style="gap:16px"><div class="span-6">' +
            '<div class="metric-row"><span>已探索模块</span><b>' + visited + ' / 11</b></div>' +
            C.MODULES.map(function (m) {
              return '<div class="metric-row"><span>' + m.num + ' ' + m.title + '</span><b>' + (C.state.visited[m.id] ? '<span class="badge ok">已学习</span>' : '<span class="badge neutral">未探索</span>') + '</b></div>';
            }).join('') +
            '</div><div class="span-6"><div class="tbl-wrap"><table class="tbl"><thead><tr><th>策略</th><th>温控投入</th><th>损耗率</th><th>服务水平</th><th>适用场景</th></tr></thead><tbody>' +
            '<tr><td class="strong">成本优先</td><td>低</td><td class="num">' + f.f((0.028 + c.risk * 0.055) * 100, 1) + '%</td><td class="num">94%</td><td>低货值、短半径品类</td></tr>' +
            '<tr><td class="strong">均衡策略</td><td>中</td><td class="num">' + f.f((0.028 + c.risk * 0.055) * 72, 1) + '%</td><td class="num">97%</td><td>大多数生鲜与乳制品</td></tr>' +
            '<tr style="background:#f4fcfd"><td class="strong">质量优先</td><td>高</td><td class="num">' + f.f((0.028 + c.risk * 0.055) * 48, 1) + '%</td><td class="num">99%+</td><td>医药、高货值水产</td></tr>' +
            '</tbody></table></div><div class="chart-note">医药与高货值品类应选择质量优先策略；短保生鲜更适合均衡策略，用数字化温控降低损耗而非一味加设备。</div></div></div>'
        }) + '</div>' +
        '</div>';
    },
    mount(root) {
      const s = C.mstate('m11', {});
      const c = C.getCase();
      const d = reportData(c);
      const projectInput = root.querySelector('#m11-project');
      projectInput.addEventListener('input', function () {
        s.project = projectInput.value;
        root.querySelector('#m11-preview').innerHTML = m11Preview(d, s.project);
      });
      const sections = function () {
        return C.qsa('[data-sec]', root).filter(x => x.checked).map(x => x.dataset.sec);
      };
      const name = function (ext) {
        const n = (s.project || '冷链分析报告').replace(/[\\/:*?"<>|]/g, '-');
        return n + '-' + c.id + '.' + ext;
      };
      root.querySelector('#m11-gen').addEventListener('click', function () {
        const secs = sections();
        if (!secs.length) { C.toast('请至少选择一个章节', 'warn'); return; }
        const html = reportDoc(d, secs, s.project);
        download(name('html'), html, 'text/html;charset=utf-8');
        C.toast('报告已生成并开始下载');
      });
      root.querySelector('#m11-print').addEventListener('click', function () {
        const secs = sections();
        const html = reportDoc(d, secs.length ? secs : ['summary', 'kpi'], s.project);
        const w = window.open('', '_blank');
        if (!w) { C.toast('浏览器拦截了打印窗口，请允许弹窗', 'warn'); return; }
        w.document.write(html);
        w.document.close();
        setTimeout(function () { w.focus(); w.print(); }, 400);
      });
      root.querySelector('#m11-md').addEventListener('click', function () {
        const secs = sections();
        const md = '# ' + (s.project || (c.short + '冷链分析报告')) + '\n\n' +
          '- 案例：' + c.id + ' · ' + c.tag + '\n- 产品：' + c.product + '\n- 温区：' + c.tempMin + '~' + c.tempMax + '℃\n- 货架期：' + c.shelfLife + ' 天\n- 计划窗口：' + C.state.horizon + ' 天\n\n' +
          '## 关键指标\n\n| 指标 | 数值 |\n| --- | --- |\n| 日均货量 | ' + f.n(c.dailyVolume) + ' ' + c.unit + ' |\n| 单件货值 | ¥' + f.n(c.value) + ' |\n| 基准损耗率 | ' + f.f(d.baseLoss * 100, 1) + '% |\n| 日毛利 | ¥' + f.n(d.profit) + ' |\n\n' +
          '## 温度与质量\n\n- 超限事件：' + d.alerts + ' 段\n- 最大偏差测点：' + d.worst.name + '（' + f.f(d.worst.max, 1) + '℃）\n- 交付品质指数：' + f.f(d.freshness * 100, 1) + '%\n- 剩余货架期：' + f.f(d.remain, 1) + ' 天\n\n' +
          '## 建议\n\n1. 月台加装门帘与冷风幕，压缩开门时间。\n2. 批次温度履历纳入承运商考核。\n3. 剩余货架期低于 30% 的批次提前促销。\n\n' +
          '> 由 Cold Chain Logistics Studio 生成 · ' + new Date().toLocaleDateString('zh-CN') + '\n';
        download(name('md'), md, 'text/markdown;charset=utf-8');
        C.toast('Markdown 报告已下载');
      });
    }
  };

  function m11Preview(d, project) {
    const c = d.case;
    return '<div class="rp-head"><span class="badge info">' + c.id + '</span><span class="badge neutral">' + c.tag + '</span>' +
      '<span class="badge neutral">' + c.region + '</span></div>' +
      '<h3>' + C.esc(project || (c.short + '冷链质量与成本分析')) + '</h3>' +
      '<p class="rp-sub">' + c.product + ' · 温区 ' + c.tempMin + '~' + c.tempMax + '℃ · 计划窗口 ' + C.state.horizon + ' 天</p>' +
      '<div class="rp-metrics">' +
      '<div><span>交付品质</span><b>' + f.f(d.freshness * 100, 1) + '%</b></div>' +
      '<div><span>剩余货架期</span><b>' + f.f(d.remain, 1) + ' 天</b></div>' +
      '<div><span>基准损耗率</span><b>' + f.f(d.baseLoss * 100, 1) + '%</b></div>' +
      '<div><span>日毛利</span><b>¥' + f.n(d.profit) + '</b></div>' +
      '</div>' +
      '<div class="rp-sec"><b>核心结论</b><p>温度暴露集中在月台与车厢尾部；在 ' + c.tempMin + '~' + c.tempMax + '℃ 的合规区间内，交付品质仍可维持在 ' +
      f.f(d.freshness * 100, 1) + '% 左右。建议把损耗率与批次温度履历纳入承运商考核，并保持双冷库网络冗余。</p></div>' +
      '<div class="rp-sec"><b>建议行动</b><ol><li>月台加装门帘与冷风幕，单次开门控制在 8 分钟内。</li>' +
      '<li>按 FEFO 排序，优先出库批次 ' + d.batch.id + '。</li><li>关键门店补货半径控制在 250 km 内。</li></ol></div>';
  }

})(window.CCLS);