import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { communityService } from '../../api/community/communityService';
import { AppButton } from '../../components/AppButton';
import { PostCard, categoryLabel, topicLabel, topics } from '../../components/community/PostCard';
import { Screen } from '../../components/Screen';
import { LoadState } from '../../components/shop/ShopParts';
import { useAsyncData } from '../../hooks/useAsyncData';
import { useMyRegion } from '../../hooks/useMyRegion';
import type { CommunityScreenProps } from '../../navigation/CommunityNavigator';
import { colors, radius, spacing, typography } from '../../theme';
import type { PostCategory, PostTopic } from '../../types/community';
import { confirmAction } from '../../utils/dialog';

const filters: (PostCategory | undefined)[] = [undefined, 'FREE', 'WALK_MATE', 'CARE_SHARE'];

export function CommunityScreen({ navigation }: CommunityScreenProps<'CommunityHome'>) {
  const myRegion = useMyRegion();
  const region = myRegion.region;
  const [category, setCategory] = useState<PostCategory | undefined>();
  // 자유게시판을 골랐을 때만 말머리로 한 번 더 고를 수 있다
  const [topic, setTopic] = useState<PostTopic | undefined>();
  const selectCategory = (value: PostCategory | undefined) => {
    setCategory(value);
    setTopic(undefined);
  };
  const [keywordInput, setKeywordInput] = useState('');
  const [keyword, setKeyword] = useState('');
  // 동네를 설정해야 목록을 불러온다 (서버는 내 동네가 속한 시의 글만 준다. 천안시 동남구·서북구는 천안시로 함께)
  const posts = useAsyncData(
    () => (region ? communityService.getPosts({ scope: 'CITY', category, topic, keyword }) : Promise.resolve(null)),
    [region?.city, category, topic, keyword],
  );

  const changeRegion = () => confirmAction({
    title: '동네를 다시 설정할까요?',
    message: `지금 내 동네는 ${region?.city ?? ''}예요. 현재 위치로 동네를 다시 설정할까요? 이미 쓴 글의 동네는 바뀌지 않아요.`,
    confirmText: '현재 위치로 설정',
    onConfirm: () => { myRegion.setFromCurrentLocation(); },
  });

  const write = () => {
    if (region) {
      navigation.navigate('PostWrite');
      return;
    }
    confirmAction({
      title: '동네를 먼저 설정해 주세요',
      message: '글은 내 동네 이웃에게 보여요. 현재 위치로 동네를 설정할까요?',
      confirmText: '현재 위치로 설정',
      onConfirm: async () => {
        if (await myRegion.setFromCurrentLocation()) navigation.navigate('PostWrite');
      },
    });
  };

  // 상세·글쓰기에서 돌아오면 좋아요·댓글 수가 바뀌었을 수 있어 다시 불러옴 (첫 진입은 useAsyncData 가 처리)
  const focusedOnce = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (focusedOnce.current) posts.reload();
      focusedOnce.current = true;
    }, [posts.reload]),
  );

  const items = posts.data?.content ?? [];

  return (
    <Screen
      title="동네 댕친구"
      compact
      headerRight={(
        <Pressable accessibilityLabel="글쓰기" accessibilityRole="button" onPress={write} style={({ pressed }) => [styles.write, pressed && styles.pressed]}>
          <Ionicons name="create-outline" size={17} color={colors.white} />
          <Text style={styles.writeText}>글쓰기</Text>
        </Pressable>
      )}
    >
      {myRegion.loading || myRegion.loadError ? (
        <LoadState loading={myRegion.loading} error={myRegion.loadError} onRetry={myRegion.reload} />
      ) : !region ? (
        <View style={styles.regionSetup}>
          <View style={styles.emptyIcon}>
            <Ionicons name="location-outline" size={24} color={colors.orange} />
          </View>
          <Text style={styles.emptyTitle}>우리 동네를 설정해 주세요</Text>
          <Text style={styles.emptyText}>현재 위치로 동네를 인증하면 같은 동네 보호자들의 글을 보고 쓸 수 있어요.{'\n'}위치 좌표는 저장하지 않고 동네 이름만 저장해요.</Text>
          {myRegion.settingError ? <Text style={styles.error}>{myRegion.settingError}</Text> : null}
          <AppButton icon="navigate-outline" disabled={myRegion.setting} label={myRegion.setting ? '동네 확인 중…' : '현재 위치로 동네 설정'} onPress={myRegion.setFromCurrentLocation} />
        </View>
      ) : (
      <>
      {/* 목록은 시 단위(동은 사용자가 적을 때 작성자가 특정될 수 있어 표시하지 않음). 누르면 현재 위치로 동네를 다시 설정 */}
      <Pressable accessibilityLabel={`내 동네 ${region.city}, 눌러서 현재 위치로 다시 설정`} accessibilityRole="button" disabled={myRegion.setting} onPress={changeRegion} style={({ pressed }) => [styles.regionName, pressed && styles.pressed]}>
        <Ionicons name="location" size={17} color={colors.orange} />
        <Text style={styles.regionText} numberOfLines={1}>{myRegion.setting ? '동네 확인 중…' : region.city}</Text>
        <View style={styles.regionAction}>
          {/* 지도 앱의 '내 위치' 버튼과 같은 모양 (가운데가 채워진 조준선) */}
          <MaterialCommunityIcons name="crosshairs-gps" size={15} color={colors.orange} />
        </View>
      </Pressable>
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
      <View style={styles.filters}>
        {filters.map((value) => (
          <Pressable key={value ?? 'ALL'} accessibilityRole="button" accessibilityState={{ selected: category === value }} onPress={() => selectCategory(value)} style={[styles.filter, category === value && styles.filterActive]}>
            <Text style={[styles.filterText, category === value && styles.filterTextActive]}>{value ? categoryLabel[value] : '전체'}</Text>
          </Pressable>
        ))}
      </View>
      {category === 'FREE' ? (
        <View style={styles.filters}>
          {[undefined, ...topics].map((value) => (
            <Pressable key={value ?? 'ALL'} accessibilityLabel={`말머리 ${value ? topicLabel[value] : '전체'}`} accessibilityRole="button" accessibilityState={{ selected: topic === value }} onPress={() => setTopic(value)} style={[styles.topic, topic === value && styles.topicActive]}>
              <Text style={[styles.topicText, topic === value && styles.topicTextActive]}>{value ? topicLabel[value] : '전체'}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
      {items.length > 0 && !posts.error
        ? (
          <View style={styles.feed}>
            {items.map((post) => <PostCard key={post.id} post={post} onPress={() => navigation.navigate('PostDetail', { postId: post.id })} />)}
          </View>
        )
        : posts.loading || posts.error
          ? <LoadState loading={posts.loading} error={posts.error} onRetry={posts.reload} />
          : (
            <View style={styles.empty}>
              <View style={styles.emptyIcon}>
                <Ionicons name={keyword ? 'search-outline' : 'chatbubbles-outline'} size={24} color={colors.inkSoft} />
              </View>
              <Text style={styles.emptyTitle}>{keyword ? '검색 결과가 없어요' : '아직 게시글이 없어요'}</Text>
              <Text style={styles.emptyText}>{keyword ? '다른 검색어로 찾아보세요.' : `${region.city} 보호자에게 첫 이야기를 들려주세요.`}</Text>
            </View>
          )}
      </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  regionSetup: { alignItems: 'center', backgroundColor: colors.white, borderColor: colors.line, borderRadius: radius.lg, borderWidth: 1, gap: spacing.sm, padding: spacing.lg },
  regionName: { alignItems: 'center', alignSelf: 'flex-start', flexDirection: 'row', gap: 4, maxWidth: '100%', minHeight: 40 },
  regionText: { ...typography.heading, color: colors.ink, flexShrink: 1 },
  regionAction: { alignItems: 'center', backgroundColor: colors.ivorySoft, borderRadius: radius.pill, height: 26, justifyContent: 'center', marginLeft: 2, width: 26 },
  error: { ...typography.caption, color: colors.danger, textAlign: 'center' },
  search: { alignItems: 'center', backgroundColor: colors.white, borderColor: colors.line, borderRadius: radius.md, borderWidth: 1, flexDirection: 'row', gap: spacing.sm, paddingHorizontal: spacing.md },
  searchInput: { ...typography.body, color: colors.ink, flex: 1, minHeight: 44, paddingVertical: spacing.sm },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  filter: { alignItems: 'center', borderColor: colors.line, borderRadius: radius.pill, borderWidth: 1, justifyContent: 'center', minHeight: 40, paddingHorizontal: spacing.md, paddingVertical: spacing.xs },
  filterActive: { backgroundColor: colors.orangeSoft, borderColor: colors.orange },
  filterText: { ...typography.label, color: colors.inkSoft, fontSize: 13, lineHeight: 18 },
  filterTextActive: { color: colors.orange },
  topic: { alignItems: 'center', backgroundColor: colors.white, borderRadius: radius.pill, justifyContent: 'center', minHeight: 34, paddingHorizontal: spacing.md },
  topicActive: { backgroundColor: colors.orange },
  topicText: { ...typography.label, color: colors.inkSoft, fontSize: 13, lineHeight: 18 },
  topicTextActive: { color: colors.white },
  feed: { gap: spacing.sm },
  write: { alignItems: 'center', backgroundColor: colors.orange, borderRadius: radius.pill, flexDirection: 'row', gap: spacing.xs, justifyContent: 'center', minHeight: 44, paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  writeText: { ...typography.label, color: colors.white, fontSize: 13, lineHeight: 18 },
  pressed: { opacity: 0.75 },
  empty: { alignItems: 'center', gap: spacing.sm, marginTop: spacing.md, paddingHorizontal: spacing.md, paddingVertical: spacing.section },
  emptyIcon: { alignItems: 'center', backgroundColor: colors.ivorySoft, borderRadius: radius.pill, height: 50, justifyContent: 'center', width: 50 },
  emptyTitle: { ...typography.heading, color: colors.ink, textAlign: 'center' },
  emptyText: { ...typography.body, color: colors.inkSoft, textAlign: 'center' },
});
