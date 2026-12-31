type Place = { name: string; latitude: number; longitude: number; address: string | null };

const APP_ID = 'com.dangsanchaek.app';

// 네이버 지도 앱의 도보 길찾기. 출발지를 생략하면 현재 위치에서 시작한다
// https://guide.ncloud-docs.com/docs/application-maps-url-scheme-vpc
export const naverWalkAppUrl = ({ name, latitude, longitude }: Place) =>
  `nmap://route/walk?dlat=${latitude}&dlng=${longitude}&dname=${encodeURIComponent(name)}&appname=${APP_ID}`;

// 웹이거나 앱이 없을 때. 이름이 같은 공원이 많아 주소로 찾는다
export const naverPlaceWebUrl = ({ name, address }: Place) =>
  `https://map.naver.com/p/search/${encodeURIComponent(address ?? name)}`;
