#!/bin/bash
# scripts/quick-start.sh

set -e

echo "🚀 Code Review Agent 프로젝트 초기화 중..."

# 1. 의존성 설치
echo "📦 의존성 설치 중..."
bun install

# 2. 환경변수 설정
if [ ! -f .env ]; then
  echo "⚙️ .env 파일 생성 중..."
  cp .env.example .env
  echo "⚠️  .env 파일에 API 키를 설정해주세요!"
fi

# 3. Docker 환경 시작
echo "🐳 Docker 컨테이너 시작 중..."
docker-compose up -d

# 4. DB 준비 대기
echo "⏳ 데이터베이스 준비 대기 중..."
sleep 5

# 5. 빌드
echo "🔨 프로젝트 빌드 중..."
bun run build

echo "✅ 초기화 완료!"
echo ""
echo "다음 단계:"
echo "  1. .env 파일에 API 키 설정"
echo "  2. bun run --filter @code-review-agent/embedder dev -- --path ./ 로 현재 레포 임베딩"
echo "  3. bun run --filter @code-review-agent/review-bot dev 로 리뷰 봇 시작"
echo "  4. bun run --filter @code-review-agent/testgen dev generate <filepath> 로 테스트 생성"
