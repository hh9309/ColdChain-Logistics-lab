/* ============================================================
   Cold Chain Logistics Studio — data layer
   ============================================================ */
(function (C) {
  'use strict';

  C.CASES = [
    {
      id: 'CASE-01', tag: '生鲜食品', name: '鲜切蔬菜与净菜冷链', short: '鲜切蔬菜',
      product: '鲜切混合蔬菜沙拉 200g', unit: '箱', code: 'FRESH-CUT',
      tempMin: 0, tempMax: 4, ideal: 2, shelfLife: 7, q10: 2.8,
      dailyVolume: 4200, value: 38, cost: 26, stores: 84, vehicles: 12,
      region: '华东', origin: '山东寿光', dc: '上海', ambient: 28, risk: 0.55,
      accent: '#0e7490', accent2: '#22b8cf',
      challenge: '叶菜呼吸热叠加末端开门断链，7 天货架期常被压缩到 4 天，报损与缺货同时发生。',
      highlights: ['高周转短保', '多温区共配', '门店日配高频'],
      tags: ['短保 7 天', '0~4℃', '日配 2 次'],
      monthly: [3120, 2980, 3350, 3610, 4020, 4380, 4720, 4510, 4180, 3860, 3620, 3940]
    },
    {
      id: 'CASE-02', tag: '乳制品', name: '低温鲜奶城市配送', short: '低温鲜奶',
      product: '巴氏杀菌鲜牛奶 950ml×12', unit: '箱', code: 'DAIRY',
      tempMin: 2, tempMax: 6, ideal: 4, shelfLife: 15, q10: 3.2,
      dailyVolume: 2600, value: 168, cost: 118, stores: 126, vehicles: 18,
      region: '华北', origin: '内蒙古呼和浩特', dc: '北京', ambient: 26, risk: 0.45,
      accent: '#2563eb', accent2: '#60a5fa',
      challenge: '保质期短、日配频次高，末端冷链柜温度波动直接决定上架天数与折价损失。',
      highlights: ['日配高频', '货架期敏感', '多门店串点'],
      tags: ['短保 15 天', '2~6℃', '日配 1 次'],
      monthly: [2380, 2260, 2410, 2520, 2680, 2840, 2960, 2900, 2760, 2620, 2510, 2740]
    },
    {
      id: 'CASE-03', tag: '冷冻食品', name: '速冻食品全国分拨', short: '速冻水饺',
      product: '速冻手工水饺 1kg×10', unit: '箱', code: 'FROZEN',
      tempMin: -22, tempMax: -18, ideal: -20, shelfLife: 180, q10: 5.0,
      dailyVolume: 1400, value: 260, cost: 186, stores: 96, vehicles: 9,
      region: '华北', origin: '河南郑州', dc: '北京', ambient: 30, risk: 0.35,
      challenge: '长干线、多级分拨，装卸月台与中转暂存的短时回温会造成冰晶重结晶与品质劣变。',
      highlights: ['长保质期', '干线为主', '月台回温风险'],
      tags: ['长保 180 天', '-22~-18℃', '干线 + 分拨'],
      monthly: [1280, 1180, 1320, 1410, 1520, 1640, 1780, 1700, 1580, 1460, 1380, 1510]
    },
    {
      id: 'CASE-04', tag: '医药疫苗', name: '生物制品 2~8℃ 冷链', short: '疫苗冷链',
      product: 'mRNA 疫苗 10 支/盒', unit: '盒', code: 'PHARMA',
      tempMin: 2, tempMax: 8, ideal: 5, shelfLife: 30, q10: 4.0,
      dailyVolume: 180, value: 1500, cost: 860, stores: 32, vehicles: 5,
      region: '华东', origin: '上海张江', dc: '上海', ambient: 27, risk: 0.7,
      challenge: '高货值、强监管，任何一次超温都意味着整批隔离与召回，温度记录必须全程可追溯。',
      highlights: ['GSP 合规', '高货值', '全程追溯'],
      tags: ['效期 30 天', '2~8℃', 'GSP 审计'],
      monthly: [164, 152, 178, 186, 172, 168, 182, 190, 176, 170, 184, 196]
    },
    {
      id: 'CASE-05', tag: '水产品', name: '冰鲜三文鱼干线冷链', short: '冰鲜三文鱼',
      product: '冰鲜三文鱼整条 5kg/箱', unit: '箱', code: 'SEAFOOD',
      tempMin: 0, tempMax: 2, ideal: 0.5, shelfLife: 9, q10: 3.0,
      dailyVolume: 320, value: 860, cost: 620, stores: 48, vehicles: 6,
      region: '华南', origin: '广东湛江', dc: '广州', ambient: 31, risk: 0.6,
      challenge: '温区极窄（仅 2℃ 容差），装卸与分切环节的温度抬升会迅速拉低鲜度等级与售价。',
      highlights: ['窄温区', '高货值', '鲜度分级'],
      tags: ['短保 9 天', '0~2℃', '干线直配'],
      monthly: [286, 276, 294, 308, 326, 348, 362, 354, 332, 310, 296, 318]
    },
    {
      id: 'CASE-06', tag: '果蔬', name: '精品浆果产地直发', short: '精品浆果',
      product: '精品草莓 / 蓝莓 2kg', unit: '箱', code: 'BERRY',
      tempMin: 0, tempMax: 4, ideal: 1, shelfLife: 5, q10: 3.4,
      dailyVolume: 1100, value: 96, cost: 58, stores: 64, vehicles: 8,
      region: '华东', origin: '云南昆明', dc: '上海', ambient: 24, risk: 0.65,
      challenge: '产地预冷不及时、运输振动与呼吸热叠加，5 天货架期内极易出现软化与霉变。',
      highlights: ['产地预冷', '极短保', '高报损'],
      tags: ['短保 5 天', '0~4℃', '产地直发'],
      monthly: [860, 920, 1010, 1180, 1360, 1480, 1560, 1490, 1320, 1160, 1020, 940]
    }
  ];

  C.getCase = function (id) {
    id = id || C.state.caseId;
    return C.CASES.filter(c => c.id === id)[0] || C.CASES[0];
  };
  C.getCaseById = C.getCase;

  /* ---------- network ---------- */
  C.SITES = [
    { id: 'SH', city: '上海', region: '华东', lon: 121.47, lat: 31.23, fixed: 920, cap: 360, energy: 0.82 },
    { id: 'BJ', city: '北京', region: '华北', lon: 116.41, lat: 39.90, fixed: 860, cap: 320, energy: 0.79 },
    { id: 'GZ', city: '广州', region: '华南', lon: 113.26, lat: 23.13, fixed: 780, cap: 280, energy: 0.88 },
    { id: 'CD', city: '成都', region: '西部', lon: 104.07, lat: 30.57, fixed: 640, cap: 220, energy: 0.76 },
    { id: 'WH', city: '武汉', region: '华东', lon: 114.31, lat: 30.59, fixed: 580, cap: 200, energy: 0.74 },
    { id: 'XA', city: '西安', region: '西部', lon: 108.94, lat: 34.34, fixed: 520, cap: 180, energy: 0.71 }
  ];

  C.DEMAND = [
    { city: '沈阳', region: '华北', lon: 123.43, lat: 41.80, demand: 38 },
    { city: '北京', region: '华北', lon: 116.41, lat: 39.90, demand: 72 },
    { city: '天津', region: '华北', lon: 117.20, lat: 39.13, demand: 45 },
    { city: '济南', region: '华北', lon: 117.00, lat: 36.65, demand: 36 },
    { city: '青岛', region: '华北', lon: 120.38, lat: 36.07, demand: 40 },
    { city: '郑州', region: '华北', lon: 113.63, lat: 34.75, demand: 42 },
    { city: '西安', region: '西部', lon: 108.94, lat: 34.34, demand: 34 },
    { city: '成都', region: '西部', lon: 104.07, lat: 30.57, demand: 48 },
    { city: '重庆', region: '西部', lon: 106.55, lat: 29.56, demand: 44 },
    { city: '武汉', region: '华东', lon: 114.31, lat: 30.59, demand: 46 },
    { city: '长沙', region: '华南', lon: 112.94, lat: 28.23, demand: 35 },
    { city: '杭州', region: '华东', lon: 120.15, lat: 30.27, demand: 52 },
    { city: '广州', region: '华南', lon: 113.26, lat: 23.13, demand: 58 },
    { city: '深圳', region: '华南', lon: 114.06, lat: 22.55, demand: 50 },
    { city: '昆明', region: '西部', lon: 102.83, lat: 24.88, demand: 28 },
    { city: '南京', region: '华东', lon: 118.80, lat: 32.06, demand: 44 }
  ];

  C.ORIGINS = [
    { city: '寿光', lon: 118.79, lat: 36.86, product: '蔬菜' },
    { city: '呼和浩特', lon: 111.75, lat: 40.84, product: '乳品' },
    { city: '郑州', lon: 113.63, lat: 34.75, product: '速冻' },
    { city: '上海张江', lon: 121.60, lat: 31.20, product: '生物制品' },
    { city: '湛江', lon: 110.36, lat: 21.27, product: '水产' },
    { city: '昆明', lon: 102.83, lat: 24.88, product: '果蔬' }
  ];

  C.project = function (lon, lat) {
    return { x: (lon - 98) / (127 - 98), y: (47 - lat) / (47 - 20) };
  };
  C.haversine = function (a, b) {
    const R = 6371, toR = Math.PI / 180;
    const dLat = (b.lat - a.lat) * toR, dLon = (b.lon - a.lon) * toR;
    const x = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * toR) * Math.cos(b.lat * toR) * Math.sin(dLon / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(x));
  };

  /* ---------- route ---------- */
  C.ROUTE = {
    depot: { name: '城市冷配中心', x: 12, y: 52 },
    stops: [
      { id: 'S01', name: '门店·滨江', x: 25, y: 26, demand: 120, win: [60, 150], svc: 12 },
      { id: 'S02', name: '门店·高新', x: 39, y: 18, demand: 90, win: [80, 200], svc: 10 },
      { id: 'S03', name: '商超·万象', x: 53, y: 25, demand: 150, win: [100, 230], svc: 15 },
      { id: 'S04', name: '门店·东湖', x: 67, y: 16, demand: 110, win: [140, 300], svc: 12 },
      { id: 'S05', name: '前置仓·临港', x: 82, y: 30, demand: 80, win: [160, 330], svc: 10 },
      { id: 'S06', name: '商超·环球', x: 89, y: 45, demand: 140, win: [120, 300], svc: 16 },
      { id: 'S07', name: '门店·湖畔', x: 77, y: 59, demand: 100, win: [180, 340], svc: 12 },
      { id: 'S08', name: '前置仓·北苑', x: 63, y: 73, demand: 70, win: [200, 360], svc: 8 },
      { id: 'S09', name: '门店·学府', x: 47, y: 81, demand: 130, win: [150, 330], svc: 14 },
      { id: 'S10', name: '商超·西溪', x: 31, y: 75, demand: 95, win: [120, 300], svc: 12 },
      { id: 'S11', name: '门店·老城', x: 20, y: 63, demand: 60, win: [90, 240], svc: 8 },
      { id: 'S12', name: '前置仓·科创', x: 59, y: 45, demand: 105, win: [130, 310], svc: 10 }
    ]
  };

  /* ---------- temperature series ---------- */
  C.sensorData = function (c) {
    const rnd = C.rng(C.hash(c.id + 'sensor'));
    const labels = [];
    for (let h = 0; h < 24; h++) labels.push(String(h).padStart(2, '0') + ':00');
    const range = c.tempMax - c.tempMin;
    const risk = c.risk;
    const defs = [
      { id: 'S1', name: '车厢前端 T-01', role: '干线冷藏车', bias: 0.12, exc: { start: 9, end: 11, amp: 1.35 } },
      { id: 'S2', name: '车厢尾部 T-02', role: '干线冷藏车', bias: 0.32, exc: { start: 16, end: 18, amp: 0.95 } },
      { id: 'S3', name: '月台暂存 T-03', role: '配送中心月台', bias: 0.42, exc: { start: 13, end: 14, amp: 0.7 } },
      { id: 'S4', name: '冷库内区 T-04', role: '主冷藏库', bias: -0.06, exc: null }
    ];
    const sensors = defs.map(function (d, si) {
      const data = [];
      for (let h = 0; h < 24; h++) {
        let v = c.tempMin + range * (0.5 + d.bias * 0.55) + Math.sin((h - 5) / 24 * Math.PI * 2) * range * 0.07;
        v += (rnd() - 0.5) * range * 0.16;
        if (d.exc && h >= d.exc.start && h <= d.exc.end) {
          const span = d.exc.end - d.exc.start + 1;
          const pos = (h - d.exc.start) / Math.max(1, span - 1);
          const shape = Math.sin(pos * Math.PI);
          v += range * d.exc.amp * (0.55 + risk * 0.9) * shape;
        }
        if (si === 2 && h >= 19 && h <= 20) v += range * 0.28;
        data.push(Math.round(v * 10) / 10);
      }
      const exc = [];
      let cur = null;
      data.forEach(function (v, h) {
        const over = v > c.tempMax;
        if (over) {
          if (!cur) cur = { start: h, end: h, peak: v };
          else { cur.end = h; cur.peak = Math.max(cur.peak, v); }
        } else if (cur) { exc.push(cur); cur = null; }
      });
      if (cur) exc.push(cur);
      return {
        id: d.id, name: d.name, role: d.role, data: data, excursions: exc,
        mean: data.reduce((a, b) => a + b, 0) / data.length,
        max: Math.max.apply(null, data), min: Math.min.apply(null, data)
      };
    });
    return { labels: labels, sensors: sensors, band: { lo: c.tempMin, hi: c.tempMax } };
  };

  C.tempProfile = function (c, scenario) {
    const rnd = C.rng(C.hash(c.id + 'profile' + scenario));
    const range = c.tempMax - c.tempMin;
    const out = [];
    const days = c.shelfLife <= 15 ? 3 : 5;
    const hours = days * 24;
    for (let h = 0; h < hours; h++) {
      const day = Math.floor(h / 24), hh = h % 24;
      let v = c.tempMin + range * 0.45 + Math.sin((hh - 6) / 24 * Math.PI * 2) * range * 0.14;
      v += (rnd() - 0.5) * range * 0.12;
      if (scenario === '波动') {
        if (hh >= 8 && hh <= 11) v += range * 0.18;
        if (hh >= 18 && hh <= 20) v += range * 0.3;
        v += (rnd() - 0.5) * range * 0.45;
      }
      if (scenario === '断链') {
        if (day === 1 && hh >= 10 && hh <= 14) v = c.tempMax + range * 0.85 + rnd() * range * 0.2;
        if (hh >= 19 && hh <= 21) v += range * 0.35;
        v += (rnd() - 0.5) * range * 0.25;
      }
      out.push({ h: h, day: day, hour: hh, temp: Math.round(v * 10) / 10 });
    }
    return out;
  };

  /* ---------- batches ---------- */
  C.batches = function (c) {
    const rnd = C.rng(C.hash(c.id + 'batch'));
    const defs = [
      { id: 'B-' + c.id.slice(5) + 'A', age: 0.18, qty: 0.34 },
      { id: 'B-' + c.id.slice(5) + 'B', age: 0.42, qty: 0.28 },
      { id: 'B-' + c.id.slice(5) + 'C', age: 0.66, qty: 0.22 }
    ];
    return defs.map(function (d, i) {
      const nodes = [
        { name: '产地预冷', role: '产地', dur: 4 + rnd() * 3, dev: (rnd() - 0.4) * 1.6 },
        { name: '干线运输', role: '干线', dur: 14 + rnd() * 6, dev: (rnd() - 0.35) * 2.4 },
        { name: '区域冷库', role: '仓储', dur: 8 + rnd() * 10, dev: (rnd() - 0.5) * 1.2 },
        { name: '城市配送', role: '城配', dur: 3 + rnd() * 3, dev: (rnd() - 0.3) * 2.0 },
        { name: '门店冷柜', role: '终端', dur: 6 + rnd() * 8, dev: (rnd() - 0.42) * 2.6 }
      ];
      const consumed = d.age + Math.max(0, nodes.reduce((a, n) => a + n.dev, 0)) * 0.012;
      const quality = Math.max(0.4, 1 - consumed);
      return {
        id: d.id, qty: Math.round(c.dailyVolume * d.qty), ageRatio: d.age,
        quality: quality,
        remaining: Math.max(0.2, c.shelfLife * (1 - consumed)),
        avgTemp: c.ideal + (i === 2 ? 1.1 : i === 1 ? 0.5 : 0.2),
        nodes: nodes, store: ['上海·浦东 12 店', '上海·闵行 8 店', '苏州·园区 6 店'][i]
      };
    });
  };

  C.SCENARIOS = ['标准冷链', '温度波动', '断链事故'];

  /* ---------- shared computations ---------- */
  C.qualityFactor = function (c, temp) {
    return Math.pow(c.q10, (temp - c.ideal) / 10);
  };
  C.remainingShelfLife = function (c, temp, hours) {
    const theta = C.qualityFactor(c, temp);
    const consumed = (hours / 24) * theta;
    const f = Math.max(0.02, 1 - consumed / c.shelfLife);
    return { theta: theta, freshness: f, remainDays: f * c.shelfLife / theta, loss: 1 - f };
  };
  C.regions = function () { return ['华东', '华北', '华南', '西部']; };
  C.activeRegion = function () { return C.state.region === 'all' ? null : C.state.region; };

})(window.CCLS);