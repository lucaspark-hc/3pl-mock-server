// data.js
// 개발계획서 2.4장 "인터페이스 계약(Contract) 초안"에 정의된 필드를 기준으로
// SAP가 보낼 것으로 예상되는 형태와 최대한 비슷한 모양의 더미 데이터를 생성한다.
// 나중에 실제 SAP 연결 시, 이 파일의 함수들만 실제 OData/RFC 호출로 교체하면 된다.

// ---- 시드 고정 랜덤 (매번 서버를 껐다 켜도 같은 데이터가 나오도록) ----
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rnd = mulberry32(20260821);
const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
const pad = (n, w) => String(n).padStart(w, '0');

// ---- 마스터 값 (Material/Customer/Vendor/Plant/Storage Location) ----
const PLANTS = [
  { WERKS: 'P100', name: 'Dallas, TX' },
  { WERKS: 'P200', name: 'Los Angeles, CA' },
  { WERKS: 'P300', name: 'Chicago, IL' },
];
const STORAGE_LOCATIONS = ['0001', '0002'];
const VENDORS = ['V1000', 'V1001'];
const CUSTOMERS = [
  { KUNNR: 'C-EUTELSAT', name: 'Eutelsat' },
  { KUNNR: 'C-VIASAT', name: 'Viasat' },
  { KUNNR: 'C-IRIDIUM', name: 'Iridium' },
  { KUNNR: 'C-SES', name: 'SES' },
];
const MATERIALS = ['UT-180', 'UT-100', 'V100', 'V60', 'FB150', 'ONEWEB-Q'];

function daysAgoToDate(daysAgo) {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return d.toISOString().slice(0, 10);
}

// ---- GET /api/inbound : 입고 현황 (SAP EWM 확장 기준 - 상태/수량차이/문서/시리얼검증 포함) ----
const INBOUND_STATUSES = ['운송중', '검사중', '입고완료', '불일치확인', '종결'];
const INBOUND_WEIGHTS = [0.16, 0.14, 0.38, 0.12, 0.2];

let INBOUND_CACHE = null;
export function getInbound() {
  if (INBOUND_CACHE) return INBOUND_CACHE;
  const out = [];
  for (let i = 0; i < 24; i++) {
    const plant = pick(PLANTS);
    const status = pickWeighted(INBOUND_STATUSES, INBOUND_WEIGHTS);
    const plannedDaysAgo = Math.floor(rnd() * 28) - 4;
    const hasActual = status !== '운송중';
    const actualDaysAgo = hasActual ? Math.max(0, plannedDaysAgo - (Math.floor(rnd() * 4) - 1)) : null;
    const orderedQty = 20 + Math.floor(rnd() * 280);
    let receivedQty = null, shortQty = 0, overQty = 0, damagedQty = 0;
    if (hasActual) {
      const v = rnd();
      if (v < 0.12) { shortQty = 3 + Math.floor(rnd() * 20); receivedQty = orderedQty - shortQty; }
      else if (v < 0.22) { overQty = 2 + Math.floor(rnd() * 15); receivedQty = orderedQty + overQty; }
      else { receivedQty = orderedQty; }
      if (rnd() < 0.15) damagedQty = 1 + Math.floor(rnd() * 8);
    }
    const docs = {
      PACKING_LIST: rnd() < 0.85, SHIPPING_DOCS: rnd() < 0.8,
      INBOUND_REPORT: (status === '입고완료' || status === '종결') ? rnd() < 0.9 : rnd() < 0.3,
    };
    const serialTotal = 3 + Math.floor(rnd() * 12);
    const serialVerified = hasActual ? Math.min(serialTotal, Math.floor(rnd() * (serialTotal + 1))) : 0;
    const flagged = status === '불일치확인' || shortQty > 0 || overQty > 0 || damagedQty > 0 || !docs.PACKING_LIST || !docs.SHIPPING_DOCS;
    out.push({
      EBELN: `450000${pad(1000 + i, 4)}`, WERKS: plant.WERKS, WERKS_NAME: plant.name,
      LGORT: pick(STORAGE_LOCATIONS), LIFNR: pick(VENDORS), MATNR: pick(MATERIALS),
      STATUS_TEXT: status, PLANNED_DAYS_AGO: plannedDaysAgo, ACTUAL_DAYS_AGO: actualDaysAgo,
      ORDERED_QTY: orderedQty, RECEIVED_QTY: receivedQty, SHORT_QTY: shortQty, OVER_QTY: overQty, DAMAGED_QTY: damagedQty,
      DOCS: docs, SERIAL_TOTAL: serialTotal, SERIAL_VERIFIED: serialVerified, FLAGGED: flagged,
    });
  }
  INBOUND_CACHE = out;
  return out;
}

