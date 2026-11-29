import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { communityService } from '../../api/community/communityService';
import { PostCard, categoryLabel } from '../../components/community/PostCard';
import { Screen } from '../../components/Screen';
import { LoadState } from '../../components/shop/ShopParts';
import { useAsyncData } from '../../hooks/useAsyncData';
import type { CommunityScreenProps } from '../../navigation/CommunityNavigator';
import { colors, radius, spacing, typography } from '../../theme';
import type { PostCategory } from '../../types/community';

const filters: (PostCategory | undefined)[] = [undefined, 'FREE', 'WALK_MATE', 'CARE_SHARE'];

export function CommunityScreen({ navigation }: CommunityScreenProps<'CommunityHome'>) {
  const [category, setCategory] = useState<PostCategory | undefined>();
  const [keywordInput, setKeywordInput] = useState('');
  const [keyword, setKeyword] = useState('');
  const posts = useAsyncData(() => communityService.getPosts({ category, keyword }), [category, keyword]);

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
        <Pressable accessibilityLabel="글쓰기" accessibilityRole="button" onPress={() => navigation.navigate('PostWrite')} style={({ pressed }) => [styles.write, pressed && styles.pressed]}>
          <Ionicons name="create-outline" size={17} color={colors.white} />
          <Text style={styles.writeText}>글쓰기</Text>
        </Pressable>
      )}
    >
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
          <Pressable key={value ?? 'ALL'} accessibilityRole="button" accessibilityState={{ selected: category === value }} onPress={() => setCategory(value)} style={[styles.filter, category === value && styles.filterActive]}>
            <Text style={[styles.filterText, category === value && styles.filterTextActive]}>{value ? categoryLabel[value] : '전체'}</Text>
          </Pressable>
        ))}
      </View>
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
              <Text style={styles.emptyText}>{keyword ? '다른 검색어로 찾아보세요.' : '동네 보호자에게 첫 이야기를 들려주세요.'}</Text>
            </View>
          )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  search: { alignItems: 'center', backgroundColor: colors.white, borderColor: colors.line, borderRadius: radius.md, borderWidth: 1, flexDirection: 'row', gap: spacing.sm, paddingHorizontal: spacing.md },
  searchInput: { ...typography.body, color: colors.ink, flex: 1, minHeight: 44, paddingVertical: spacing.sm },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  filter: { alignItems: 'center', borderColor: colors.line, borderRadius: radius.pill, borderWidth: 1, justifyContent: 'center', minHeight: 40, paddingHorizontal: spacing.md, paddingVertical: spacing.xs },
  filterActive: { backgroundColor: colors.orangeSoft, borderColor: colors.orange },
  filterText: { ...typography.label, color: colors.inkSoft, fontSize: 13, lineHeight: 18 },
  filterTextActive: { color: colors.orange },
  feed: { gap: spacing.sm },
  write: { alignItems: 'center', backgroundColor: colors.orange, borderRadius: radius.pill, flexDirection: 'row', gap: spacing.xs, justifyContent: 'center', minHeight: 44, paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  writeText: { ...typography.label, color: colors.white, fontSize: 13, lineHeight: 18 },
  pressed: { opacity: 0.75 },
  empty: { alignItems: 'center', gap: spacing.sm, marginTop: spacing.md, paddingHorizontal: spacing.md, paddingVertical: spacing.section },
  emptyIcon: { alignItems: 'center', backgroundColor: colors.ivorySoft, borderRadius: radius.pill, height: 50, justifyContent: 'center', width: 50 },
  emptyTitle: { ...typography.heading, color: colors.ink, textAlign: 'center' },
  emptyText: { ...typography.body, color: colors.inkSoft, textAlign: 'center' },
});
