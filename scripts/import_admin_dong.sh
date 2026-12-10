#!/usr/bin/env bash
# 행정동 경계(vuski/admdongkor)를 admin_dong 테이블에 적재한다. 다시 실행하면 기존 데이터를 통째로 바꾼다.
#
# 사용법 (Git Bash · macOS · Linux):
#   export DATABASE_URL='postgresql://USER:PASSWORD@HOST:5432/postgres'   # 명령 기록에 남지 않게 export 로
#   DB_SCHEMA=dangsanchaek ./scripts/import_admin_dong.sh
#
# 환경변수
#   DATABASE_URL  접속 주소 (필수). Supabase 는 Session pooler(5432) 또는 Direct 주소
#   DB_SCHEMA     admin_dong 이 있는 스키마 (기본 public, 운영 Supabase 는 dangsanchaek)
#   ADMDONG_VER   데이터 버전 (기본 ver20261001)
#   ADMDONG_FILE  이미 받아 둔 GeoJSON 경로 (있으면 내려받지 않는다)
#
# 필요한 도구: curl + (psql, ogr2ogr) 또는 Docker.
#   psql·ogr2ogr 가 PC 에 없으면 Docker 컨테이너 안의 것을 대신 쓴다 (설치 불필요, 실행이 끝나면 컨테이너는 지워진다).
#   - ogr2ogr: GDAL 이미지 ($GDAL_IMAGE)
#   - psql   : PostgreSQL 이미지 ($PSQL_IMAGE). DATABASE_URL 은 명령줄이 아닌 환경변수로 넘긴다
#   Docker 로 로컬 DB(localhost)에 넣을 때는 주소의 localhost 를 host.docker.internal 로 바꾼다.
# 앱 서버를 한 번 배포해 Flyway V22(PostGIS·admin_dong 테이블)가 적용된 뒤에 실행한다.
set -euo pipefail

: "${DATABASE_URL:?DATABASE_URL 을 설정하세요}"
export DATABASE_URL
DB_SCHEMA="${DB_SCHEMA:-public}"
ADMDONG_VER="${ADMDONG_VER:-ver20261001}"
MIN_COUNT="${MIN_COUNT:-3000}"
GDAL_IMAGE="${GDAL_IMAGE:-ghcr.io/osgeo/gdal:ubuntu-small-3.10.0}"
PSQL_IMAGE="${PSQL_IMAGE:-postgres:16-alpine}"

here="$(cd "$(dirname "$0")" && pwd)"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT

# Windows Git Bash 에서 docker 에 넘기는 경로가 바뀌지 않게 한다
host_path() { if command -v cygpath >/dev/null 2>&1; then cygpath -w "$1"; else printf '%s' "$1"; fi; }
docker_run() { MSYS_NO_PATHCONV=1 docker run --rm "$@"; }
need_docker() {
  command -v docker >/dev/null 2>&1 && docker info >/dev/null 2>&1 && return 0
  echo "$1 가 없고 Docker 도 실행 중이 아닙니다. Docker Desktop 을 켜거나 $1 를 설치하세요." >&2
  exit 1
}

src="${ADMDONG_FILE:-}"
if [ -z "$src" ]; then
  src="$work/HangJeongDong_${ADMDONG_VER}.geojson"
  url="https://raw.githubusercontent.com/vuski/admdongkor/master/${ADMDONG_VER}/HangJeongDong_${ADMDONG_VER}.geojson"
  echo "[1/3] 내려받는 중: $url"
  curl -fsSL -o "$src" "$url"
else
  echo "[1/3] 받아 둔 파일 사용: $src"
fi

# 원본 좌표계를 확인하고 EPSG:4326(경도·위도)으로 바꾼다. 한 줄에 Feature 하나인 GeoJSONSeq 로 만든다
seq="$work/admin_dong.geojsonl"
if command -v ogr2ogr >/dev/null 2>&1; then
  echo "[2/3] 좌표계 변환 (ogr2ogr)"
  ogr2ogr -f GeoJSONSeq -t_srs EPSG:4326 -nlt PROMOTE_TO_MULTI -lco RS=NO "$seq" "$src"
else
  need_docker ogr2ogr
  echo "[2/3] 좌표계 변환 (Docker: $GDAL_IMAGE)"
  cp "$src" "$work/source.geojson"
  docker_run -v "$(host_path "$work"):/data" "$GDAL_IMAGE" \
    ogr2ogr -f GeoJSONSeq -t_srs EPSG:4326 -nlt PROMOTE_TO_MULTI -lco RS=NO /data/admin_dong.geojsonl /data/source.geojson
fi

echo "[3/3] 행정동 $(wc -l < "$seq" | tr -d ' ')건을 ${DB_SCHEMA}.admin_dong 에 적재합니다."
if command -v psql >/dev/null 2>&1; then
  psql "$DATABASE_URL" -X -q -v schema="$DB_SCHEMA" -v min_count="$MIN_COUNT" \
    -f "$here/sql/admin_dong_import.sql" < "$seq"
else
  need_docker psql
  # -i: 변환한 파일을 표준 입력으로 넘긴다. 주소는 -e DATABASE_URL (값 없이) 로 넘겨 명령줄에 남기지 않는다
  docker_run -i -e DATABASE_URL -v "$(host_path "$here/sql"):/sql:ro" "$PSQL_IMAGE" \
    sh -c 'exec psql "$DATABASE_URL" -X -q -v schema="$0" -v min_count="$1" -f /sql/admin_dong_import.sql' \
    "$DB_SCHEMA" "$MIN_COUNT" < "$seq"
fi
echo "완료"
