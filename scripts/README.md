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

필요한 도구: `curl`, `psql`, `ogr2ogr`(GDAL, 없으면 Docker 로 GDAL 이미지를 쓴다). macOS·Linux·WSL 에서 실행한다.

```bash
# 로컬 (backend/docker-compose.yml 의 postgis, 서버를 한 번 띄워 Flyway 를 적용한 뒤)
DATABASE_URL='postgresql://postgres:postgres@localhost:5432/dangsanchaek' DB_SCHEMA=public ./scripts/import_admin_dong.sh

# 운영 Supabase: Project Settings → Database → Connection string 의 Session pooler(5432) 또는 Direct 주소
export DATABASE_URL='postgresql://...'   # 비밀번호가 명령 기록에 남지 않게 export 로
DB_SCHEMA=dangsanchaek ./scripts/import_admin_dong.sh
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
