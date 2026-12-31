import { useState } from 'react';
import { ActivityIndicator, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { ApiError } from '../../api/client';
import { facilityService } from '../../api/facility/facilityService';
import { moderationService } from '../../api/moderation/moderationService';
import { useAsyncData } from '../../hooks/useAsyncData';
import { useFacilityFavorite } from '../../hooks/useFacilityFavorite';
import { colors, radius, spacing, typography } from '../../theme';
import type { FacilityDetail } from '../../types/facility';
import { facilityReportReasons, reportReasonLabel, type ReportReason } from '../../types/moderation';
import { notify } from '../../utils/dialog';
import { naverPlaceWebUrl, naverWalkAppUrl } from '../../utils/naverMap';
import { AppButton } from '../AppButton';
import { FACILITY_MARKER_STYLE } from './naverMapHtml';
import { Sheet } from './PhotoPinSheets';

type IconName = keyof typeof MaterialCommunityIcons.glyphMap;

// 지도에서 시설 마커(또는 검색 결과)를 눌렀을 때 상세. facilityId 가 null 이면 닫힘
export function FacilityDetailSheet({ facilityId, onClose }: { facilityId: number | null; onClose: () => void }) {
  return (
    <Sheet visible={facilityId !== null} onClose={onClose}>
      {facilityId !== null && <FacilityDetailBody facilityId={facilityId} onClose={onClose} />}
    </Sheet>
  );
}

type Favorite = ReturnType<typeof useFacilityFavorite>;

function FavoriteButton({ favorite }: { favorite: Favorite }) {
  return (
    <Pressable
      accessibilityLabel={favorite.favorite ? '즐겨찾기 해제' : '즐겨찾기에 추가'}
      accessibilityRole="button"
      accessibilityState={{ selected: favorite.favorite === true, disabled: favorite.favorite === null }}
      disabled={favorite.favorite === null || favorite.saving}
      hitSlop={8}
      onPress={favorite.toggle}
      style={({ pressed }) => [styles.favorite, pressed && styles.favoritePressed]}
    >
      <Ionicons name={favorite.favorite ? 'star' : 'star-outline'} size={24} color={favorite.favorite ? colors.orange : colors.inkSoft} />
    </Pressable>
  );
}

// 네이버 지도 앱이 있으면 도보 길찾기를 바로 열고, 웹이거나 앱이 없으면 네이버 지도 웹에서 그 장소를 연다
function DirectionsButton({ place }: { place: FacilityDetail }) {
  const openWeb = () => Linking.openURL(naverPlaceWebUrl(place));
  const open = () => (Platform.OS === 'web' ? openWeb() : Linking.openURL(naverWalkAppUrl(place)).catch(openWeb))
    .catch(() => notify('네이버 지도를 열지 못했어요', '잠시 후 다시 시도해 주세요.'));
  return <AppButton icon="navigate-outline" label={Platform.OS === 'web' ? '네이버 지도에서 보기' : '네이버 지도로 길찾기'} variant="secondary" onPress={open} />;
}

// 도시공원은 이름·종류·위치만 있어 신고·영업 정보 없이 보여준다
function ParkDetailBody({ park, favorite, onClose }: { park: FacilityDetail; favorite: Favorite; onClose: () => void }) {
  return (
    <>
      <View style={styles.header}>
        <View style={[styles.badge, { borderColor: FACILITY_MARKER_STYLE.PARK.color }]}><Text style={styles.badgeEmoji}>{FACILITY_MARKER_STYLE.PARK.emoji}</Text></View>
        <View style={styles.headerCopy}>
          <Text style={styles.name}>{park.name}</Text>
          <Text style={styles.caption}>{park.categoryLabel}</Text>
        </View>
        <FavoriteButton favorite={favorite} />
      </View>
      <View style={styles.notice}>
        <Ionicons name="information-circle" size={20} color={colors.orangeDeep} />
        <Text style={styles.noticeText}>공원마다 반려견 출입 규칙이 달라요. 입구 안내판을 확인하고 목줄을 해 주세요.</Text>
      </View>
      <View style={styles.rows}>
        <Row icon="map-marker-outline" text={park.address} />
        <Row icon="home-city-outline" text={park.description && `편의시설: ${park.description}`} />
        <Text style={styles.source}>출처: 전국도시공원정보표준데이터{park.sourceUpdatedAt ? ` (${park.sourceUpdatedAt} 기준)` : ''}</Text>
      </View>
      <DirectionsButton place={park} />
      <AppButton label="닫기" onPress={onClose} />
    </>
  );
}

function FacilityDetailBody({ facilityId, onClose }: { facilityId: number; onClose: () => void }) {
  const detail = useAsyncData(() => facilityService.getDetail(facilityId), [facilityId]);
  const facility = detail.data;
  const favorite = useFacilityFavorite(facilityId);
  const { height } = useWindowDimensions(); // 작은 화면에서도 이름과 아래 버튼이 다 보이게 가운데만 줄인다
  const [reporting, setReporting] = useState(false);
  const [reported, setReported] = useState(false);

  if (!facility) {
    return (
      <View style={styles.center}>
        {detail.error ? (
          <>
            <Text style={styles.body}>{detail.error}</Text>
            <AppButton label="다시 시도" variant="ghost" onPress={detail.reload} />
          </>
        ) : <ActivityIndicator color={colors.inkSoft} />}
      </View>
    );
  }

  if (reporting) {
    return <FacilityReportForm facility={facility} onBack={() => setReporting(false)} onSent={() => { setReporting(false); setReported(true); }} />;
  }

  if (facility.category === 'PARK') return <ParkDetailBody park={facility} favorite={favorite} onClose={onClose} />;

  const look = FACILITY_MARKER_STYLE[facility.category];
  return (
    <>
      <View style={styles.header}>
        <View style={[styles.badge, { borderColor: look?.color ?? colors.line }]}>
          <Text style={styles.badgeEmoji}>{look?.emoji ?? '🐾'}</Text>
        </View>
        <View style={styles.headerCopy}>
          <Text style={styles.name}>{facility.name}</Text>
          <Text style={styles.caption}>{facility.categoryLabel}{facility.description && facility.description !== facility.categoryLabel ? ` · ${facility.description}` : ''}</Text>
        </View>
        <FavoriteButton favorite={favorite} />
      </View>

      <View style={styles.notice}>
        <Ionicons name="information-circle" size={20} color={colors.orangeDeep} />
        <Text style={styles.noticeText}>
          {facility.sourceUpdatedAt ? `${sourceMonth(facility.sourceUpdatedAt)} 기준 정보예요. ` : ''}방문 전에 영업 여부와 동반 조건을 확인해 주세요.
        </Text>
      </View>

      <ScrollView style={{ maxHeight: Math.min(360, height - 440) }} contentContainerStyle={styles.rows}>
        <Row icon="map-marker-outline" text={facility.roadAddress ?? facility.lotAddress} />
        <Row icon="clock-outline" text={joinText(facility.openingHours, facility.closedDays && `휴무 ${facility.closedDays}`)} />
        <Row icon="phone-outline" text={facility.phone} onPress={facility.phone ? () => Linking.openURL(`tel:${facility.phone}`) : undefined} />
        <Row icon="web" text={facility.homepage} onPress={facility.homepage ? () => Linking.openURL(withScheme(facility.homepage!)) : undefined} />

        <View style={styles.petBox}>
          <Text style={styles.petTitle}>반려동물 동반 안내</Text>
          <Row icon="dog-side" text={facility.petSize && `입장 가능: ${facility.petSize}`} />
          <Row icon="alert-circle-outline" text={facility.petRestrictions && `제한사항: ${facility.petRestrictions}`} />
          <Row icon="cash" text={facility.petExtraFee && `동반 추가 요금: ${facility.petExtraFee}`} />
          <Row icon="home-city-outline" text={placeText(facility)} />
          <Row icon="car-outline" text={facility.parking === null ? null : facility.parking ? '주차 가능' : '주차 불가'} />
        </View>

        <Text style={styles.source}>
          출처: 한국문화정보원 반려동물 동반 가능 문화시설 데이터{facility.sourceUpdatedAt ? ` (${facility.sourceUpdatedAt} 기준)` : ''}
        </Text>
      </ScrollView>

      <DirectionsButton place={facility} />
      {reported ? (
        <Text style={styles.reported}>알려 주셔서 고마워요. 확인한 뒤 반영할게요.</Text>
      ) : (
        <AppButton label="정보가 달라요" icon="flag-outline" variant="ghost" onPress={() => setReporting(true)} />
      )}

      <AppButton label="닫기" onPress={onClose} />
    </>
  );
}

// 폐업이나 바뀐 내용을 알려 주면 관리자가 확인해 지도에서 뺀다
function FacilityReportForm({ facility, onBack, onSent }: { facility: FacilityDetail; onBack: () => void; onSent: () => void }) {
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [detail, setDetail] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    if (!reason) return;
    setSending(true);
    setError(null);
    try {
      await moderationService.report({ targetType: 'FACILITY', targetId: facility.id, reason, detail: detail.trim() || undefined });
      onSent();
    } catch (e) {
      setError(e instanceof ApiError && e.code === 'ALREADY_REPORTED' ? '이미 알려 주신 시설이에요. 확인하고 있어요.' : e instanceof Error ? e.message : '보내지 못했어요.');
      setSending(false);
    }
  };

  return (
    <>
      <View>
        <Text accessibilityRole="header" style={styles.name}>어떤 점이 다른가요?</Text>
        <Text style={styles.caption}>{facility.name}</Text>
      </View>
      <View style={styles.rows}>
        {facilityReportReasons.map((value) => (
          <Pressable key={value} accessibilityRole="radio" accessibilityState={{ checked: reason === value }} onPress={() => setReason(value)} style={[styles.reason, reason === value && styles.reasonActive]}>
            <Text style={styles.body}>{reportReasonLabel[value]}</Text>
          </Pressable>
        ))}
      </View>
      <TextInput accessibilityLabel="바뀐 내용" maxLength={500} multiline onChangeText={setDetail} placeholder="바뀐 내용을 알려 주세요 (선택)" placeholderTextColor={colors.inkFaint} style={styles.detail} textAlignVertical="top" value={detail} />
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <AppButton disabled={!reason || sending} label={sending ? '보내는 중…' : '알려 주기'} onPress={submit} />
      <AppButton disabled={sending} label="뒤로" variant="ghost" onPress={onBack} />
    </>
  );
}

