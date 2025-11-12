# 암호화폐 자동매매 시스템 PRD (Product Requirements Document)

## 1. 프로젝트 개요

### 1.1 목적
TradingView의 전략 신호를 기반으로 바이낸스(Binance)와 업비트(Upbit) 거래소에서 자동으로 암호화폐를 매매하는 시스템 구축

### 1.2 핵심 가치 제안
- TradingView의 강력한 차트 분석과 전략을 실제 거래로 자동화
- 다중 거래소 지원으로 유동성 및 거래 기회 극대화
- 정확한 손익 추적 (수수료, 환차손 포함)
- 실시간 대시보드를 통한 거래 모니터링

---

## 2. 시스템 아키텍처

### 2.1 기술 스택
**백엔드:**
- Node.js + TypeScript
- Express.js (Webhook 서버)
- PostgreSQL (거래 내역, 포지션 관리)
- Redis (캐싱, 레이트 리밋)

**프론트엔드:**
- React + TypeScript
- Recharts (차트 라이브러리)
- TailwindCSS (스타일링)

**API 통합:**
- Binance API
- Upbit API
- TradingView Webhook

### 2.2 시스템 구성도
```
TradingView Alert
       ↓
    Webhook
       ↓
  Signal Parser
       ↓
  Trading Engine
       ↓
  ┌─────────────┐
  │             │
  ↓             ↓
Binance API   Upbit API
  │             │
  └──────┬──────┘
         ↓
   Database (PostgreSQL)
         ↓
   Dashboard API
         ↓
   React Dashboard
```

---

## 3. 핵심 기능 요구사항

### 3.1 TradingView 신호 수신
**기능:**
- TradingView에서 보내는 Webhook 신호 수신
- 신호 검증 및 파싱

**신호 형식:**
```json
{
  "exchange": "binance" | "upbit",
  "symbol": "BTCUSDT" | "KRW-BTC",
  "action": "buy" | "sell" | "close",
  "strategy": "strategy_name",
  "price": 50000.00,
  "quantity": 0.01,
  "timestamp": "2025-11-12T10:30:00Z"
}
```

**요구사항:**
- ✓ POST 요청으로 Webhook 수신
- ✓ 인증 토큰 검증 (보안)
- ✓ 신호 로깅 및 감사 추적
- ✓ 중복 신호 방지

### 3.2 바이낸스 거래소 연동
**기능:**
- 현물 거래 (Spot Trading)
- 주문 생성, 조회, 취소
- 잔고 조회
- 실시간 가격 조회

**지원 주문 타입:**
- 시장가 주문 (Market Order)
- 지정가 주문 (Limit Order)

**요구사항:**
- ✓ API Key 및 Secret 안전한 관리
- ✓ 레이트 리밋 준수
- ✓ 에러 핸들링 및 재시도 로직
- ✓ 거래 수수료 자동 계산

### 3.3 업비트 거래소 연동
**기능:**
- 원화(KRW) 마켓 거래
- 주문 생성, 조회, 취소
- 잔고 조회
- 실시간 가격 조회

**지원 주문 타입:**
- 시장가 주문 (Market Order)
- 지정가 주문 (Limit Order)

**요구사항:**
- ✓ API Key 및 Secret 안전한 관리
- ✓ JWT 토큰 생성 및 서명
- ✓ 레이트 리밋 준수
- ✓ 거래 수수료 자동 계산 (0.05% 기본)

### 3.4 거래 실행 엔진
**기능:**
- 신호 기반 자동 주문 생성
- 포지션 관리 (진입/청산)
- 리스크 관리

**요구사항:**
- ✓ 거래소별 API 호출 추상화
- ✓ 거래 전 잔고 확인
- ✓ 최소 주문 금액 검증
- ✓ 거래 실행 결과 로깅
- ✓ 실패 시 알림 및 재시도

### 3.5 손익 계산 시스템
**기능:**
- 실시간 손익 계산
- 실현 손익 (Realized P&L)
- 미실현 손익 (Unrealized P&L)
- 수수료 추적
- 환차손 계산 (업비트 KRW ↔ 바이낸스 USDT)

**계산 항목:**
1. **매매 손익**
   - 매수가 vs 매도가

2. **거래 수수료**
   - 바이낸스: 0.1% (기본)
   - 업비트: 0.05% (기본)

3. **환차손익**
   - KRW ↔ USDT 환율 변동
   - 기준 환율: 거래 시점 환율

4. **순손익**
   - 순손익 = 매매손익 - 수수료 ± 환차손익

**요구사항:**
- ✓ 실시간 손익 업데이트
- ✓ 거래소별 손익 분리 계산
- ✓ 일별/주별/월별 손익 집계
- ✓ ROI (투자 수익률) 계산

### 3.6 데이터베이스 설계
**테이블 구조:**

1. **trades (거래 내역)**
```sql
- id (PK)
- exchange (binance/upbit)
- symbol (거래쌍)
- side (buy/sell)
- order_type (market/limit)
- quantity (수량)
- price (체결가)
- fee (수수료)
- fee_currency (수수료 통화)
- timestamp
- strategy_name
- status (pending/filled/cancelled)
```

2. **positions (포지션)**
```sql
- id (PK)
- exchange
- symbol
- entry_price (진입가)
- quantity (보유량)
- current_price (현재가)
- unrealized_pnl (미실현 손익)
- realized_pnl (실현 손익)
- total_fee (누적 수수료)
- opened_at
- closed_at
```

