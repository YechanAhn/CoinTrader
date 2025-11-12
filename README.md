# CoinTrader - 암호화폐 자동매매 시스템

TradingView의 전략 신호를 기반으로 바이낸스(Binance)와 업비트(Upbit) 거래소에서 자동으로 암호화폐를 매매하는 시스템입니다.

## 주요 기능

- ✅ **TradingView Webhook 연동**: TradingView에서 전략 신호를 받아 자동으로 거래 실행
- ✅ **다중 거래소 지원**: 바이낸스(Binance)와 업비트(Upbit) 동시 지원
- ✅ **정확한 손익 계산**: 수수료, 환차손을 포함한 정확한 손익 추적
- ✅ **실시간 대시보드**: React 기반의 실시간 거래 모니터링 대시보드
- ✅ **포지션 관리**: 진입, 보유, 청산까지 자동 포지션 관리
- ✅ **거래 내역 추적**: 모든 거래 내역 저장 및 조회

## 시스템 구조

```
TradingView Alert → Webhook → Trading Engine → Exchange APIs
                                      ↓
                              PostgreSQL Database
                                      ↓
                              Dashboard API
                                      ↓
                              React Dashboard
```

## 기술 스택

### 백엔드
- **언어**: TypeScript
- **프레임워크**: Node.js + Express.js
- **데이터베이스**: PostgreSQL
- **거래소 API**: Binance API, Upbit API
- **기타**: Winston (로깅), node-cron (스케줄링)

### 프론트엔드
- **프레임워크**: React + TypeScript
- **빌드 도구**: Vite
- **스타일링**: TailwindCSS
- **차트**: Recharts
- **아이콘**: Lucide React

## 설치 방법

### 1. 사전 요구사항

- Node.js 18.x 이상
- PostgreSQL 14.x 이상
- npm 또는 yarn

### 2. 프로젝트 클론

```bash
git clone <repository-url>
cd CoinTrader
```

### 3. 백엔드 설정

```bash
cd backend
npm install

# 환경 변수 설정
cp .env.example .env
# .env 파일을 열어서 API 키와 데이터베이스 정보를 입력하세요
```

#### 환경 변수 설정 (.env)

```env
# Server Configuration
PORT=3000
NODE_ENV=development

# Database Configuration
DB_HOST=localhost
DB_PORT=5432
DB_NAME=cointrader
DB_USER=postgres
DB_PASSWORD=your_password

# Binance API
BINANCE_API_KEY=your_binance_api_key
BINANCE_API_SECRET=your_binance_api_secret
BINANCE_TESTNET=true  # 테스트넷 사용 여부

# Upbit API
UPBIT_ACCESS_KEY=your_upbit_access_key
UPBIT_SECRET_KEY=your_upbit_secret_key

# Webhook Security
WEBHOOK_SECRET=your_webhook_secret_token

# Trading Configuration
MAX_TRADE_AMOUNT_USD=1000
MAX_TRADE_AMOUNT_KRW=1000000
ENABLE_TRADING=false  # 실제 거래 활성화 (테스트 후 true로 변경)
```

### 4. 데이터베이스 설정

```bash
# PostgreSQL 데이터베이스 생성
createdb cointrader

# 스키마 적용
psql -d cointrader -f src/database/schema.sql
```

### 5. 프론트엔드 설정

```bash
cd ../frontend
npm install
```

### 6. 실행

```bash
# 백엔드 실행 (개발 모드)
cd backend
npm run dev

# 프론트엔드 실행 (개발 모드) - 새 터미널에서
cd frontend
npm run dev
```

- 백엔드 API: http://localhost:3000
- 프론트엔드 대시보드: http://localhost:5173

## API 키 발급 방법

### 바이낸스 (Binance)

