import test from 'node:test';
import assert from 'node:assert/strict';
import { mergeParks } from '../src/utils/parks.ts';
import { naverPlaceWebUrl, naverWalkAppUrl } from '../src/utils/naverMap.ts';
import { DEFAULT_FACILITY_CATEGORIES, FACILITY_GROUPS } from '../src/types/facility.ts';

const at = { latitude: 37.5, longitude: 127, address: null };
const cityParks = { parks: [{ id: 1, name: '정동 공원', parkType: '근린공원', ...at }, { id: 2, name: '한강공원', parkType: '근린공원', ...at }], truncated: false };
const places = { facilities: [
  { id: 1, name: '한강 공원', category: 'TRAVEL', categoryLabel: '공원', ...at },
  { id: 3, name: '애견카페', category: 'CAFE', categoryLabel: '카페', ...at },
], truncated: false };

test('분류를 고르지 않으면 공원도 보이고 동물약국만 빠진다', () => {
  assert.ok(DEFAULT_FACILITY_CATEGORIES.includes('PARK'));
  const all = FACILITY_GROUPS.flatMap((group) => group.categories);
  assert.deepEqual(all.filter((category) => !DEFAULT_FACILITY_CATEGORIES.includes(category)), ['PHARMACY']);
});

test('전체에는 공원 칩에 나오는 곳이 모두 들어 있다', () => {
  const all = mergeParks(cityParks, places, false).facilities.map((f) => f.id);
  const parks = mergeParks(cityParks, places, true).facilities.map((f) => f.id);
  assert.deepEqual(parks, [-1, 1]);
  assert.deepEqual(all, [-1, 1, 3]);
  assert.ok(parks.every((id) => all.includes(id)));
});

test('둘 중 하나라도 잘렸으면 더 확대하라고 알린다', () => {
  assert.equal(mergeParks({ ...cityParks, truncated: true }, places, false).truncated, true);
  assert.equal(mergeParks(cityParks, { ...places, truncated: true }, false).truncated, true);
});

test('길찾기는 도착지 좌표와 이름을 넘기고, 웹은 주소로 찾는다', () => {
  const park = { name: '정동 공원', latitude: 37.5668, longitude: 126.9716, address: '서울 중구 정동길 21-18' };
  const url = new URL(naverWalkAppUrl(park).replace('nmap://', 'https://nmap/'));
  assert.equal(url.pathname, '/route/walk');
  assert.deepEqual(Object.fromEntries(url.searchParams), { dlat: '37.5668', dlng: '126.9716', dname: '정동 공원', appname: 'com.dangsanchaek.app' });
  assert.equal(decodeURIComponent(naverPlaceWebUrl(park)), 'https://map.naver.com/p/search/서울 중구 정동길 21-18');
  assert.equal(decodeURIComponent(naverPlaceWebUrl({ ...park, address: null })), 'https://map.naver.com/p/search/정동 공원');
});