3. **signals (수신 신호)**
```sql
- id (PK)
- exchange
- symbol
- action
- strategy
- price
- quantity
- received_at
- processed (boolean)
- executed_trade_id (FK)
```

4. **balances (잔고 스냅샷)**
```sql
- id (PK)
- exchange
- currency
- available
- locked
- total_value_krw (원화 환산)
- timestamp
```

5. **exchange_rates (환율)**
```sql
- id (PK)
- from_currency
- to_currency
- rate
- timestamp
```

### 3.7 대시보드
**페이지 구성:**

1. **메인 대시보드**
   - 총 자산 (원화 환산)
   - 총 손익 (금액 + %)
   - 거래소별 자산 분포
   - 일별 손익 차트

2. **거래 내역**
   - 실시간 거래 내역 테이블
   - 필터링 (거래소, 심볼, 날짜)
   - 상세 정보 모달

3. **포지션 현황**
   - 현재 보유 포지션
   - 미실현 손익
   - 포지션별 수익률

4. **손익 분석**
   - 실현 손익 vs 미실현 손익
   - 전략별 수익률
   - 거래소별 수익률
   - 월별 손익 추이

5. **설정**
   - API 키 관리
   - Webhook URL 표시
   - 알림 설정

**요구사항:**
- ✓ 반응형 디자인 (모바일 지원)
- ✓ 실시간 데이터 업데이트 (WebSocket or Polling)
- ✓ 다크 모드 지원
- ✓ 데이터 내보내기 (CSV/Excel)

---

## 4. 비기능 요구사항

### 4.1 보안
- API 키 암호화 저장
- Webhook 인증 토큰
- HTTPS 통신
- SQL Injection 방지
- Rate Limiting

### 4.2 성능
- Webhook 응답 시간 < 500ms
- 거래 실행 시간 < 2초
- 대시보드 로딩 시간 < 1초

### 4.3 안정성
- 자동 재시도 메커니즘
- 에러 로깅 및 모니터링
- 거래 실패 알림
- 99% 가동률 목표

### 4.4 확장성
- 추가 거래소 연동 가능한 구조
- 추가 전략 플러그인 지원
- 멀티 계정 지원 (향후)

---

## 5. 리스크 및 제약사항

### 5.1 리스크
- **시장 리스크**: 급격한 가격 변동
- **기술 리스크**: API 장애, 네트워크 지연
- **보안 리스크**: API 키 유출
- **규제 리스크**: 거래소 정책 변경

### 5.2 제약사항
- 업비트는 원화(KRW) 마켓만 지원
- 바이낸스는 USDT 마켓 기준
- 레이트 리밋 준수 필요
- 최소 주문 금액 제한

### 5.3 위험 완화 전략
- 거래 전 잔고 확인
- 최대 주문 금액 제한 설정
- API 키 권한 최소화 (출금 권한 제외)
- 정기적인 백업

---

## 6. 개발 로드맵

### Phase 1: 기초 인프라 (주 1-2)
- [x] 프로젝트 구조 설정
- [ ] 데이터베이스 스키마 구현
- [ ] 기본 API 서버 구축
- [ ] TradingView Webhook 수신

### Phase 2: 거래소 연동 (주 2-3)
- [ ] 바이낸스 API 모듈
- [ ] 업비트 API 모듈
- [ ] 거래 실행 엔진
- [ ] 단위 테스트

### Phase 3: 손익 시스템 (주 3-4)
- [ ] 손익 계산 로직
- [ ] 환차손 계산
- [ ] 수수료 추적
- [ ] 집계 및 리포팅

### Phase 4: 대시보드 (주 4-5)
- [ ] 백엔드 API
- [ ] 프론트엔드 UI
- [ ] 차트 및 시각화
- [ ] 실시간 업데이트

### Phase 5: 테스트 및 배포 (주 5-6)
- [ ] 통합 테스트
- [ ] 보안 검토
- [ ] 문서화
- [ ] 배포 환경 구성

---

## 7. 성공 지표

### 7.1 기술 지표
- Webhook 응답 시간 < 500ms
- 거래 성공률 > 99%
- 시스템 가동률 > 99%

### 7.2 비즈니스 지표
- 정확한 손익 계산 (오차율 < 0.1%)
- 사용자 만족도
- 거래 처리량

---

## 8. 용어 정의

- **Webhook**: TradingView에서 신호를 보내는 HTTP 콜백
- **현물 거래**: 즉시 결제되는 일반 암호화폐 거래
- **포지션**: 보유 중인 암호화폐 수량
- **실현 손익**: 매도하여 확정된 손익
- **미실현 손익**: 보유 중인 포지션의 평가 손익
- **환차손**: 환율 변동으로 인한 손익
- **레이트 리밋**: API 호출 횟수 제한

---

## 9. 참고 자료

- [Binance API Documentation](https://binance-docs.github.io/apidocs/spot/en/)
- [Upbit API Documentation](https://docs.upbit.com/)
- [TradingView Webhooks Guide](https://www.tradingview.com/support/solutions/43000529348-about-webhooks/)

---

**문서 버전**: 1.0
**작성일**: 2025-11-12
**작성자**: CoinTrader Team
**검토일**: -
**승인일**: -
