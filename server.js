import express from 'express';
import cors from 'cors';
import {
  getInbound, getGR, getOrders, getDeliveries,
  getGoodsIssue, getStock, getStockMovements, getCycleCounts,
  getSerials, addInboundPlan, listInboundPlans,
} from './data.js';

const app = express();
app.use(cors());
app.use(express.json());

// 요청 로그 (터미널에서 어떤 API가 호출되는지 보이도록)
app.use((req, res, next) => {
  console.log(`[${new Date().toLocaleTimeString()}] ${req.method} ${req.path}`);
  next();
});

app.get('/', (req, res) => {
  res.send(`
    <h2>3PL Mock Interface Server</h2>
    <p>개발계획서 2.4장 계약대로 동작하는 가상 SAP 인터페이스입니다.</p>
    <ul>
      <li><a href="/api/inbound">GET /api/inbound</a> — PO/입고예정</li>
      <li><a href="/api/gr">GET /api/gr</a> — GR 입고실적</li>
      <li><a href="/api/orders">GET /api/orders</a> — SO 출고주문</li>
      <li><a href="/api/deliveries">GET /api/deliveries</a> — DO 배송지시</li>
      <li><a href="/api/goods-issue">GET /api/goods-issue</a> — GI 출고확정</li>
      <li><a href="/api/stock">GET /api/stock</a> — 재고 현황 (Bin/상태/경과일수 포함, EWM 기준)</li>
      <li><a href="/api/stock-movements">GET /api/stock-movements</a> — 창고 내 재고 이동 이력</li>
      <li><a href="/api/cycle-counts">GET /api/cycle-counts</a> — 재고실사 차이</li>
      <li><a href="/api/serials">GET /api/serials</a> — 시리얼 이력</li>
      <li>POST /api/inbound-plan — 입고 예정 등록 (Portal → SAP 역방향)</li>
      <li><a href="/api/inbound-plan">GET /api/inbound-plan</a> — 지금까지 등록된 입고예정 목록 (확인용)</li>
    </ul>
  `);
});

app.get('/api/inbound', (req, res) => res.json(getInbound()));
app.get('/api/gr', (req, res) => res.json(getGR()));
app.get('/api/orders', (req, res) => res.json(getOrders()));
app.get('/api/deliveries', (req, res) => res.json(getDeliveries()));
app.get('/api/goods-issue', (req, res) => res.json(getGoodsIssue()));
app.get('/api/stock', (req, res) => res.json(getStock()));
app.get('/api/stock-movements', (req, res) => res.json(getStockMovements()));
app.get('/api/cycle-counts', (req, res) => res.json(getCycleCounts()));
app.get('/api/serials', (req, res) => res.json(getSerials()));

app.post('/api/inbound-plan', (req, res) => {
  const record = addInboundPlan(req.body);
  res.status(201).json(record);
});
app.get('/api/inbound-plan', (req, res) => res.json(listInboundPlans()));

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => {
  console.log(`\n3PL Mock Interface Server가 실행 중입니다.`);
  console.log(`  → http://localhost:${PORT}\n`);
});
