#!/usr/bin/env bash
# 행정동 경계(vuski/admdongkor)를 admin_dong 테이블에 적재한다. 다시 실행하면 기존 데이터를 통째로 바꾼다.
#
# 사용법:
#   DATABASE_URL='postgresql://USER:PASSWORD@HOST:5432/postgres' DB_SCHEMA=dangsanchaek ./scripts/import_admin_dong.sh
#   (로컬 docker compose: DATABASE_URL='postgresql://postgres:postgres@localhost:5432/dangsanchaek' DB_SCHEMA=public)
#
# 환경변수
#   DATABASE_URL  접속 주소 (필수). 비밀번호는 명령 기록에 남지 않게 export 로 넣거나 ~/.pgpass 를 쓴다
#   DB_SCHEMA     admin_dong 이 있는 스키마 (기본 public, 운영 Supabase 는 dangsanchaek)
#   ADMDONG_VER   데이터 버전 (기본 ver20261001)
#   ADMDONG_FILE  이미 받아 둔 GeoJSON 경로 (있으면 내려받지 않는다)
#
# 필요한 도구: curl, psql, ogr2ogr(GDAL). ogr2ogr 가 없으면 Docker 의 GDAL 이미지를 쓴다.
# 앱 서버를 한 번 배포해 Flyway V22(PostGIS·admin_dong 테이블)가 적용된 뒤에 실행한다.
set -euo pipefail

: "${DATABASE_URL:?DATABASE_URL 을 설정하세요}"
DB_SCHEMA="${DB_SCHEMA:-public}"
ADMDONG_VER="${ADMDONG_VER:-ver20261001}"
MIN_COUNT="${MIN_COUNT:-3000}"
GDAL_IMAGE="${GDAL_IMAGE:-ghcr.io/osgeo/gdal:ubuntu-small-3.10.0}"

here="$(cd "$(dirname "$0")" && pwd)"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT

src="${ADMDONG_FILE:-}"
if [ -z "$src" ]; then
  src="$work/HangJeongDong_${ADMDONG_VER}.geojson"
  url="https://raw.githubusercontent.com/vuski/admdongkor/master/${ADMDONG_VER}/HangJeongDong_${ADMDONG_VER}.geojson"
  echo "내려받는 중: $url"
  curl -fsSL -o "$src" "$url"
fi

# 원본 좌표계를 확인하고 EPSG:4326(경도·위도)으로 바꾼다. 한 줄에 Feature 하나인 GeoJSONSeq 로 만든다
seq="$work/admin_dong.geojsonl"
if command -v ogr2ogr >/dev/null 2>&1; then
  echo "원본 좌표계: $(ogrinfo -so -al "$src" 2>/dev/null | grep -m1 -iE 'ID\[|AUTHORITY|Layer SRS' || echo '확인 불가')"
  ogr2ogr -f GeoJSONSeq -t_srs EPSG:4326 -nlt PROMOTE_TO_MULTI -lco RS=NO "$seq" "$src"
else
  echo "ogr2ogr 가 없어 Docker($GDAL_IMAGE)로 변환합니다."
  cp "$src" "$work/source.geojson"
  docker run --rm -v "$work:/data" "$GDAL_IMAGE" \
    ogr2ogr -f GeoJSONSeq -t_srs EPSG:4326 -nlt PROMOTE_TO_MULTI -lco RS=NO /data/admin_dong.geojsonl /data/source.geojson
fi

echo "행정동 $(wc -l < "$seq" | tr -d ' ')건을 ${DB_SCHEMA}.admin_dong 에 적재합니다."
psql "$DATABASE_URL" -X -q \
  -v schema="$DB_SCHEMA" -v min_count="$MIN_COUNT" \
  -f "$here/sql/admin_dong_import.sql" < "$seq"
echo "완료"
