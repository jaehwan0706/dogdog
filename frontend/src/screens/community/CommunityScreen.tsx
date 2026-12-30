import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { communityService } from '../../api/community/communityService';
import { ApiError } from '../../api/client';
import { AppButton } from '../../components/AppButton';
import { NoticeBanner } from '../../components/community/NoticeBanner';
import { PostCard, categoryLabel, topicLabel, topics } from '../../components/community/PostCard';
import { Screen } from '../../components/Screen';
import { FilterChips } from '../../components/FilterChips';
import { LoadState } from '../../components/LoadState';
import { useAsyncData } from '../../hooks/useAsyncData';
import { useMyRegion } from '../../hooks/useMyRegion';
import { useReloadOnFocus } from '../../hooks/useReloadOnFocus';
import { useAuthSession } from '../../store/authStore';
import type { CommunityScreenProps } from '../../navigation/CommunityNavigator';
import { colors, radius, spacing, typography } from '../../theme';
import { REGION_RADIUS_PRESETS_KM, type PostCategory, type PostTopic } from '../../types/community';
import { confirmAction } from '../../utils/dialog';

const filters: (PostCategory | undefined)[] = [undefined, 'FREE', 'WALK_MATE', 'CARE_SHARE'];

export function CommunityScreen({ navigation }: CommunityScreenProps<'CommunityHome'>) {
  const myRegion = useMyRegion();
  const region = myRegion.region;
  const isAdmin = useAuthSession()?.user.role === 'ADMIN';
  // 내 동네 글과 전국 글을 나눠 본다. 회원의 전국은 전국 공개로 쓴 자유게시판 글, 관리자는 모든 지역의 모든 글 (기본)
  const [countryWide, setCountryWide] = useState(isAdmin);
  const freeOnly = countryWide && !isAdmin;
  const [category, setCategory] = useState<PostCategory | undefined>();
  // 자유게시판을 골랐을 때만 말머리로 한 번 더 고를 수 있다
  const [topic, setTopic] = useState<PostTopic | undefined>();
  const selectCategory = (value: PostCategory | undefined) => {
    setCategory(value);
    setTopic(undefined);
  };
  const selectScope = (value: boolean) => {
    if (value === countryWide) return;
    setCountryWide(value);
    selectCategory(undefined);
  };
  const [keywordInput, setKeywordInput] = useState('');
  const [keyword, setKeyword] = useState('');
  // 동네를 설정해야 목록을 불러온다 (서버는 내 동네 범위(반경) 안의 글을 준다. 당근마켓처럼 가까운 다른 동네 글도 섞여 보인다)
  const posts = useAsyncData(
    async () => {
      if (countryWide) return communityService.getPosts({ scope: isAdmin ? 'ALL' : 'COUNTRY', category: isAdmin ? category : 'FREE', topic, keyword });
      if (!region) return null;
      try {
        return await communityService.getPosts({ scope: 'NEARBY', category, topic, keyword });
      } catch (e) {
        // 다른 화면/기기에서 동네가 지워졌으면 오류 대신 재설정 화면으로 복귀한다.
        if (e instanceof ApiError && e.code === 'REGION_REQUIRED') void myRegion.reload();
        throw e;
      }
    },
    [countryWide, isAdmin, countryWide ? null : region?.code, countryWide ? null : myRegion.radiusKm, category, topic, keyword],
  );

  // 현재 위치로 다시 설정하거나 직접 고르는 화면
  const changeRegion = () => navigation.navigate('RegionPicker');

  // 위치를 쓸 수 없거나 동네를 못 찾으면 직접 선택 화면으로
  const setFromLocation = async () => {
    const result = await myRegion.setFromCurrentLocation();
    if (result === 'manual') navigation.navigate('RegionPicker');
    return result === 'done';
  };

  const write = () => {
    if (myRegion.loading || myRegion.setting) return;
    if (region) {
      navigation.navigate('PostWrite');
      return;
    }
    confirmAction({
      title: '동네를 먼저 설정해 주세요',
      message: '글에는 내 동네(시·구) 이름이 함께 표시돼요. 현재 위치로 동네를 설정할까요?',
      confirmText: '현재 위치로 설정',
      onConfirm: async () => {
        if (await setFromLocation()) navigation.navigate('PostWrite');
      },
    });
  };

  // 상세·글쓰기에서 돌아오면 좋아요·댓글 수가 바뀌었을 수 있어 다시 불러옴 (첫 진입은 useAsyncData 가 처리)
  useReloadOnFocus(posts.reload);

  // 글이 없을 때 한 단계씩 넓혀 볼 수 있는 다음 거리. 이미 가장 넓으면 없음
  const widerRadius = countryWide || !region ? undefined : REGION_RADIUS_PRESETS_KM.find((km) => km > (myRegion.radiusKm ?? 5));

  const items = posts.data?.content ?? [];
  // 내 동네에 자유게시판 글이 없으면 전국 글로 바로 갈 수 있게 한다 (모집 글은 전국에 없다)
  const canSeeCountry = !countryWide && (category === undefined || category === 'FREE');
  const countryLabel = isAdmin ? '전체 지역' : '전국';

  return (
    <Screen
      title="동네 댕친구"
      compact
      fillContent
      headerRight={(
        <Pressable accessibilityLabel="글쓰기" accessibilityRole="button" disabled={myRegion.loading || myRegion.setting} onPress={write} style={({ pressed }) => [styles.write, (pressed || myRegion.loading || myRegion.setting) && styles.pressed]}>
          <Ionicons name="create-outline" size={17} color={colors.white} />
          <Text style={styles.writeText}>글쓰기</Text>
        </Pressable>
      )}
    >
      <NoticeBanner isAdmin={isAdmin} onPress={() => navigation.navigate('NoticeList')} />
      <View style={styles.scopeRow}>
        <View accessibilityRole="tablist" style={styles.scope}>
          {[false, true].map((value) => {
            const selected = countryWide === value;
            const label = value ? countryLabel : region ? `${region.city} ${myRegion.radiusKm ?? 5}km` : '내 동네';
            return (
              <Pressable key={String(value)} accessibilityLabel={value ? `${countryLabel} 글 보기` : `내 동네 글 보기 (${label})`} accessibilityRole="tab" accessibilityState={{ selected }} onPress={() => selectScope(value)} style={[styles.scopeItem, selected && styles.scopeActive]}>
                <Text numberOfLines={1} style={[styles.scopeText, selected && styles.scopeTextActive]}>{label}</Text>
              </Pressable>
            );
          })}
        </View>
        {region ? (
          <Pressable accessibilityLabel={`동네 설정. 지금은 ${region.city} 반경 ${myRegion.radiusKm ?? 5}km${myRegion.verified ? '' : ' (직접 선택)'}`} accessibilityRole="button" disabled={myRegion.setting} onPress={changeRegion} style={({ pressed }) => [styles.regionAction, pressed && styles.pressed]}>
            {/* 지도 앱의 '내 위치' 버튼과 같은 모양 (가운데가 채워진 조준선) */}
            <MaterialCommunityIcons name="crosshairs-gps" size={20} color={colors.orange} />
          </Pressable>
        ) : null}
      </View>
      {!countryWide && (myRegion.loading || myRegion.loadError) ? (
        <LoadState loading={myRegion.loading} error={myRegion.loadError} onRetry={myRegion.reload} />
      ) : !region && !countryWide ? (
        <View style={styles.regionSetup}>
          <View style={styles.emptyIcon}>
            <Ionicons name="location-outline" size={24} color={colors.orange} />
          </View>
          <Text style={styles.emptyTitle}>우리 동네를 설정해 주세요</Text>
          <Text style={styles.emptyText}>현재 위치로 동네를 인증하면 같은 동네 보호자들의 글을 보고 쓸 수 있어요.{'\n'}위치 좌표는 저장하지 않고 동네 이름만 저장해요.</Text>
          {myRegion.settingError ? <Text style={styles.error}>{myRegion.settingError}</Text> : null}
          <AppButton icon="navigate-outline" disabled={myRegion.setting} label={myRegion.setting ? '동네 확인 중…' : '현재 위치로 동네 설정'} onPress={() => { void setFromLocation(); }} />
          <AppButton variant="ghost" icon="list-outline" disabled={myRegion.setting} label="동네 직접 선택" onPress={changeRegion} />
          <AppButton variant="ghost" label={`동네 설정 없이 ${countryLabel} 글 보기`} onPress={() => selectScope(true)} />
        </View>
      ) : (
      <>
      {myRegion.settingError ? <Text style={styles.error}>{myRegion.settingError}</Text> : null}
      <View style={styles.search}>
        <Ionicons name="search-outline" size={19} color={colors.inkSoft} />
        <TextInput
          accessibilityLabel="게시글 검색"
          onChangeText={setKeywordInput}
          onSubmitEditing={() => setKeyword(keywordInput.trim())}
          placeholder="게시글을 검색해보세요"
          placeholderTextColor={colors.inkFaint}
          returnKeyType="search"
          style={styles.searchInput}
          value={keywordInput}
        />
      </View>
      {/* 산책메이트·케어 품앗이는 직접 만나는 글이라 내 동네에서만 보인다 */}
      {freeOnly ? null : <FilterChips<PostCategory> options={filters.map(value => ({ value, label: value ? categoryLabel[value] : '전체' }))} value={category} onChange={selectCategory} />}
      {freeOnly || category === 'FREE' ? (
        <View style={styles.filters}>
          {[undefined, ...topics].map((value) => (
            <Pressable key={value ?? 'ALL'} accessibilityLabel={`말머리 ${value ? topicLabel[value] : '전체'}`} accessibilityRole="button" accessibilityState={{ selected: topic === value }} onPress={() => setTopic(value)} style={[styles.topic, topic === value && styles.topicActive]}>
              <Text style={[styles.topicText, topic === value && styles.topicTextActive]}>{value ? topicLabel[value] : '전체'}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
      {items.length > 0 && !posts.error && !posts.loading
        ? (
          <View style={styles.feed}>
            {/* 반경 안에는 다른 동네 글도 섞여 보이므로 항상 동네(시)를 함께 보여준다 */}
            {items.map((post) => <PostCard key={post.id} post={post} showRegion onPress={() => navigation.navigate('PostDetail', { postId: post.id })} />)}
          </View>
        )
        : posts.loading || posts.error
          ? <LoadState fill loading={posts.loading} error={posts.error} onRetry={posts.reload} />
          : <>
            <LoadState fill empty emptyText={keyword ? '검색 결과가 없어요' : '아직 게시글이 없어요'} description={keyword ? '다른 검색어로 찾아보세요.' : countryWide || !region ? (isAdmin ? '아직 어느 지역에도 글이 없어요.' : '전국 보호자에게 첫 이야기를 들려주세요.') : `${region.city} 보호자에게 첫 이야기를 들려주세요.`} icon={keyword ? 'search-outline' : 'chatbubbles-outline'} />
            {canSeeCountry ? <AppButton label={`${countryLabel} 글 보기`} onPress={() => selectScope(true)} /> : null}
            {widerRadius ? <AppButton variant={canSeeCountry ? 'ghost' : 'primary'} disabled={myRegion.radiusSaving} label={myRegion.radiusSaving ? '넓히는 중…' : `반경 ${widerRadius}km로 넓혀 보기`} onPress={() => { void myRegion.setRadius(widerRadius); }} /> : null}
            {keyword ? null : <AppButton variant={canSeeCountry || widerRadius ? 'ghost' : 'primary'} label="첫 글 쓰기" onPress={write} />}
          </>}
      </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  regionSetup: { alignItems: 'center', backgroundColor: colors.white, borderColor: colors.line, borderRadius: radius.lg, borderWidth: 1, gap: spacing.sm, padding: spacing.lg },
  emptyIcon: { alignItems: 'center', backgroundColor: colors.ivorySoft, borderRadius: radius.pill, height: 50, justifyContent: 'center', width: 50 },
  emptyTitle: { ...typography.heading, color: colors.ink, textAlign: 'center' },
  emptyText: { ...typography.body, color: colors.inkSoft, textAlign: 'center' },
  scopeRow: { alignItems: 'center', flexDirection: 'row', gap: spacing.sm },
  scope: { backgroundColor: colors.orangeTint, borderRadius: radius.pill, flex: 1, flexDirection: 'row', padding: 3 },
  scopeItem: { alignItems: 'center', borderRadius: radius.pill, flex: 1, justifyContent: 'center', minHeight: 40, paddingHorizontal: spacing.sm },
  scopeActive: { backgroundColor: colors.orange },
  scopeText: { ...typography.label, color: colors.orangeDeep },
  scopeTextActive: { color: colors.white, fontWeight: '700' },
  regionAction: { alignItems: 'center', backgroundColor: colors.white, borderColor: colors.line, borderRadius: radius.pill, borderWidth: 1, height: 44, justifyContent: 'center', width: 44 },
  error: { ...typography.caption, color: colors.danger, textAlign: 'center' },
  search: { alignItems: 'center', backgroundColor: colors.white, borderColor: colors.line, borderRadius: radius.md, borderWidth: 1, flexDirection: 'row', gap: spacing.sm, paddingHorizontal: spacing.md },
  searchInput: { ...typography.body, color: colors.ink, flex: 1, minHeight: 44, paddingVertical: spacing.sm },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  topic: { alignItems: 'center', backgroundColor: colors.white, borderRadius: radius.pill, justifyContent: 'center', minHeight: 34, paddingHorizontal: spacing.md },
  topicActive: { backgroundColor: colors.orange },
  topicText: { ...typography.label, color: colors.inkSoft, fontSize: 13, lineHeight: 18 },
  topicTextActive: { color: colors.white },
  feed: { gap: spacing.sm },
  write: { alignItems: 'center', backgroundColor: colors.orange, borderRadius: radius.pill, flexDirection: 'row', gap: spacing.xs, justifyContent: 'center', minHeight: 44, paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  writeText: { ...typography.label, color: colors.white, fontSize: 13, lineHeight: 18 },
  pressed: { opacity: 0.75 },
});
