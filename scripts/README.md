# scripts

## import_admin_dong.sh — 행정동 경계 적재

커뮤니티 동네(좌표 → 행정동)에 쓰는 경계 데이터를 `admin_dong` 테이블에 넣는다.
테이블과 PostGIS 확장은 Flyway `V22__postgis_admin_dong` 이 만들고, 데이터는 크기(약 35MB)가 커서 이 스크립트로 따로 넣는다.

| 항목 | 값 |
|---|---|
| 데이터 | [vuski/admdongkor](https://github.com/vuski/admdongkor) (통계청 행정동 경계 기반) |
| 버전 | `ver20261001` (2026-10-01 기준, 3,559개 행정동) |
| 원본 좌표계 | CRS84 (= WGS84 경도·위도). 스크립트가 `ogr2ogr -t_srs EPSG:4326` 으로 한 번 더 맞춘다 |
| 코드 | `adm_cd2` (행정안전부 행정동 코드 10자리, 카카오 행정동 코드와 같은 체계) → `admin_dong.adm_cd` |
| DB 크기 | 약 26MB (GIST 인덱스 포함) |

### 실행

필요한 도구: `curl`(Git Bash 에 들어 있음)과 **`psql`·`ogr2ogr` 또는 Docker**.
`psql`·`ogr2ogr` 가 PC 에 없으면 스크립트가 Docker 컨테이너 안의 것을 대신 쓴다. 그래서 Docker Desktop 만 켜져 있으면 따로 설치할 것이 없다.

| 단계 | 하는 일 | PC 에 도구가 없을 때 쓰는 Docker 이미지 |
|---|---|---|
| 1. 내려받기 | GitHub 에서 GeoJSON(약 35MB)을 임시 폴더로 받는다 | 없음 (curl) |
| 2. 좌표계 변환 | `ogr2ogr` 로 EPSG:4326 변환 + 한 줄에 동 하나(GeoJSONSeq) | `ghcr.io/osgeo/gdal:ubuntu-small-3.10.0` (GDAL) |
| 3. 적재 | `psql` 로 임시 테이블에 넣고 검사한 뒤 `admin_dong` 을 한 번에 교체 | `postgres:16-alpine` (psql 만 사용, DB 서버는 띄우지 않음) |

- 컨테이너는 한 번 실행하고 바로 지워진다(`--rm`). 이미지는 처음 한 번만 내려받는다.
- 접속 주소(`DATABASE_URL`)는 컨테이너에 환경변수로 넘겨 명령줄·기록에 남지 않는다.
- Docker 로 로컬 DB 에 넣을 때는 주소의 `localhost` 를 `host.docker.internal` 로 바꾼다 (컨테이너 안의 localhost 는 컨테이너 자신).

```bash
# 운영 Supabase (Git Bash 에서, Docker Desktop 을 켠 상태)
# 주소: Supabase → Connect → Session pooler (포트 5432). [YOUR-PASSWORD] 를 DB 비밀번호로 바꾼다
export DATABASE_URL='postgresql://...'
DB_SCHEMA=dangsanchaek ./scripts/import_admin_dong.sh
unset DATABASE_URL

# 로컬 (backend/docker-compose.yml 의 postgis, 서버를 한 번 띄워 Flyway 를 적용한 뒤)
DATABASE_URL='postgresql://postgres:postgres@host.docker.internal:5432/dangsanchaek' DB_SCHEMA=public ./scripts/import_admin_dong.sh
```

- 다시 실행해도 안전하다: 한 트랜잭션에서 기존 행을 지우고 새로 넣는다. 도중에 실패하면 기존 데이터가 그대로 남는다.
- 3,000건보다 적거나, 한국 범위(EPSG:4326)를 벗어난 경계가 있거나, 코드가 10자리가 아니면 바꾸지 않고 멈춘다.
- Transaction pooler(6543)는 임시 테이블을 쓸 수 없어 안 된다.
- 새 버전으로 바꿀 때: `ADMDONG_VER=ver2027xxxx` 로 실행하고 위 표의 버전·기준일을 고친다.

### 이름 맞추기

기존에 카카오로 저장된 동네와 같은 형식으로 넣는다 (`scripts/sql/admin_dong_swap.sql`).

- 일반구는 띄어 쓴다: `천안시서북구` → `천안시 서북구` (커뮤니티가 이 공백으로 천안시 전체를 묶는다)
- 세종은 시군구 대신 시도 이름: `세종시` → `세종특별자치시`
- 동 이름은 `adm_nm` 의 마지막 단어
