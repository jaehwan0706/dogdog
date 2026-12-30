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
  // 관리자는 지역 상관없이 전체 글을 볼 수 있다 (기본: 전체 지역). 일반 회원은 내 동네가 속한 시만
  const isAdmin = useAuthSession()?.user.role === 'ADMIN';
  const [allRegions, setAllRegions] = useState(true);
  const showAll = isAdmin && allRegions;
  const [category, setCategory] = useState<PostCategory | undefined>();
  // 자유게시판을 골랐을 때만 말머리로 한 번 더 고를 수 있다
  const [topic, setTopic] = useState<PostTopic | undefined>();
  const selectCategory = (value: PostCategory | undefined) => {
    setCategory(value);
    setTopic(undefined);
  };
  const [keywordInput, setKeywordInput] = useState('');
  const [keyword, setKeyword] = useState('');
  // 동네를 설정해야 목록을 불러온다 (서버는 내 동네 범위(반경) 안의 글을 준다. 당근마켓처럼 가까운 다른 동네 글도 섞여 보인다)
  const posts = useAsyncData(
    async () => {
      if (showAll) return communityService.getPosts({ scope: 'ALL', category, topic, keyword });
      if (!region) return null;
      try {
        const nearby = await communityService.getPosts({ scope: 'NEARBY', category, topic, keyword });
        // 가까운 글이 하나도 없으면 전국의 자유게시판 글을 대신 보여준다 (모집 글은 만날 수 있는 거리의 글만 의미가 있어 제외)
        if (nearby.content.length > 0 || (category && category !== 'FREE')) return nearby;
        const country = await communityService.getPosts({ scope: 'COUNTRY', category: 'FREE', topic, keyword }).catch(() => null);
        return country?.content.length ? { ...country, fromCountry: true } : nearby;
      } catch (e) {
        // 다른 화면/기기에서 동네가 지워졌으면 오류 대신 재설정 화면으로 복귀한다.
        if (e instanceof ApiError && e.code === 'REGION_REQUIRED') void myRegion.reload();
        throw e;
      }
    },
    [showAll, region?.code, myRegion.radiusKm, category, topic, keyword],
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
      message: '글은 내 동네 이웃에게 먼저 보여요. 자유게시판 글은 가까운 글이 없는 다른 지역 회원에게도 보일 수 있어요. 현재 위치로 동네를 설정할까요?',
      confirmText: '현재 위치로 설정',
      onConfirm: async () => {
        if (await setFromLocation()) navigation.navigate('PostWrite');
      },
    });
  };

  // 상세·글쓰기에서 돌아오면 좋아요·댓글 수가 바뀌었을 수 있어 다시 불러옴 (첫 진입은 useAsyncData 가 처리)
  useReloadOnFocus(posts.reload);

  // 글이 없을 때 한 단계씩 넓혀 볼 수 있는 다음 거리. 이미 가장 넓으면 없음
  const widerRadius = showAll || !region ? undefined : REGION_RADIUS_PRESETS_KM.find((km) => km > (myRegion.radiusKm ?? 5));

  const items = posts.data?.content ?? [];
  const fromCountry = posts.data !== null && 'fromCountry' in posts.data;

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
      {isAdmin ? (
        <View style={styles.adminScope}>
          <Text style={styles.adminLabel}>관리자</Text>
          {([true, false] as const).map((all) => (
            <Pressable key={String(all)} accessibilityLabel={all ? '전체 지역 글 보기' : '내 동네 글 보기'} accessibilityRole="button" accessibilityState={{ selected: allRegions === all }} onPress={() => setAllRegions(all)} style={[styles.topic, allRegions === all && styles.topicActive]}>
              <Text style={[styles.topicText, allRegions === all && styles.topicTextActive]}>{all ? '전체 지역' : '내 동네'}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
      {myRegion.loading || myRegion.loadError ? (
        <LoadState loading={myRegion.loading} error={myRegion.loadError} onRetry={myRegion.reload} />
      ) : !region && !showAll ? (
        <View style={styles.regionSetup}>
          <View style={styles.emptyIcon}>
            <Ionicons name="location-outline" size={24} color={colors.orange} />
          </View>
          <Text style={styles.emptyTitle}>우리 동네를 설정해 주세요</Text>
          <Text style={styles.emptyText}>현재 위치로 동네를 인증하면 같은 동네 보호자들의 글을 보고 쓸 수 있어요.{'\n'}위치 좌표는 저장하지 않고 동네 이름만 저장해요.</Text>
          {myRegion.settingError ? <Text style={styles.error}>{myRegion.settingError}</Text> : null}
          <AppButton icon="navigate-outline" disabled={myRegion.setting} label={myRegion.setting ? '동네 확인 중…' : '현재 위치로 동네 설정'} onPress={() => { void setFromLocation(); }} />
          <AppButton variant="ghost" icon="list-outline" disabled={myRegion.setting} label="동네 직접 선택" onPress={changeRegion} />
        </View>
      ) : (
      <>
      {/* 목록은 시 단위(동은 사용자가 적을 때 작성자가 특정될 수 있어 표시하지 않음). 누르면 동네 설정 화면 */}
      {region && !showAll ? (
      <Pressable accessibilityLabel={`내 동네 ${region.city} 반경 ${myRegion.radiusKm ?? 5}km${myRegion.verified ? '' : ' (직접 선택)'}, 눌러서 동네 다시 설정`} accessibilityRole="button" disabled={myRegion.setting} onPress={changeRegion} style={({ pressed }) => [styles.regionName, pressed && styles.pressed]}>
        <Ionicons name="location" size={17} color={colors.orange} />
        <Text style={styles.regionText} numberOfLines={1}>{myRegion.setting ? '동네 확인 중…' : region.city}</Text>
        {myRegion.radiusKm ? <Text style={styles.radiusTag}>반경 {myRegion.radiusKm}km</Text> : null}
        {myRegion.verified ? null : <Text style={styles.unverified}>직접 선택</Text>}
        <View style={styles.regionAction}>
          {/* 지도 앱의 '내 위치' 버튼과 같은 모양 (가운데가 채워진 조준선) */}
          <MaterialCommunityIcons name="crosshairs-gps" size={15} color={colors.orange} />
        </View>
      </Pressable>
      ) : null}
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
      <FilterChips<PostCategory> options={filters.map(value => ({ value, label: value ? categoryLabel[value] : '전체' }))} value={category} onChange={selectCategory} />
      {category === 'FREE' ? (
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
            {fromCountry && region ? (
              <View style={styles.countryNotice}>
                <Text style={styles.countryText}>{region.city} 반경 {myRegion.radiusKm ?? 5}km에는 {keyword ? '검색 결과가' : '아직 글이'} 없어서 전국 자유게시판 글을 보여드려요.</Text>
              </View>
            ) : null}
            {/* 반경 안에는 다른 동네 글도 섞여 보이므로 항상 동네(시)를 함께 보여준다 */}
            {items.map((post) => <PostCard key={post.id} post={post} showRegion onPress={() => navigation.navigate('PostDetail', { postId: post.id })} />)}
          </View>
        )
        : posts.loading || posts.error
          ? <LoadState fill loading={posts.loading} error={posts.error} onRetry={posts.reload} />
          : <>
            <LoadState fill empty emptyText={keyword ? '검색 결과가 없어요' : '아직 게시글이 없어요'} description={keyword ? '다른 검색어로 찾아보세요.' : showAll || !region ? '아직 어느 지역에도 글이 없어요.' : `${region.city} 보호자에게 첫 이야기를 들려주세요.`} icon={keyword ? 'search-outline' : 'chatbubbles-outline'} />
            {widerRadius ? <AppButton disabled={myRegion.radiusSaving} label={myRegion.radiusSaving ? '넓히는 중…' : `반경 ${widerRadius}km로 넓혀 보기`} onPress={() => { void myRegion.setRadius(widerRadius); }} /> : null}
            {keyword ? null : <AppButton variant={widerRadius ? 'ghost' : 'primary'} label="첫 글 쓰기" onPress={write} />}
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
  regionName: { alignItems: 'center', alignSelf: 'flex-start', flexDirection: 'row', gap: 4, maxWidth: '100%', minHeight: 40 },
  regionText: { ...typography.heading, color: colors.ink, flexShrink: 1 },
  adminScope: { alignItems: 'center', flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  adminLabel: { ...typography.caption, backgroundColor: colors.ink, borderRadius: radius.sm, color: colors.white, fontWeight: '700', overflow: 'hidden', paddingHorizontal: 6, paddingVertical: 2 },
  unverified: { ...typography.caption, backgroundColor: colors.ivorySoft, borderRadius: radius.sm, color: colors.inkSoft, overflow: 'hidden', paddingHorizontal: 6, paddingVertical: 2 },
  radiusTag: { ...typography.caption, backgroundColor: colors.orangeTint, borderRadius: radius.sm, color: colors.orangeDeep, overflow: 'hidden', paddingHorizontal: 6, paddingVertical: 2 },
  regionAction: { alignItems: 'center', backgroundColor: colors.ivorySoft, borderRadius: radius.pill, height: 26, justifyContent: 'center', marginLeft: 2, width: 26 },
  error: { ...typography.caption, color: colors.danger, textAlign: 'center' },
  search: { alignItems: 'center', backgroundColor: colors.white, borderColor: colors.line, borderRadius: radius.md, borderWidth: 1, flexDirection: 'row', gap: spacing.sm, paddingHorizontal: spacing.md },
  searchInput: { ...typography.body, color: colors.ink, flex: 1, minHeight: 44, paddingVertical: spacing.sm },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  topic: { alignItems: 'center', backgroundColor: colors.white, borderRadius: radius.pill, justifyContent: 'center', minHeight: 34, paddingHorizontal: spacing.md },
  topicActive: { backgroundColor: colors.orange },
  topicText: { ...typography.label, color: colors.inkSoft, fontSize: 13, lineHeight: 18 },
  topicTextActive: { color: colors.white },
  feed: { gap: spacing.sm },
  countryNotice: { backgroundColor: colors.orangeTint, borderRadius: radius.md, padding: spacing.md },
  countryText: { ...typography.label, color: colors.orangeDeep, fontWeight: '400' },
  write: { alignItems: 'center', backgroundColor: colors.orange, borderRadius: radius.pill, flexDirection: 'row', gap: spacing.xs, justifyContent: 'center', minHeight: 44, paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  writeText: { ...typography.label, color: colors.white, fontSize: 13, lineHeight: 18 },
  pressed: { opacity: 0.75 },
});
