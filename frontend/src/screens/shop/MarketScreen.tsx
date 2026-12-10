import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { isMockShop, shopService } from '../../api/shop/shopService';
import { Screen } from '../../components/Screen';
import { MarketProductGrid } from '../../components/shop/MarketProductGrid';
import { LoadState } from '../../components/shop/ShopParts';
import { useAsyncData } from '../../hooks/useAsyncData';
import { colors, radius, spacing, typography } from '../../theme';
import type { ProductCategory } from '../../types/shop';
import { productCategories } from '../../utils/shop';

const marketCategories = productCategories.filter(({ value }) => value !== 'ETC');

// 쿠팡 제휴 마켓: 상품 사진을 누르면 쿠팡 파트너스 링크로 이동한다. 상품은 관리자 메뉴에서 등록한다.
export function MarketScreen() {
  const [category, setCategory] = useState<ProductCategory | undefined>();
  const [searchInput, setSearchInput] = useState('');
  const [keyword, setKeyword] = useState<string | undefined>();
  const [page, setPage] = useState(0);
  // 서버 연결 시에는 관리자가 승인된 제휴 링크를 등록한 상품만 공개한다.
  // 로컬 mock에서는 링크 등록 전에도 추천관 UI를 확인할 수 있다.
  const products = useAsyncData(() => shopService.getProducts({ category, keyword, linkedOnly: !isMockShop, page, size: 12 }), [category, keyword, page]);
  const items = products.data?.content ?? [];
  const productCount = products.data ? `상품 ${products.data.totalElements}개` : undefined;

  const submitSearch = () => {
    setPage(0);
    setKeyword(searchInput.trim() || undefined);
  };
  const clearSearch = () => {
    setPage(0);
    setSearchInput('');
    setKeyword(undefined);
  };

  const selectCategory = (nextCategory?: ProductCategory) => {
    setPage(0);
    setCategory(nextCategory);
  };

  // 탭에 돌아올 때 새로 등록된 상품 반영 (첫 진입은 useAsyncData 가 처리)
  const focusedOnce = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (focusedOnce.current) products.reload();
      focusedOnce.current = true;
    }, [products.reload]),
  );

  return (
    <Screen
      title="추천 용품"
      compact
      fillContent
      headerRight={(
        <Pressable accessibilityLabel="상품 새로고침" accessibilityRole="button" accessibilityState={{ disabled: products.loading }} disabled={products.loading} onPress={products.reload} style={({ pressed }) => [styles.refresh, pressed && styles.pressed]}>
          {products.loading ? <ActivityIndicator color={colors.inkSoft} size="small" /> : <Ionicons name="refresh-outline" size={22} color={colors.inkSoft} />}
        </Pressable>
      )}
    >
      <View style={styles.filters}>
        <View style={styles.searchBox}>
          <Ionicons name="search-outline" size={21} color={colors.inkFaint} />
          <TextInput
            accessibilityLabel="추천 상품 검색"
            autoCapitalize="none"
            enterKeyHint="search"
            onChangeText={setSearchInput}
            onSubmitEditing={submitSearch}
            placeholder="사료, 간식, 하네스를 검색해보세요"
            placeholderTextColor={colors.inkFaint}
            returnKeyType="search"
            style={styles.searchInput}
            value={searchInput}
          />
          {searchInput ? (
            <Pressable accessibilityLabel="검색어 지우기" accessibilityRole="button" hitSlop={8} onPress={clearSearch}>
              <Ionicons name="close-circle-outline" size={20} color={colors.inkFaint} />
            </Pressable>
          ) : null}
        </View>
        <View style={styles.categoryGrid}>
          <CategoryChip label="전체" active={!category} onPress={() => selectCategory(undefined)} />
          {marketCategories.map(({ value, label }) => (
            <CategoryChip key={value} label={label} active={category === value} onPress={() => selectCategory(value)} />
          ))}
        </View>
      </View>

      <View style={[styles.catalog, (!items.length || products.loading || products.error) && styles.grow]}>
        <View style={styles.partnerNotice}>
          <Ionicons name="information-circle-outline" size={16} color={colors.inkSoft} />
          <Text style={styles.noticeText}>이 포스팅은 쿠팡 파트너스 활동의 일환으로, 이에 따른 일정액의 수수료를 제공받습니다.</Text>
        </View>

        <View style={styles.sectionHeader}>
          <View style={styles.sectionCopy}>
            <Text accessibilityRole="header" style={styles.sectionTitle}>{keyword ? `'${keyword}' 검색 결과` : (productCount ?? '상품')}</Text>
            {keyword && productCount ? <Text style={styles.sectionSubtitle}>{productCount}</Text> : null}
          </View>
          {(category || keyword) ? <Pressable accessibilityRole="button" hitSlop={4} onPress={() => { selectCategory(undefined); clearSearch(); }} style={styles.reset}><Text style={styles.resetText}>전체보기</Text></Pressable> : null}
        </View>

        {items.length > 0 && !products.error && !products.loading
          ? <MarketProductGrid products={items} />
          : <LoadState fill loading={products.loading} error={products.error} empty emptyText={keyword ? '검색 결과가 없어요' : '준비 중인 상품이에요'} description={keyword ? '다른 검색어 또는 카테고리를 선택해 주세요.' : '새로운 추천 용품을 준비하고 있어요.'} icon="bag-handle-outline" onRetry={products.reload} />}
      </View>

      {products.data && !products.loading && !products.error && products.data.totalPages > 1 ? (
        <View style={styles.pagination}>
          <Pressable
            accessibilityLabel="이전 상품 페이지"
            accessibilityRole="button"
            disabled={page === 0 || products.loading}
            onPress={() => setPage((current) => Math.max(0, current - 1))}
            style={({ pressed }) => [styles.pageButton, (page === 0 || products.loading) && styles.pageButtonDisabled, pressed && styles.pressed]}
          >
            <Ionicons name="chevron-back-outline" size={19} color={page === 0 ? colors.inkFaint : colors.inkSoft} />
            <Text style={[styles.pageButtonText, page === 0 && styles.pageButtonTextDisabled]}>이전</Text>
          </Pressable>
          <Text style={styles.pageStatus}>{page + 1} / {products.data.totalPages}</Text>
          <Pressable
            accessibilityLabel="다음 상품 페이지"
            accessibilityRole="button"
            disabled={!products.data.hasNext || products.loading}
            onPress={() => setPage((current) => current + 1)}
            style={({ pressed }) => [styles.pageButton, (!products.data?.hasNext || products.loading) && styles.pageButtonDisabled, pressed && styles.pressed]}
          >
            <Text style={[styles.pageButtonText, !products.data.hasNext && styles.pageButtonTextDisabled]}>다음</Text>
            <Ionicons name="chevron-forward-outline" size={19} color={products.data.hasNext ? colors.inkSoft : colors.inkFaint} />
          </Pressable>
        </View>
      ) : null}

      <View style={styles.marketFooter}>
        <Ionicons name="shield-checkmark-outline" size={19} color={colors.inkSoft} />
        <View style={styles.footerCopy}>
          <Text style={styles.marketFooterText}>결제·배송·환불은 쿠팡에서 진행됩니다.</Text>
          <Text style={styles.marketFooterText}>댕산책은 상품을 직접 판매하지 않으며, 실제 상품 정보와 구매 조건은 쿠팡에서 확인할 수 있어요.</Text>
        </View>
      </View>
    </Screen>
  );
}

