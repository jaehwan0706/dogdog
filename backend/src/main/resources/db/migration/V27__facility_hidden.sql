-- 폐업 등으로 신고된 시설을 관리자가 숨긴다. 지도·검색·즐겨찾기·산책 코스 안내에서 빠진다.
-- 시설 신고는 reports 를 함께 쓴다: target_type 에 FACILITY, reason 에 CLOSED(폐업·이전)·WRONG_INFO(정보가 다름) 추가 (컬럼 변경 없음)
ALTER TABLE facilities ADD COLUMN hidden BOOLEAN NOT NULL DEFAULT FALSE;