// 2022-11-30 → 2022년 11월
const sourceMonth = (date: string) => `${date.slice(0, 4)}년 ${Number(date.slice(5, 7))}월`;

function Row({ icon, text, onPress }: { icon: IconName; text: string | null | undefined; onPress?: () => void }) {
  if (!text) return null;
  const content = (
    <>
      <MaterialCommunityIcons name={icon} size={18} color={colors.inkSoft} />
      <Text style={[styles.body, styles.rowText, onPress && styles.link]}>{text}</Text>
    </>
  );
  return onPress ? (
    <Pressable accessibilityRole="link" onPress={onPress} style={styles.row}>{content}</Pressable>
  ) : (
    <View style={styles.row}>{content}</View>
  );
}

const joinText = (...parts: (string | null | undefined)[]) => parts.filter(Boolean).join(' · ') || null;

function placeText({ indoor, outdoor }: FacilityDetail) {
  if (indoor && outdoor) return '실내·실외 모두 동반 가능';
  if (indoor) return '실내 동반 가능';
  if (outdoor) return '실외만 동반 가능';
  return null;
}

// 원본 홈페이지 값은 "www.example.com" 처럼 http 가 빠진 경우가 있다
const withScheme = (url: string) => (/^https?:\/\//i.test(url) ? url : `https://${url}`);

const styles = StyleSheet.create({
  center: { alignItems: 'center', gap: spacing.md, paddingVertical: spacing.xl },
  header: { alignItems: 'center', flexDirection: 'row', gap: spacing.md },
  badge: { alignItems: 'center', backgroundColor: colors.white, borderRadius: 99, borderWidth: 3, height: 44, justifyContent: 'center', width: 44 },
  badgeEmoji: { fontSize: 20 },
  headerCopy: { flex: 1 },
  favorite: { alignItems: 'center', height: 44, justifyContent: 'center', width: 44 },
  favoritePressed: { opacity: 0.6 },
  name: { color: colors.ink, ...typography.heading },
  caption: { color: colors.inkSoft, marginTop: 2, ...typography.caption },
  rows: { gap: spacing.sm },
  row: { alignItems: 'flex-start', flexDirection: 'row', gap: spacing.sm },
  rowText: { flex: 1 },
  body: { color: colors.ink, ...typography.body },
  link: { color: colors.inkSoft, textDecorationLine: 'underline' },
  notice: { alignItems: 'center', backgroundColor: colors.orangeTint, borderRadius: radius.md, flexDirection: 'row', gap: spacing.sm, padding: spacing.md },
  noticeText: { color: colors.orangeDeep, flex: 1, ...typography.label },
  reported: { color: colors.inkSoft, paddingVertical: spacing.sm, textAlign: 'center', ...typography.label },
  reason: { backgroundColor: colors.white, borderColor: colors.line, borderRadius: radius.md, borderWidth: 1, padding: spacing.md },
  reasonActive: { backgroundColor: colors.orangeSoft, borderColor: colors.orange },
  detail: { backgroundColor: colors.white, borderColor: colors.line, borderRadius: radius.md, borderWidth: 1, color: colors.ink, minHeight: 88, padding: spacing.md, ...typography.body },
  error: { color: colors.danger, textAlign: 'center', ...typography.caption },
  petBox: { backgroundColor: colors.ivory, borderRadius: radius.md, gap: spacing.sm, marginTop: spacing.xs, padding: spacing.md },
  petTitle: { color: colors.inkSoft, ...typography.label },
  source: { color: colors.inkFaint, marginTop: spacing.xs, ...typography.caption },
});