// ---- GET /api/gr : GR 입고실적 (SAP -> Portal) ----
export function getGR() {
  const out = [];
  for (let i = 0; i < 15; i++) {
    out.push({
      MBLNR: `50000000${pad(i, 2)}`,  // 자재문서번호
      MJAHR: '2026',                   // 전표연도
      BWART: '101',                    // 이동유형(101=입고)
      WERKS: pick(PLANTS).WERKS,
      MATNR: pick(MATERIALS),
      MENGE: 20 + Math.floor(rnd() * 280),
      BUDAT: daysAgoToDate(Math.floor(rnd() * 20)),
    });
  }
  return out;
}

// ---- GET /api/orders : 출고 주문 (SAP EWM 확장 기준 - 단계/우선순위/이력/코멘트 포함) ----
const OUT_STAGES = ['준비시작', '출하준비완료', '출하완료', '배송완료', '종결'];
const DELAY_REASONS = ['자재 부족', '포장 인력 부족', '운송사 배차 지연', '고객 요청 변경', '통관 서류 대기'];
const COMMENT_AUTHORS = ['김하늘(3PL 운영)', '박준서(Eutelsat)', '시스템'];
const COMMENT_SAMPLES = ['고객 확인 후 우선순위 상향 요청', '포장 완료, 출하 대기 중', '운송사 배차 확정(내일 오전 픽업)', '수량 재확인 요청드립니다'];

let ORDERS_CACHE = null;
export function getOrders() {
  if (ORDERS_CACHE) return ORDERS_CACHE;
  const out = [];
  for (let i = 0; i < 30; i++) {
    const customer = pick(CUSTOMERS);
    const plant = pick(PLANTS);
    const stage = pick(OUT_STAGES);
    const priority = rnd() < 0.12 ? '긴급' : '일반';
    const delayed = rnd() < 0.1;
    const delayReason = delayed ? pick(DELAY_REASONS) : null;
    const preparedQty = 5 + Math.floor(rnd() * 195);
    const stageIdx = OUT_STAGES.indexOf(stage);
    const shippedQty = stageIdx >= 2 ? preparedQty - (rnd() < 0.1 ? Math.floor(rnd() * 5) : 0) : (stageIdx === 1 ? preparedQty : 0);
    const totalSpan = Math.floor(rnd() * 30);
    const steps = stageIdx + 1;
    const history = [];
    for (let s = 0; s < steps; s++) {
      const daysAgo = steps > 1 ? Math.max(0, Math.round(totalSpan - (s / (steps - 1)) * totalSpan)) : totalSpan;
      history.push({ STAGE: OUT_STAGES[s], DAYS_AGO: daysAgo });
    }
    const nComments = rnd() < 0.55 ? 1 + Math.floor(rnd() * 2) : 0;
    const comments = Array.from({ length: nComments }, () => ({
      AUTHOR: pick(COMMENT_AUTHORS), TEXT: pick(COMMENT_SAMPLES),
      DAYS_AGO: Math.min(totalSpan, Math.floor(rnd() * (totalSpan + 1))),
    }));
    out.push({
      VBELN: `00001${pad(2000 + i, 5)}`, KUNNR: customer.KUNNR, KUNNR_NAME: customer.name,
      AUART: 'ZOR', WERKS: plant.WERKS, WERKS_NAME: plant.name, MATNR: pick(MATERIALS),
      STAGE: stage, PRIORITY: priority, DELAYED: delayed, DELAY_REASON: delayReason,
      PREPARED_QTY: preparedQty, SHIPPED_QTY: shippedQty, HISTORY: history, COMMENTS: comments,
      ATTACHMENTS: Math.floor(rnd() * 3), DAYS_AGO: totalSpan,
    });
  }
  ORDERS_CACHE = out;
  return out;
}

// ---- GET /api/deliveries : DO 배송지시 (SAP -> Portal) ----
export function getDeliveries() {
  const out = [];
  for (let i = 0; i < 20; i++) {
    out.push({
      VBELN: `80000${pad(3000 + i, 5)}`, // 배송문서번호(DO)
      LFART: 'LF',                        // 배송유형
      LFDAT: daysAgoToDate(Math.floor(rnd() * 15)),
      WERKS: pick(PLANTS).WERKS,
      KUNNR: pick(CUSTOMERS).KUNNR,
    });
  }
  return out;
}

