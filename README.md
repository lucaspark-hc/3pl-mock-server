# 3PL Mock Interface Server

3PL 개발계획서 2.4장 "가상 인터페이스(Mock Interface) 전략"에 따라 만든 가짜 SAP 응답 서버입니다.
지금은 더미 데이터를 반환하지만, 나중에 실제 SAP 연결이 확정되면 `data.js` 안의 함수들만
실제 SAP OData/RFC 호출로 교체하면 됩니다 (Portal 쪽 코드는 그대로 둬도 됨).

## 처음 실행하는 방법

1. 이 폴더(3pl-mock-server)에서 터미널(PowerShell)을 열기
2. `npm install` 실행 (최초 1회만)
3. `npm start` 실행
4. 터미널에 `http://localhost:4000` 이 뜨면 정상 실행된 것
5. 브라우저에서 `http://localhost:4000` 접속 → API 목록이 보이면 성공
6. `http://localhost:4000/api/stock` 처럼 각 링크를 눌러보면 JSON 데이터가 바로 보임

## 종료하는 방법

터미널에서 `Ctrl + C`

## 포함된 API

| 메서드 | 경로 | 설명 |
|---|---|---|
| GET | /api/inbound | PO / 입고예정 |
| GET | /api/gr | GR 입고실적 |
| GET | /api/orders | SO 출고주문 |
| GET | /api/deliveries | DO 배송지시 |
| GET | /api/goods-issue | GI 출고확정 |
| GET | /api/stock | 재고 현황 |
| GET | /api/serials | 시리얼 이력 |
| POST | /api/inbound-plan | 입고 예정 등록 (Portal → SAP 역방향) |
| GET | /api/inbound-plan | 등록된 입고예정 목록 확인 |

## 3pl-portal(React)과 함께 실행하기

Mock 서버(포트 4000)와 Portal(포트 5173)은 **동시에, 각각 별도의 터미널 창**에서 띄워야 합니다.

- 터미널 1: `3pl-mock-server` 폴더에서 `npm start`
- 터미널 2: `3pl-portal` 폴더에서 `npm run dev`

두 개를 동시에 켜둔 상태에서 Portal 코드가 Mock 서버를 호출하도록 연결하는 작업은 다음 단계에서 진행합니다.