function CategoryChip({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <View style={styles.categoryCell}>
      <Pressable accessibilityLabel={label} accessibilityRole="button" accessibilityState={{ selected: active }} onPress={onPress} style={({ pressed }) => [styles.category, active && styles.categoryActive, pressed && styles.pressed]}>
        <Text style={[styles.categoryText, active && styles.categoryTextActive]}>{label}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  refresh: { alignItems: 'center', borderColor: colors.line, borderRadius: radius.pill, borderWidth: 1, height: 44, justifyContent: 'center', width: 44 },
  filters: { gap: spacing.sm },
  searchBox: { alignItems: 'center', backgroundColor: colors.white, borderColor: colors.line, borderRadius: radius.md, borderWidth: 1, flexDirection: 'row', gap: spacing.sm, minHeight: 44, paddingHorizontal: spacing.md },
  searchInput: { ...typography.body, color: colors.ink, flex: 1, paddingVertical: spacing.sm },
  categoryGrid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -3, rowGap: spacing.xs },
  categoryCell: { paddingHorizontal: 3, width: '20%' },
  category: { alignItems: 'center', backgroundColor: colors.white, borderColor: colors.line, borderRadius: radius.pill, borderWidth: 1, flex: 1, justifyContent: 'center', minHeight: 40, paddingHorizontal: 2, paddingVertical: spacing.xs },
  categoryActive: { backgroundColor: colors.orange, borderColor: colors.orange },
  categoryText: { ...typography.label, color: colors.inkSoft, fontSize: 12, textAlign: 'center' },
  categoryTextActive: { color: colors.white, fontWeight: '700' },
  grow: { flex: 1 },
  catalog: { gap: spacing.sm },
  partnerNotice: { alignItems: 'flex-start', backgroundColor: colors.ivorySoft, borderRadius: radius.sm, flexDirection: 'row', gap: spacing.sm, paddingHorizontal: spacing.sm, paddingVertical: 6 },
  noticeText: { ...typography.label, color: colors.ink, flex: 1 },
  pressed: { opacity: 0.72 },
  sectionHeader: { alignItems: 'center', flexDirection: 'row', gap: spacing.md, justifyContent: 'space-between' },
  sectionCopy: { alignItems: 'baseline', flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  sectionTitle: { ...typography.heading, color: colors.ink, flexShrink: 1 },
  sectionSubtitle: { ...typography.label, color: colors.inkSoft, fontWeight: '400' },
  reset: { justifyContent: 'center', minHeight: 36 },
  resetText: { ...typography.label, color: colors.orange },
  pagination: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between', marginTop: spacing.sm }, pageButton: { alignItems: 'center', backgroundColor: colors.white, borderColor: colors.line, borderRadius: radius.pill, borderWidth: 1, flexDirection: 'row', minHeight: 42, paddingHorizontal: spacing.md }, pageButtonDisabled: { backgroundColor: colors.ivorySoft }, pageButtonText: { color: colors.inkSoft, fontSize: 13, fontWeight: '700' }, pageButtonTextDisabled: { color: colors.inkFaint }, pageStatus: { color: colors.inkSoft, fontSize: 13, fontWeight: '700' },
  marketFooter: { alignItems: 'flex-start', backgroundColor: colors.white, borderColor: colors.line, borderRadius: radius.md, borderWidth: 1, flexDirection: 'row', gap: spacing.sm, padding: spacing.md },
  footerCopy: { flex: 1, gap: spacing.xs },
  marketFooterText: { color: colors.inkSoft, fontSize: 12, lineHeight: 17 },
});