// ---- GET /api/goods-issue : GI 출고확정 (SAP -> Portal) ----
export function getGoodsIssue() {
  const out = [];
  for (let i = 0; i < 15; i++) {
    out.push({
      MBLNR: `60000000${pad(i, 2)}`,
      BWART: '601', // 이동유형(601=GI)
      WERKS: pick(PLANTS).WERKS,
      MATNR: pick(MATERIALS),
      MENGE: 5 + Math.floor(rnd() * 195),
      BUDAT: daysAgoToDate(Math.floor(rnd() * 15)),
    });
  }
  return out;
}

// ---- GET /api/stock : 재고 현황 (SAP EWM 확장 기준 - Bin/상태/경과일수 포함) ----
const STOCK_STATUSES = ['가용재고', '할당재고', '불량재고', '격리재고', '폐기대기', '출하준비완료', '운송중'];
const STATUS_WEIGHTS = [0.42, 0.18, 0.06, 0.05, 0.03, 0.12, 0.14];

function genBin() {
  const zone = pick(['A', 'B', 'C']);
  return `${zone}-${pad(1 + Math.floor(rnd() * 6), 2)}-${pad(1 + Math.floor(rnd() * 20), 2)}`;
}
function pickWeighted(list, weights) {
  let r = rnd(), acc = 0;
  for (let i = 0; i < weights.length; i++) { acc += weights[i]; if (r <= acc) return list[i]; }
  return list[list.length - 1];
}

let STOCK_CACHE = null;
export function getStock() {
  if (STOCK_CACHE) return STOCK_CACHE; // 서버 켜있는 동안은 같은 데이터 유지 (화면 새로고침해도 안 바뀌게)
  const out = [];
  let i = 0;
  MATERIALS.forEach((mat) => {
    PLANTS.forEach((plant) => {
      const lots = 3 + Math.floor(rnd() * 3);
      for (let l = 0; l < lots; l++) {
        const agingDays = Math.floor(rnd() * 140);
        out.push({
          MATNR: mat,
          WERKS: plant.WERKS,
          WERKS_NAME: plant.name,
          LGORT: pick(STORAGE_LOCATIONS),
          LGPLA: genBin(),                              // Storage Bin (EWM)
          CHARG: `L2026${pad(i, 3)}`,
          STATUS_TEXT: pickWeighted(STOCK_STATUSES, STATUS_WEIGHTS), // EWM 재고 상태
          LABST: 5 + Math.floor(rnd() * 180),
          AGING_DAYS: agingDays,
          LAST_MOVEMENT_DAYS_AGO: Math.min(agingDays, Math.floor(rnd() * 12)),
        });
        i++;
      }
    });
  });
  STOCK_CACHE = out;
  return out;
}

// ---- GET /api/stock-movements : 창고 내 재고 이동 이력 (EWM) ----
let MOVEMENTS_CACHE = null;
export function getStockMovements() {
  if (MOVEMENTS_CACHE) return MOVEMENTS_CACHE;
  const types = ['입고', '피킹', '이동', '조정', '출고'];
  const out = [];
  for (let i = 0; i < 40; i++) {
    const type = pick(types);
    const plant = pick(PLANTS);
    let from = genBin(), to = genBin();
    if (type === '입고') from = 'Supplier Dock';
    if (type === '출고') to = '출고장';
    out.push({
      MATNR: pick(MATERIALS), WERKS: plant.WERKS, WERKS_NAME: plant.name,
      BWART_TEXT: type, VON_LGPLA: from, NACH_LGPLA: to,
      MENGE: 1 + Math.floor(rnd() * 40),
      MINS_AGO: 5 + Math.floor(rnd() * 60 * 48),
    });
  }
  MOVEMENTS_CACHE = out.sort((a, b) => a.MINS_AGO - b.MINS_AGO);
  return MOVEMENTS_CACHE;
}

