# CoinTrader 설치 및 설정 가이드

## 목차

1. [시스템 요구사항](#시스템-요구사항)
2. [PostgreSQL 설치](#postgresql-설치)
3. [프로젝트 설정](#프로젝트-설정)
4. [거래소 API 키 발급](#거래소-api-키-발급)
5. [TradingView 설정](#tradingview-설정)
6. [테스트 실행](#테스트-실행)
7. [프로덕션 배포](#프로덕션-배포)

---

## 시스템 요구사항

- **운영체제**: Ubuntu 20.04+ / macOS / Windows 10+
- **Node.js**: 18.x 이상
- **PostgreSQL**: 14.x 이상
- **메모리**: 최소 2GB RAM
- **디스크**: 최소 10GB 여유 공간

---

## PostgreSQL 설치

### Ubuntu/Debian

```bash
# PostgreSQL 설치
sudo apt update
sudo apt install postgresql postgresql-contrib

# PostgreSQL 서비스 시작
sudo systemctl start postgresql
sudo systemctl enable postgresql

# postgres 사용자로 전환
sudo -i -u postgres

# psql 실행
psql

# 새 사용자 생성
CREATE USER cointrader WITH PASSWORD 'your_secure_password';

# 데이터베이스 생성
CREATE DATABASE cointrader OWNER cointrader;

# 권한 부여
GRANT ALL PRIVILEGES ON DATABASE cointrader TO cointrader;

# 종료
\q
exit
```

### macOS

```bash
# Homebrew로 PostgreSQL 설치
brew install postgresql@14

# 서비스 시작
brew services start postgresql@14

# 데이터베이스 생성
createdb cointrader

# psql 접속
psql cointrader

# 나머지는 Ubuntu와 동일
```

### Windows

1. [PostgreSQL 공식 사이트](https://www.postgresql.org/download/windows/)에서 설치 프로그램 다운로드
2. 설치 프로그램 실행 및 기본 설정으로 설치
3. pgAdmin을 사용하여 데이터베이스 생성

---

## 프로젝트 설정

### 1. 저장소 클론

```bash
git clone <repository-url>
cd CoinTrader
```

### 2. 백엔드 설정

```bash
cd backend

# 패키지 설치
npm install

# 환경 변수 파일 생성
cp .env.example .env

# .env 파일 편집
nano .env  # 또는 선호하는 에디터 사용
```

### 3. .env 파일 설정

```env
# Server Configuration
PORT=3000
NODE_ENV=development

# Database Configuration
DB_HOST=localhost
DB_PORT=5432
DB_NAME=cointrader
DB_USER=cointrader
DB_PASSWORD=your_secure_password

# Binance API (먼저 테스트넷으로 시작)
BINANCE_API_KEY=
BINANCE_API_SECRET=
BINANCE_TESTNET=true

# Upbit API
UPBIT_ACCESS_KEY=
UPBIT_SECRET_KEY=

# Webhook Security (강력한 랜덤 문자열 생성)
WEBHOOK_SECRET=

# Trading Configuration
MAX_TRADE_AMOUNT_USD=100  # 테스트용으로 소액 설정
MAX_TRADE_AMOUNT_KRW=100000
ENABLE_TRADING=false  # 테스트 완료 후 true로 변경

# Logging
LOG_LEVEL=info
```

### 4. 데이터베이스 스키마 적용

```bash
# PostgreSQL에 스키마 적용
psql -U cointrader -d cointrader -f src/database/schema.sql

# 또는 직접 psql로
psql -U cointrader -d cointrader
\i src/database/schema.sql
```

### 5. 프론트엔드 설정

```bash
cd ../frontend

# 패키지 설치
npm install
```

### 6. 서버 실행 테스트

```bash
# 터미널 1: 백엔드
cd backend
npm run dev

# 터미널 2: 프론트엔드
cd frontend
npm run dev
```

브라우저에서 http://localhost:5173 접속

---

## 거래소 API 키 발급

### 바이낸스 (Binance)

#### 테스트넷 (권장 - 먼저 이것으로 테스트)

1. [Binance Testnet](https://testnet.binance.vision/) 접속
2. GitHub로 로그인
3. API Keys 생성
4. `.env` 파일에 키 입력
5. `BINANCE_TESTNET=true` 설정

#### 실제 계정

1. [Binance](https://www.binance.com) 가입 및 인증 완료
2. 계정 > API Management
3. "Create API" 클릭
4. 라벨 입력 (예: "CoinTrader")
5. 2FA 인증 완료
6. API Key와 Secret Key 복사 (Secret Key는 한 번만 표시됨!)
7. 권한 설정:
   - ✅ Enable Spot & Margin Trading
   - ❌ Enable Withdrawals (절대 체크하지 마세요!)
8. IP 접근 제한 설정 (선택사항이지만 권장)

### 업비트 (Upbit)

1. [Upbit](https://upbit.com) 가입 및 본인인증 완료
2. 고객센터 > 자주 찾는 질문 > Open API 안내
3. "Open API 사용 신청" 클릭
4. 권한 설정:
   - ✅ 자산 조회
   - ✅ 주문 조회
   - ✅ 주문 하기
   - ❌ 출금 (절대 체크하지 마세요!)
5. IP 주소 등록 (필수)
6. Access Key와 Secret Key 저장

---

## TradingView 설정

### 1. 전략 작성

```pine
//@version=5
strategy("CoinTrader Test Strategy", overlay=true)

// 간단한 이동평균 교차 전략
fastMA = ta.sma(close, 10)
slowMA = ta.sma(close, 20)

plot(fastMA, color=color.blue, title="Fast MA")
plot(slowMA, color=color.red, title="Slow MA")

// 매수 신호
if ta.crossover(fastMA, slowMA)
    strategy.entry("Long", strategy.long,
        alert_message='{"secret":"YOUR_WEBHOOK_SECRET","exchange":"binance","symbol":"BTCUSDT","action":"buy","strategy":"MA Cross"}')

// 매도 신호
if ta.crossunder(fastMA, slowMA)
    strategy.close("Long",
        alert_message='{"secret":"YOUR_WEBHOOK_SECRET","exchange":"binance","symbol":"BTCUSDT","action":"sell","strategy":"MA Cross"}')
```

### 2. Alert 설정

1. 차트에 전략 적용
2. 시계 아이콘 클릭
3. 설정:
   - **Condition**: 전략 이름 선택
   - **Options**: "Once Per Bar Close" 선택
   - **Alert actions**: "Webhook URL" 입력
   - **Webhook URL**: `http://your-server-ip:3000/webhook/tradingview`
   - **Message**: `{{strategy.order.alert_message}}`

### 3. 로컬 테스트용 ngrok 사용

로컬에서 테스트하는 경우:

```bash
# ngrok 설치 (https://ngrok.com)
# 회원가입 후 authtoken 설정

# 3000번 포트 터널링
ngrok http 3000

# ngrok이 제공하는 URL을 TradingView Webhook URL에 입력
# 예: https://abc123.ngrok.io/webhook/tradingview
```

---

## 테스트 실행

### 1. Webhook 테스트

```bash
# 백엔드가 실행 중인 상태에서
curl -X POST http://localhost:3000/webhook/tradingview \
  -H "Content-Type: application/json" \
  -H "x-webhook-secret: YOUR_WEBHOOK_SECRET" \
  -d '{
    "exchange": "binance",
    "symbol": "BTCUSDT",
    "action": "buy",
    "strategy": "Test Strategy"
  }'
```

### 2. API 연결 테스트

```bash
# 건강 체크
curl http://localhost:3000/health

# 대시보드 통계
curl http://localhost:3000/dashboard/stats
```

### 3. 거래소 API 테스트

백엔드 로그를 확인하여 API 연결 상태를 체크하세요:

```bash
# 로그 파일 확인
tail -f backend/logs/combined.log

# 에러 로그
tail -f backend/logs/error.log
```

### 4. 실제 거래 전 체크리스트

- [ ] 바이낸스 테스트넷에서 충분히 테스트
- [ ] 모든 API 키가 올바르게 설정됨
- [ ] Webhook이 정상 작동함
- [ ] 대시보드에서 데이터가 표시됨
- [ ] 최대 거래 금액이 적절하게 설정됨
- [ ] 로그가 정상적으로 기록됨
- [ ] `.env` 파일이 안전하게 보관됨

---

## 프로덕션 배포

### 1. 서버 준비

```bash
# Ubuntu 서버
sudo apt update
sudo apt upgrade -y

# Node.js 설치
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt install -y nodejs

# PostgreSQL 설치 (위 섹션 참조)

# PM2 설치 (프로세스 관리자)
sudo npm install -g pm2
```

### 2. 프로젝트 배포

```bash
# Git으로 프로젝트 클론
git clone <repository-url>
cd CoinTrader

# 백엔드 빌드
cd backend
npm install --production
npm run build

# 환경 변수 설정
nano .env
# NODE_ENV=production 설정
# ENABLE_TRADING=true 설정

# PM2로 실행
pm2 start dist/index.js --name cointrader-backend
pm2 save
pm2 startup
```

### 3. Nginx 설정 (프론트엔드)

```bash
# Nginx 설치
sudo apt install nginx

# 프론트엔드 빌드
cd ../frontend
npm install
npm run build

# Nginx 설정
sudo nano /etc/nginx/sites-available/cointrader

# 다음 내용 입력:
```

```nginx
server {
    listen 80;
    server_name your-domain.com;

    # 프론트엔드
    location / {
        root /path/to/CoinTrader/frontend/dist;
        try_files $uri $uri/ /index.html;
    }

    # 백엔드 API
    location /api/ {
        proxy_pass http://localhost:3000/;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }
}
```

```bash
# 설정 활성화
sudo ln -s /etc/nginx/sites-available/cointrader /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl restart nginx
```

### 4. SSL 인증서 (Let's Encrypt)

```bash
# Certbot 설치
sudo apt install certbot python3-certbot-nginx

# SSL 인증서 발급
sudo certbot --nginx -d your-domain.com

# 자동 갱신 테스트
sudo certbot renew --dry-run
```

### 5. 방화벽 설정

```bash
# UFW 설정
sudo ufw allow 22    # SSH
sudo ufw allow 80    # HTTP
sudo ufw allow 443   # HTTPS
sudo ufw enable
```

### 6. 모니터링

```bash
# PM2 모니터링
pm2 monit

# 로그 확인
pm2 logs cointrader-backend

# 서버 재시작 시 자동 실행
pm2 startup
pm2 save
```

---

## 백업 및 유지보수

### 데이터베이스 백업

```bash
# 백업 스크립트 생성
nano ~/backup_db.sh
```

```bash
#!/bin/bash
BACKUP_DIR="/path/to/backups"
DATE=$(date +%Y%m%d_%H%M%S)
pg_dump -U cointrader cointrader | gzip > $BACKUP_DIR/cointrader_$DATE.sql.gz

# 7일 이상 된 백업 삭제
find $BACKUP_DIR -name "cointrader_*.sql.gz" -mtime +7 -delete
```

```bash
# 실행 권한 부여
chmod +x ~/backup_db.sh

# 크론탭에 등록 (매일 새벽 2시)
crontab -e
0 2 * * * /home/user/backup_db.sh
```

### 로그 로테이션

```bash
# logrotate 설정
sudo nano /etc/logrotate.d/cointrader
```

```
/path/to/CoinTrader/backend/logs/*.log {
    daily
    rotate 14
    compress
    delaycompress
    missingok
    notifempty
    create 0644 user user
}
```

---

## 문제 해결

자세한 내용은 README.md의 "문제 해결" 섹션을 참조하세요.

## 지원

문제가 발생하면 GitHub Issues에 등록해주세요.
