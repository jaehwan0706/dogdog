import type { FacilityMapResult, FacilitySummary } from '../types/facility';

export type ParkSummary = { id: number; name: string; parkType: string; latitude: number; longitude: number; address: string | null };

// 친화시설과 번호가 겹치지 않게 앱에서는 공원 번호를 음수로 쓴다
export const toParkFacility = ({ id, parkType, ...park }: ParkSummary): FacilitySummary => ({ ...park, id: -id, category: 'PARK', categoryLabel: parkType });

const nameKey = (name: string) => name.replace(/\s/g, '');

// 도시공원과 친화시설을 한 목록으로 합친다. 같은 이름의 공원은 동반 정보가 있는 친화시설만 남긴다.
// 지도는 뒤에 있는 것을 위에 그리므로, 수가 많은 공원을 앞에 두어 다른 시설을 가리지 않게 한다
export function mergeParks(cityParks: { parks: ParkSummary[]; truncated: boolean }, places: FacilityMapResult, parksOnly: boolean): FacilityMapResult {
  const petParks = places.facilities.filter((facility) => facility.categoryLabel === '공원');
  const names = new Set(petParks.map((facility) => nameKey(facility.name)));
  return {
    facilities: [
      ...cityParks.parks.filter((park) => !names.has(nameKey(park.name))).map(toParkFacility),
      ...(parksOnly ? petParks : places.facilities),
    ],
    truncated: cityParks.truncated || places.truncated,
  };
}