// ---- GET /api/cycle-counts : 재고실사 차이 (시스템 vs 실물) ----
let CYCLECOUNT_CACHE = null;
export function getCycleCounts() {
  if (CYCLECOUNT_CACHE) return CYCLECOUNT_CACHE;
  const out = [];
  for (let i = 0; i < 12; i++) {
    const systemQty = 20 + Math.floor(rnd() * 200);
    const hasDiff = rnd() < 0.55;
    const diff = hasDiff ? (Math.floor(rnd() * 9) - 4) : 0;
    const plant = pick(PLANTS);
    out.push({
      MATNR: pick(MATERIALS), WERKS: plant.WERKS, WERKS_NAME: plant.name,
      SYSTEM_QTY: systemQty, PHYSICAL_QTY: systemQty + diff, DIFF: diff,
      DAYS_AGO: Math.floor(rnd() * 30),
    });
  }
  CYCLECOUNT_CACHE = out;
  return out;
}

// ---- GET /api/serials : 시리얼 번호 추적성 (SAP EWM 확장 기준 - 이력/중복/불일치 포함) ----
const MATERIAL_STATUSES = ['입고완료', '피킹완료', '출하완료', '배송완료', '불량'];
const STEP_COUNT = { '입고완료': 3, '피킹완료': 4, '출하완료': 5, '배송완료': 6, '불량': 2 };
const ALL_STEPS = ['공급업체 출고', '입고 검수', 'Putaway', '피킹', '출하', '배송완료'];

let SERIALS_CACHE = null;
export function getSerials() {
  if (SERIALS_CACHE) return SERIALS_CACHE;
  const out = [];
  for (let i = 0; i < 60; i++) {
    const plant = pick(PLANTS);
    const customer = pick(CUSTOMERS);
    const status = pick(MATERIAL_STATUSES);
    const bin = genBin();
    const nSteps = STEP_COUNT[status];
    const totalSpan = 8 + Math.floor(rnd() * 32);
    const history = [];
    for (let s = 0; s < nSteps; s++) {
      const stepName = ALL_STEPS[s];
      const daysAgo = nSteps > 1 ? Math.round(totalSpan - (s / (nSteps - 1)) * totalSpan) : totalSpan;
      const loc = stepName === '공급업체 출고' ? 'Supplier (KR)'
        : stepName === '입고 검수' ? `${plant.name} 입고장`
        : stepName === 'Putaway' ? `${plant.name} ${bin}`
        : stepName === '피킹' ? `${plant.name} 피킹존`
        : stepName === '출하' ? `${plant.name} 출하장`
        : `${customer.name} 수령지`;
      history.push({ EVENT: stepName, LOCATION: loc, DAYS_AGO: daysAgo });
    }
    if (status === '불량') {
      history.push({ EVENT: '불량 판정', LOCATION: `${plant.name} 격리구역`, DAYS_AGO: Math.max(0, history[history.length - 1].DAYS_AGO - 1) });
    }
    out.push({
      SERNR: `SN${pad(100000 + i, 6)}`,
      SUPPLIER_SERIAL: `SUP${pad(500000 + i, 6)}`,
      MATNR: pick(MATERIALS),
      EQUNR: `10${pad(20000 + i, 6)}`,
      WERKS: plant.WERKS, WERKS_NAME: plant.name,
      KUNNR: customer.KUNNR, KUNNR_NAME: customer.name,
      STATUS_TEXT: status,
      ORDER_REF: `00001${pad(2000 + Math.floor(rnd() * 30), 5)}`,
      SHIPMENT_REF: `SH2026${pad(3000 + i, 4)}`,
      TRACKING_REF: `1Z${pad(Math.floor(rnd() * 999999999), 9)}`,
      MISMATCH: rnd() < 0.08,
      HISTORY: history,
    });
  }
  // 의도적으로 몇 개는 중복 시리얼로 만들어 "중복 감지" 데모용으로 사용
  [[6, 33], [14, 51]].forEach(([a, b]) => { out[b].SERNR = out[a].SERNR; });
  const counts = {};
  out.forEach(r => { counts[r.SERNR] = (counts[r.SERNR] || 0) + 1; });
  out.forEach(r => { r.DUPLICATE = counts[r.SERNR] > 1; });
  SERIALS_CACHE = out;
  return out;
}

// ---- POST /api/inbound-plan : 입고 예정 등록 (Portal -> SAP, 역방향) ----
// 실제로는 SAP BAPI/IDoc 호출로 대체될 부분. 지금은 메모리에만 저장한다.
const inboundPlanStore = [];
export function addInboundPlan(payload) {
  const record = {
    EBELN: `45NEW${pad(inboundPlanStore.length + 1, 4)}`,
    ...payload,
    CREATED_AT: new Date().toISOString(),
  };
  inboundPlanStore.push(record);
  return record;
}
export function listInboundPlans() {
  return inboundPlanStore;
}
