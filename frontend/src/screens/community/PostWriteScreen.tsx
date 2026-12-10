import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { communityService } from '../../api/community/communityService';
import { AppButton } from '../../components/AppButton';
import { categoryLabel, topicLabel, topics } from '../../components/community/PostCard';
import { Screen } from '../../components/Screen';
import { CARE_SHARE_LIABILITY_TEXT } from '../../constants/legal';
import { LoadState } from '../../components/shop/ShopParts';
import type { CommunityScreenProps } from '../../navigation/CommunityNavigator';
import { colors, radius, spacing, typography } from '../../theme';
import type { PostCategory, PostTopic } from '../../types/community';
import type { PickedPhoto } from '../../types/photoPin';
import { formatDateTimeInput, isValidDate } from '../../utils/format';
import { pickPhoto, pickPhotos } from '../../utils/pickPhoto';

const categories: PostCategory[] = ['FREE', 'WALK_MATE', 'CARE_SHARE'];
const MAX_PHOTOS = 10;

// 첨부 사진: 이미 올린 사진은 key 가 있고, 새로 고른 사진은 등록할 때 올린 뒤 key 를 채운다
type DraftPhoto = { id: string; uri: string; key?: string; local?: PickedPhoto };
let draftPhotoId = 0;

// 글쓰기와 수정(route.params.postId)을 함께 처리한다. 수정할 때 카테고리는 바꿀 수 없다.
export function PostWriteScreen({ navigation, route }: CommunityScreenProps<'PostWrite'>) {
  const postId = route.params?.postId;
  const isEdit = postId !== undefined;
  const [loading, setLoading] = useState(isEdit);
  const [originalMeetAt, setOriginalMeetAt] = useState('');
  const [category, setCategory] = useState<PostCategory>('FREE');
  const [topic, setTopic] = useState<PostTopic>('DAILY');
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [meetAt, setMeetAt] = useState('');
  const [placeName, setPlaceName] = useState('');
  const [maxParticipants, setMaxParticipants] = useState('');
  // 케어 품앗이 새 글은 면책 안내에 동의해야 등록할 수 있다
  const [liabilityAgreed, setLiabilityAgreed] = useState(false);
  const [photos, setPhotos] = useState<DraftPhoto[]>([]);
  const [progress, setProgress] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (postId === undefined) return;
    communityService.getPost(postId)
      .then((post) => {
        const meet = post.recruit ? post.recruit.meetAt.slice(0, 16).replace('T', ' ') : '';
        setCategory(post.category);
        if (post.topic) setTopic(post.topic);
        setTitle(post.title);
        setContent(post.content);
        setMeetAt(meet);
        setOriginalMeetAt(meet);
        setPlaceName(post.recruit?.placeName ?? '');
        setMaxParticipants(post.recruit ? String(post.recruit.maxParticipants) : '');
        setPhotos(post.imageKeys.map((key, index) => ({ id: key, key, uri: post.imageUrls[index] })));
      })
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false));
  }, [postId]);

  // 산책메이트·케어 품앗이는 모집 글이라 약속 시간과 모집 인원이 필요 (서버 규칙과 동일)
  const isRecruit = category !== 'FREE';
  const needsLiability = !isEdit && category === 'CARE_SHARE';
  const canSubmit = title.trim() !== '' && content.trim() !== '' && (!isRecruit || (meetAt !== '' && maxParticipants !== '')) && (!needsLiability || liabilityAgreed);

  const addPhotos = async (source: 'library' | 'camera') => {
    const remaining = MAX_PHOTOS - photos.length;
    if (remaining <= 0) return;
    try {
      const picked = source === 'library' ? await pickPhotos(remaining) : [await pickPhoto('camera')].filter((photo): photo is PickedPhoto => photo !== null);
      setPhotos((current) => [...current, ...picked.map((local) => ({ id: `new-${++draftPhotoId}`, uri: local.uri, local }))].slice(0, MAX_PHOTOS));
    } catch (e) {
      setError(e instanceof Error ? e.message : '사진을 불러오지 못했어요.');
    }
  };

  const removePhoto = (id: string) => setPhotos((current) => current.filter((photo) => photo.id !== id));

  // 새로 고른 사진을 차례로 올리고, 화면 순서대로 key 목록을 돌려준다 (실패하면 이미 올린 사진은 다시 올리지 않음)
  const uploadPhotos = async () => {
    const keys: string[] = [];
    const pending = photos.filter((photo) => !photo.key).length;
    let done = 0;
    for (const photo of photos) {
      if (photo.key) {
        keys.push(photo.key);
        continue;
      }
      setProgress(`사진 올리는 중… (${++done}/${pending})`);
      const { key } = await communityService.uploadImage(photo.local!);
      setPhotos((current) => current.map((item) => (item.id === photo.id ? { ...item, key } : item)));
      keys.push(key);
    }
    setProgress(null);
    return keys;
  };

  const submit = async () => {
    if (isRecruit && (!/^\d{4}-\d{2}-\d{2} ([01]\d|2[0-3]):[0-5]\d$/.test(meetAt) || !isValidDate(meetAt.slice(0, 10)))) {
      setError('약속 시간을 다시 확인해 주세요. 숫자 12자리로 입력하면 돼요. (예: 202611011800)');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const imageKeys = await uploadPhotos();
      const meetAtValue = `${meetAt.replace(' ', 'T')}:00`;
      if (postId !== undefined) {
        await communityService.updatePost(postId, {
          ...(category === 'FREE' && { topic }),
          title: title.trim(),
          content: content.trim(),
          imageKeys,
          // 약속 시간은 바꿨을 때만 보낸다 (서버가 지난 시간을 거부해서, 이미 지난 모집 글도 내용은 고칠 수 있게)
          ...(isRecruit && { ...(meetAt !== originalMeetAt && { meetAt: meetAtValue }), placeName: placeName.trim(), maxParticipants: Number(maxParticipants) }),
        });
        navigation.goBack();
        return;
      }
      const post = await communityService.createPost({
        category,
        ...(category === 'FREE' && { topic }),
        title: title.trim(),
        content: content.trim(),
        imageKeys,
        ...(isRecruit && { meetAt: meetAtValue, placeName: placeName.trim() || undefined, maxParticipants: Number(maxParticipants) }),
        ...(category === 'CARE_SHARE' && { liabilityAgreed }),
      });
      navigation.replace('PostDetail', { postId: post.id });
    } catch (e) {
      setError(e instanceof Error ? e.message : '저장하지 못했어요.');
      setProgress(null);
      setSaving(false);
    }
  };

  return (
    <Screen title={isEdit ? '글 수정' : '글쓰기'} onBack={navigation.goBack}>
      {loading ? <LoadState loading error={null} onRetry={() => {}} /> : (
      <>
      <View style={styles.categories}>
        {(isEdit ? [category] : categories).map((value) => (
          <Pressable key={value} accessibilityRole="button" accessibilityState={{ selected: category === value }} disabled={isEdit} onPress={() => setCategory(value)} style={[styles.category, category === value && styles.categoryActive]}>
            <Text style={[styles.categoryText, category === value && styles.categoryTextActive]}>{categoryLabel[value]}</Text>
          </Pressable>
        ))}
      </View>
      {category === 'FREE' ? (
        <View style={styles.topics}>
          {topics.map((value) => (
            <Pressable key={value} accessibilityLabel={`말머리 ${topicLabel[value]}`} accessibilityRole="button" accessibilityState={{ selected: topic === value }} onPress={() => setTopic(value)} style={[styles.topic, topic === value && styles.topicActive]}>
              <Text style={[styles.topicText, topic === value && styles.topicTextActive]}>{topicLabel[value]}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
      <TextInput maxLength={100} onChangeText={setTitle} placeholder="제목" placeholderTextColor={colors.inkFaint} style={styles.input} value={title} />
      <TextInput maxLength={5000} multiline onChangeText={setContent} placeholder={isRecruit ? '어디서, 어떻게 함께할지 알려주세요.' : '산책 이야기를 나눠보세요.'} placeholderTextColor={colors.inkFaint} style={[styles.input, styles.content]} textAlignVertical="top" value={content} />
      <View style={styles.photoSection}>
        <Text style={styles.photoTitle}>사진 <Text style={styles.photoCount}>{photos.length}/{MAX_PHOTOS}</Text></Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.photoRow}>
          {photos.length < MAX_PHOTOS ? (
            <>
              <Pressable accessibilityLabel="앨범에서 사진 추가" accessibilityRole="button" disabled={saving} onPress={() => addPhotos('library')} style={({ pressed }) => [styles.photoAdd, pressed && styles.pressed]}>
                <Ionicons name="images-outline" size={22} color={colors.inkSoft} />
                <Text style={styles.photoAddText}>앨범</Text>
              </Pressable>
              <Pressable accessibilityLabel="카메라로 사진 찍기" accessibilityRole="button" disabled={saving} onPress={() => addPhotos('camera')} style={({ pressed }) => [styles.photoAdd, pressed && styles.pressed]}>
                <Ionicons name="camera-outline" size={22} color={colors.inkSoft} />
                <Text style={styles.photoAddText}>촬영</Text>
              </Pressable>
            </>
          ) : null}
          {photos.map((photo, index) => (
            <View key={photo.id} style={styles.photoItem}>
              <Image accessibilityLabel={`첨부 사진 ${index + 1}`} source={{ uri: photo.uri }} style={styles.photo} />
              {index === 0 ? <Text style={styles.photoBadge}>대표</Text> : null}
              <Pressable accessibilityLabel={`첨부 사진 ${index + 1} 빼기`} accessibilityRole="button" disabled={saving} hitSlop={8} onPress={() => removePhoto(photo.id)} style={styles.photoRemove}>
                <Ionicons name="close" size={14} color={colors.white} />
              </Pressable>
            </View>
          ))}
        </ScrollView>
      </View>
      {isRecruit ? (
        <>
          <TextInput keyboardType="number-pad" maxLength={16} onChangeText={(text) => setMeetAt(formatDateTimeInput(text))} placeholder="약속 시간 (숫자만 입력, 예: 202611011800)" placeholderTextColor={colors.inkFaint} style={styles.input} value={meetAt} />
          <TextInput maxLength={100} onChangeText={setPlaceName} placeholder="장소 (선택, 예: 서울숲 정문)" placeholderTextColor={colors.inkFaint} style={styles.input} value={placeName} />
          <TextInput keyboardType="number-pad" maxLength={2} onChangeText={setMaxParticipants} placeholder="모집 인원 (1~50)" placeholderTextColor={colors.inkFaint} style={styles.input} value={maxParticipants} />
        </>
      ) : null}
      {needsLiability ? (
        <View style={styles.liabilityBox}>
          <Text style={styles.liabilityText}>{CARE_SHARE_LIABILITY_TEXT}</Text>
          <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: liabilityAgreed }} onPress={() => setLiabilityAgreed((v) => !v)} style={styles.liabilityCheck}>
            <MaterialCommunityIcons name={liabilityAgreed ? 'checkbox-marked' : 'checkbox-blank-outline'} size={22} color={liabilityAgreed ? colors.inkSoft : colors.inkFaint} />
            <Text style={styles.liabilityCheckText}>[필수] 위 면책 안내를 확인했고 동의해요</Text>
          </Pressable>
        </View>
      ) : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <AppButton disabled={!canSubmit || saving} label={progress ?? (saving ? '저장 중…' : isEdit ? '수정하기' : '등록하기')} onPress={submit} />
      </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  categories: { flexDirection: 'row', gap: spacing.sm },
  category: { alignItems: 'center', backgroundColor: colors.white, borderColor: colors.line, borderRadius: 99, borderWidth: 1, flex: 1, paddingVertical: spacing.sm },
  categoryActive: { backgroundColor: colors.orangeSoft, borderColor: colors.orange },
  categoryText: { color: colors.inkSoft, ...typography.label },
  categoryTextActive: { color: colors.orange },
  topics: { flexDirection: 'row', gap: spacing.xs },
  topic: { alignItems: 'center', backgroundColor: colors.white, borderRadius: 99, flex: 1, minHeight: 36, justifyContent: 'center' },
  topicActive: { backgroundColor: colors.orange },
  topicText: { ...typography.label, color: colors.inkSoft, fontSize: 13, lineHeight: 18 },
  topicTextActive: { color: colors.white },
  input: { backgroundColor: colors.white, borderColor: colors.line, borderRadius: radius.md, borderWidth: 1, color: colors.ink, minHeight: 50, paddingHorizontal: spacing.lg, ...typography.body },
  content: { minHeight: 180, paddingTop: spacing.md },
  error: { ...typography.caption, color: colors.danger, textAlign: 'center' },
  photoSection: { gap: spacing.sm },
  photoTitle: { ...typography.label, color: colors.ink },
  photoCount: { color: colors.inkFaint, fontWeight: '400' },
  photoRow: { gap: spacing.sm, paddingTop: 6, paddingRight: 6 },
  photoAdd: { alignItems: 'center', backgroundColor: colors.white, borderColor: colors.line, borderRadius: radius.md, borderStyle: 'dashed', borderWidth: 1, gap: 2, height: 76, justifyContent: 'center', width: 76 },
  photoAddText: { ...typography.caption, color: colors.inkSoft },
  photoItem: { height: 76, width: 76 },
  photo: { backgroundColor: colors.ivorySoft, borderRadius: radius.md, height: 76, width: 76 },
  photoBadge: { ...typography.caption, backgroundColor: 'rgba(0,0,0,0.55)', borderBottomLeftRadius: radius.md, borderBottomRightRadius: radius.md, bottom: 0, color: colors.white, fontSize: 11, left: 0, overflow: 'hidden', paddingVertical: 1, position: 'absolute', right: 0, textAlign: 'center' },
  photoRemove: { alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.65)', borderRadius: 99, height: 22, justifyContent: 'center', position: 'absolute', right: -6, top: -6, width: 22 },
  pressed: { opacity: 0.75 },
  liabilityBox: { backgroundColor: colors.ivorySoft, borderRadius: radius.md, gap: spacing.sm, padding: spacing.md },
  liabilityText: { color: colors.inkSoft, fontSize: 12, lineHeight: 18 },
  liabilityCheck: { alignItems: 'center', flexDirection: 'row', gap: spacing.sm },
  liabilityCheckText: { color: colors.ink, flex: 1, ...typography.label },
});