1. [Binance](https://www.binance.com) 계정 생성
2. API Management 페이지에서 API Key 생성
3. 권한 설정: "Enable Spot & Margin Trading" 체크 (출금 권한은 체크하지 않음)
4. IP 화이트리스트 설정 권장

### 업비트 (Upbit)

1. [Upbit](https://upbit.com) 계정 생성
2. 고객센터 > Open API 안내 페이지에서 API Key 발급
3. 권한 설정: "자산조회", "주문조회", "주문하기" 체크 (출금 권한은 체크하지 않음)
4. IP 화이트리스트 설정 권장

## TradingView Webhook 설정

### 1. TradingView에서 Alert 생성

1. TradingView에서 전략을 작성하고 차트에 적용
2. Alert 생성 (시계 아이콘 클릭)
3. Webhook URL 입력: `http://your-server:3000/webhook/tradingview`

### 2. Webhook 메시지 형식

```json
{
  "secret": "your_webhook_secret",
  "exchange": "binance",
  "symbol": "BTCUSDT",
  "action": "buy",
  "strategy": "My Strategy",
  "price": 50000,
  "quantity": 0.001
}
```

또는 업비트의 경우:

```json
{
  "secret": "your_webhook_secret",
  "exchange": "upbit",
  "symbol": "KRW-BTC",
  "action": "sell",
  "strategy": "My Strategy"
}
```

### 3. TradingView Pine Script 예제

```pine
//@version=5
strategy("My Strategy", overlay=true)

// 전략 로직
longCondition = ta.crossover(ta.sma(close, 14), ta.sma(close, 28))
shortCondition = ta.crossunder(ta.sma(close, 14), ta.sma(close, 28))

if (longCondition)
    strategy.entry("Long", strategy.long, alert_message='{"secret":"your_webhook_secret","exchange":"binance","symbol":"BTCUSDT","action":"buy","strategy":"My Strategy"}')

if (shortCondition)
    strategy.close("Long", alert_message='{"secret":"your_webhook_secret","exchange":"binance","symbol":"BTCUSDT","action":"sell","strategy":"My Strategy"}')
```

## 프로덕션 배포

### 1. 빌드

```bash
# 백엔드 빌드
cd backend
npm run build

# 프론트엔드 빌드
cd ../frontend
npm run build
```

### 2. 실행

```bash
# 백엔드
cd backend
npm start

# 프론트엔드는 Nginx나 다른 웹 서버로 서빙
```

### 3. 환경 변수

프로덕션 환경에서는 반드시:
- `NODE_ENV=production` 설정
- `ENABLE_TRADING=true` (실제 거래 활성화)
- 강력한 `WEBHOOK_SECRET` 사용
- HTTPS 사용
- 방화벽 및 보안 설정

## 대시보드 기능

### 메인 화면

- **총 자산**: 전체 자산 (KRW 환산)
- **총 손익**: 실현 손익 + 미실현 손익
- **오늘 손익**: 당일 거래 손익
- **보유 포지션**: 현재 보유 중인 포지션 수
- **총 거래 수**: 전체 거래 횟수
- **승률**: 수익이 난 거래 비율

### 차트

- 일별 손익 추이 (최근 30일)

### 테이블

- **보유 포지션**: 현재 보유 중인 포지션 상세 정보
- **거래 내역**: 최근 거래 내역

## 보안 주의사항

⚠️ **중요**: 다음 보안 사항을 반드시 준수하세요

1. **API 키 관리**
   - `.env` 파일을 절대 Git에 커밋하지 마세요
   - API 키에 출금 권한을 부여하지 마세요
   - IP 화이트리스트를 설정하세요

2. **Webhook 보안**
   - 강력한 `WEBHOOK_SECRET` 사용
   - HTTPS 사용 권장
   - 방화벽에서 불필요한 포트 차단

3. **데이터베이스**
   - 강력한 데이터베이스 비밀번호 사용
   - 외부 접근 제한

4. **거래 제한**
   - `MAX_TRADE_AMOUNT_USD`와 `MAX_TRADE_AMOUNT_KRW` 설정
   - 처음에는 소액으로 테스트

## 문제 해결

### 데이터베이스 연결 실패

```bash
# PostgreSQL이 실행 중인지 확인
pg_isready

# 데이터베이스 존재 확인
psql -l | grep cointrader
```

### API 키 오류

- API 키와 Secret이 올바른지 확인
- 거래소에서 API 권한이 올바르게 설정되었는지 확인
- IP 화이트리스트 확인

### Webhook 수신 실패

- 서버가 실행 중인지 확인
- 방화벽 설정 확인
- Webhook URL이 올바른지 확인
- `WEBHOOK_SECRET`이 일치하는지 확인

## 라이선스

MIT License

## 면책 조항

⚠️ **이 소프트웨어는 교육 및 연구 목적으로 제공됩니다.**

- 암호화폐 거래는 높은 리스크를 동반합니다.
- 이 소프트웨어를 사용하여 발생한 손실에 대해 개발자는 책임지지 않습니다.
- 실제 거래 전에 충분한 테스트를 수행하세요.
- 투자는 본인의 책임입니다.

## 기여

버그 리포트 및 개선 제안은 Issues를 통해 해주세요.

## 문서

자세한 내용은 [PRD.md](./PRD.md)를 참조하세요.
