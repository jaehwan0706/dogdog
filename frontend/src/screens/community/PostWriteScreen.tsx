import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useEffect, useMemo, useState } from 'react';
import { usePreventRemove } from '@react-navigation/native';
import { Image, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { communityService } from '../../api/community/communityService';
import { AppButton } from '../../components/AppButton';
import { categoryLabel, topicLabel, topics } from '../../components/community/PostCard';
import { DogAvatar } from '../../components/dog/DogAvatar';
import { Screen } from '../../components/Screen';
import { CARE_SHARE_LIABILITY_TEXT } from '../../constants/legal';
import { LoadState } from '../../components/shop/ShopParts';
import type { CommunityScreenProps } from '../../navigation/CommunityNavigator';
import { colors, radius, spacing, typography } from '../../theme';
import type { PostCategory, PostTopic } from '../../types/community';
import type { PickedPhoto } from '../../types/photoPin';
import { pickPhoto, pickPhotos } from '../../utils/pickPhoto';
import { authStore } from '../../store/authStore';
import { useDogs } from '../../store/dogStore';
import { pushNotifications } from '../../store/pushNotifications';
import { confirmAction, notify } from '../../utils/dialog';
import { withJosa } from '../../utils/format';

const categories: PostCategory[] = ['FREE', 'WALK_MATE', 'CARE_SHARE'];
const MAX_PHOTOS = 10;

// 약속 시간: 숫자 입력 대신 스크롤 박스 3개(날짜 14일 · 시 06~23 · 분 10분 단위)에서 고른다
const MEET_DAY_COUNT = 14;
const MEET_WEEKDAY = ['일', '월', '화', '수', '목', '금', '토'];
const MEET_HOURS = Array.from({ length: 18 }, (_, i) => 6 + i); // 06 ~ 23시
const MEET_MINUTE_STEP = 10;
const MEET_MINUTES = Array.from({ length: 60 / MEET_MINUTE_STEP }, (_, i) => i * MEET_MINUTE_STEP);

const pad2 = (value: number) => String(value).padStart(2, '0');
const meetDayKey = (date: Date) => `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
const dayAfter = (date: Date, days: number) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
const meetDayLabel = (date: Date, today: Date) =>
  meetDayKey(date) === meetDayKey(today) ? '오늘' : meetDayKey(date) === meetDayKey(dayAfter(today, 1)) ? '내일' : `${date.getMonth() + 1}/${date.getDate()}(${MEET_WEEKDAY[date.getDay()]})`;

// 오늘을 고르면 이미 지난 시·분은 뺀다
function hoursForDate(dateKey: string, today: Date): number[] {
  if (dateKey !== meetDayKey(today)) return MEET_HOURS;
  const now = new Date();
  return MEET_HOURS.filter((h) => h > now.getHours() || (h === now.getHours() && MEET_MINUTES.some((m) => m > now.getMinutes())));
}

function minutesForHour(dateKey: string, hour: number, today: Date): number[] {
  if (dateKey !== meetDayKey(today)) return MEET_MINUTES;
  const now = new Date();
  if (hour !== now.getHours()) return hour > now.getHours() ? MEET_MINUTES : [];
  return MEET_MINUTES.filter((m) => m > now.getMinutes());
}

// 첨부 사진: 이미 올린 사진은 key 가 있고, 새로 고른 사진은 등록할 때 올린 뒤 key 를 채운다
type DraftPhoto = { id: string; uri: string; key?: string; local?: PickedPhoto };
let draftPhotoId = 0;

// 첫 글을 올린 직후 한 번만 알림을 권한다 (왜 필요한지 알 수 있는 때에 기기 권한을 묻는다)
function offerPush() {
  const userId = authStore.getSession()?.user.id;
  if (userId === undefined || !pushNotifications.shouldOffer(userId)) return;
  pushNotifications.markOffered(userId);
  confirmAction({
    title: '댓글과 참여 신청을 알려 드릴까요?',
    message: '설정 → 알림 설정에서 언제든 끌 수 있어요.',
    confirmText: '알림 받기',
    cancelText: '괜찮아요',
    onConfirm: async () => {
      try {
        if ((await pushNotifications.requestPermission()) === 'granted') await pushNotifications.change(userId, { comments: true, recruits: true });
      } catch (e) {
        notify('알림을 켜지 못했어요', e instanceof Error ? e.message : undefined);
      }
    },
  });
}

// 글쓰기와 수정(route.params.postId)을 함께 처리한다. 수정할 때 카테고리는 바꿀 수 없다.
export function PostWriteScreen({ navigation, route }: CommunityScreenProps<'PostWrite'>) {
  const postId = route.params?.postId;
  const isEdit = postId !== undefined;
  const [loading, setLoading] = useState(isEdit);
  const [originalMeetAt, setOriginalMeetAt] = useState('');
  const [category, setCategory] = useState<PostCategory>('FREE');
  const [topic, setTopic] = useState<PostTopic>('DAILY');
  // 자유게시판 글의 공개 범위: 전국 또는 내 동네만
  const [nationwide, setNationwide] = useState(true);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [meetDate, setMeetDate] = useState<string | null>(null);
  const [meetTime, setMeetTime] = useState<string | null>(null);
  const meetAt = meetDate && meetTime ? `${meetDate} ${meetTime}` : '';
  // 케어 품앗이: 돌봄이 끝나는 시간과 맡길 반려견 (시작은 meetAt)
  const [endDate, setEndDate] = useState<string | null>(null);
  const [endTime, setEndTime] = useState<string | null>(null);
  const careEndAt = endDate && endTime ? `${endDate} ${endTime}` : '';
  const { dogs } = useDogs();
  const [pickedDogId, setPickedDogId] = useState<number | null>(null);
  const careDogId = pickedDogId ?? (!isEdit && dogs?.length === 1 ? dogs[0].id : null);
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
        setNationwide(post.nationwide);
        setTitle(post.title);
        setContent(post.content);
        if (post.recruit) {
          const [date, time] = post.recruit.meetAt.slice(0, 16).split('T');
          setMeetDate(date);
          setMeetTime(time);
          if (post.recruit.careEndAt) {
            const [careDate, careTime] = post.recruit.careEndAt.slice(0, 16).split('T');
            setEndDate(careDate);
            setEndTime(careTime);
          }
          setPickedDogId(post.recruit.careDog?.id ?? null);
        }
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
  const isCare = category === 'CARE_SHARE';
  // 끝나는 시간이 시작보다 빠르면 등록하지 못하게 바로 알려 준다
  const careTimeError = isCare && meetAt && careEndAt && careEndAt <= meetAt ? '끝나는 시간은 시작 시간보다 늦어야 해요.' : null;
  // 이 항목이 없던 예전 글은 비워 둔 채로도 내용을 고칠 수 있게 한다
  const careReady = !isCare || (!careTimeError && (isEdit || (careEndAt !== '' && careDogId !== null)));
  const needsLiability = !isEdit && category === 'CARE_SHARE';
  const canSubmit = title.trim() !== '' && content.trim() !== '' && (!isRecruit || (meetAt !== '' && maxParticipants !== '')) && careReady && (!needsLiability || liabilityAgreed);

  const [today] = useState(() => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; });
  const meetDays = useMemo(
    () => Array.from({ length: MEET_DAY_COUNT }, (_, i) => { const d = new Date(today); d.setDate(d.getDate() + i); return d; }),
    [today],
  );

  // 끝나는 날짜는 시작한 날부터 고른다
  const careEndDays = useMemo(() => {
    const first = meetDate ? new Date(`${meetDate}T00:00:00`) : today;
    return Array.from({ length: MEET_DAY_COUNT }, (_, i) => dayAfter(first < today ? today : first, i));
  }, [meetDate, today]);

  // 쓰던 내용이 있으면 나가기 전에 확인한다 (뒤로 버튼·화면 밀기·안드로이드 뒤로 가기 모두)
  const current = JSON.stringify([title, content, meetAt, careEndAt, pickedDogId, placeName, maxParticipants, photos.map((photo) => photo.id), isEdit && [topic, nationwide]]);
  const [initial, setInitial] = useState<string | null>(isEdit ? null : current);
  useEffect(() => {
    if (!loading && initial === null) setInitial(current);
  }, [loading, initial, current]);
  const [leaving, setLeaving] = useState<{ postId?: number } | null>(null);
  const dirty = initial !== null && current !== initial && !leaving;
  usePreventRemove(dirty, ({ data }) => {
    if (saving) return;
    confirmAction({
      title: '작성을 그만할까요?',
      message: '지금까지 쓴 내용은 저장되지 않아요.',
      confirmText: '나가기',
      cancelText: '계속 쓰기',
      destructive: true,
      onConfirm: () => navigation.dispatch(data.action),
    });
  });
  // 웹에서 새로고침하거나 탭을 닫을 때
  useEffect(() => {
    if (Platform.OS !== 'web' || !dirty) return undefined;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);
  // leaving 이 반영돼 확인이 꺼진 다음 렌더에서 이동해야 막히지 않는다
  useEffect(() => {
    if (!leaving) return;
    if (leaving.postId === undefined) navigation.goBack();
    else {
      navigation.replace('PostDetail', { postId: leaving.postId });
      offerPush();
    }
  }, [leaving, navigation]);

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
    if (isRecruit && !meetAt) {
      setError('약속 시간을 골라 주세요.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const imageKeys = await uploadPhotos();
      const careInput = isCare ? {
        ...(careEndAt && { careEndAt: `${careEndAt.replace(' ', 'T')}:00` }),
        ...(careDogId !== null && { careDogId }),
      } : {};
      const meetAtValue = `${meetAt.replace(' ', 'T')}:00`;
      if (postId !== undefined) {
        await communityService.updatePost(postId, {
          ...(category === 'FREE' && { topic, nationwide }),
          title: title.trim(),
          content: content.trim(),
          imageKeys,
          // 약속 시간은 바꿨을 때만 보낸다 (서버가 지난 시간을 거부해서, 이미 지난 모집 글도 내용은 고칠 수 있게)
          ...(isRecruit && { ...(meetAt !== originalMeetAt && { meetAt: meetAtValue }), placeName: placeName.trim(), maxParticipants: Number(maxParticipants) }),
          ...careInput,
        });
        setLeaving({});
        return;
      }
      const post = await communityService.createPost({
        category,
        ...(category === 'FREE' && { topic, nationwide }),
        title: title.trim(),
        content: content.trim(),
        imageKeys,
        ...(isRecruit && { meetAt: meetAtValue, placeName: placeName.trim() || undefined, maxParticipants: Number(maxParticipants) }),
        ...careInput,
        ...(isCare && { liabilityAgreed }),
      });
      setLeaving({ postId: post.id });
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
      {category === 'FREE' ? (
        <View style={styles.scope}>
          <Text style={styles.fieldLabel}>누구에게 보여줄까요?</Text>
          <View accessibilityRole="radiogroup" style={styles.scopeOptions}>
            {([true, false] as const).map((value) => {
              const selected = nationwide === value;
              return (
                <Pressable key={String(value)} accessibilityRole="radio" accessibilityState={{ checked: selected }} onPress={() => setNationwide(value)} style={[styles.scopeOption, selected && styles.categoryActive]}>
                  <Ionicons name={selected ? 'radio-button-on' : 'radio-button-off'} size={18} color={selected ? colors.orange : colors.inkFaint} />
                  <Text style={[styles.categoryText, selected && styles.categoryTextActive]}>{value ? '전국' : '내 동네만'}</Text>
                </Pressable>
              );
            })}
          </View>
          <Text style={styles.hint}>{nationwide ? '모든 지역의 회원에게 보이고, 글에 시·구 이름이 함께 표시돼요.' : '내 동네와 가까운 이웃에게만 보여요.'}</Text>
        </View>
      ) : null}
      <TextInput maxLength={100} onChangeText={setTitle} placeholder="제목" placeholderTextColor={colors.inkFaint} style={styles.input} value={title} />
      <TextInput maxLength={5000} multiline onChangeText={setContent} placeholder={isCare ? '성격, 먹는 것, 주의할 점을 알려주세요.' : isRecruit ? '어디서, 어떻게 함께할지 알려주세요.' : '산책 이야기를 나눠보세요.'} placeholderTextColor={colors.inkFaint} style={[styles.input, styles.content]} textAlignVertical="top" value={content} />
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
          <Text style={styles.fieldLabel}>{isCare ? '돌봄 시작' : '약속 시간'}</Text>
          <MeetAtField
            title={isCare ? '돌봄 시작 시간' : '약속 시간'}
            meetDate={meetDate}
            meetTime={meetTime}
            meetDays={meetDays}
            today={today}
            onConfirm={(date, time) => { setMeetDate(date); setMeetTime(time); }}
          />
          {isCare ? (
            <>
              <Text style={styles.fieldLabel}>돌봄 종료</Text>
              <MeetAtField
                title="돌봄 종료 시간"
                meetDate={endDate}
                meetTime={endTime}
                meetDays={careEndDays}
                today={today}
                onConfirm={(date, time) => { setEndDate(date); setEndTime(time); }}
              />
              {careTimeError ? <Text accessibilityRole="alert" style={styles.fieldError}>{careTimeError}</Text> : null}
              <Text style={styles.fieldLabel}>맡길 반려견</Text>
              {dogs?.length ? (
                <View style={styles.dogs}>
                  {dogs.map((dog) => {
                    const selected = careDogId === dog.id;
                    return (
                      <Pressable key={dog.id} accessibilityRole="radio" accessibilityState={{ checked: selected }} accessibilityLabel={`맡길 반려견 ${dog.name}`} onPress={() => setPickedDogId(dog.id)} style={[styles.dog, selected && styles.categoryActive]}>
                        <DogAvatar dog={dog} size={28} iconSize={14} />
                        <Text style={[styles.categoryText, selected && styles.categoryTextActive]}>{dog.name}</Text>
                      </Pressable>
                    );
                  })}
                </View>
              ) : <Text style={styles.hint}>설정에서 반려견을 먼저 등록해 주세요.</Text>}
              <Text style={styles.hint}>글을 보는 이웃에게 반려견의 이름, 견종, 몸무게가 보여요.</Text>
            </>
          ) : null}
          <TextInput maxLength={100} onChangeText={setPlaceName} placeholder="장소 (선택, 예: 서울숲 정문)" placeholderTextColor={colors.inkFaint} style={styles.input} value={placeName} />
          <TextInput keyboardType="number-pad" maxLength={2} onChangeText={setMaxParticipants} placeholder={isCare ? '돌봐 줄 사람 수 (1~50)' : '모집 인원 (1~50)'} placeholderTextColor={colors.inkFaint} style={styles.input} value={maxParticipants} />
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

// 약속 시간 선택: 탭하면 날짜·시간 두 줄의 스크롤 박스가 뜨고, 확인을 눌러야 반영된다
function MeetAtField({ title, meetDate, meetTime, meetDays, today, onConfirm }: {
  title: string;
  meetDate: string | null;
  meetTime: string | null;
  meetDays: Date[];
  today: Date;
  onConfirm: (date: string, time: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [draftDate, setDraftDate] = useState(meetDate ?? meetDayKey(meetDays[0]));
  const [draftHour, setDraftHour] = useState<number | null>(meetTime ? Number(meetTime.slice(0, 2)) : null);
  const [draftMinute, setDraftMinute] = useState<number | null>(meetTime ? Number(meetTime.slice(3, 5)) : null);
  const draftHours = hoursForDate(draftDate, today);
  const draftMinutes = draftHour !== null ? minutesForHour(draftDate, draftHour, today) : [];

  const openPicker = () => {
    // 시작 날짜를 바꿔 고를 수 없게 된 날짜면 첫 날짜부터
    const initialDate = meetDate && meetDays.some((d) => meetDayKey(d) === meetDate) ? meetDate : meetDayKey(meetDays[0]);
    const hours = hoursForDate(initialDate, today);
    const initialHour = meetTime ? Number(meetTime.slice(0, 2)) : null;
    const hourOk = initialHour !== null && hours.includes(initialHour);
    setDraftDate(initialDate);
    setDraftHour(hourOk ? initialHour : null);
    const initialMinute = meetTime ? Number(meetTime.slice(3, 5)) : null;
    setDraftMinute(hourOk && initialMinute !== null && minutesForHour(initialDate, initialHour!, today).includes(initialMinute) ? initialMinute : null);
    setOpen(true);
  };

  const selectDate = (key: string) => {
    setDraftDate(key);
    const hours = hoursForDate(key, today);
    setDraftHour((prev) => {
      if (prev === null || !hours.includes(prev)) return null;
      return prev;
    });
    setDraftMinute(null);
  };

  const selectHour = (hour: number) => {
    setDraftHour(hour);
    const minutes = minutesForHour(draftDate, hour, today);
    setDraftMinute((prev) => (prev !== null && minutes.includes(prev) ? prev : null));
  };

  const confirm = () => {
    if (draftHour === null || draftMinute === null) return;
    onConfirm(draftDate, `${pad2(draftHour)}:${pad2(draftMinute)}`);
    setOpen(false);
  };

  const label = meetDate && meetTime ? `${meetDayLabel(new Date(`${meetDate}T00:00:00`), today)} ${meetTime}` : null;

  return (
    <>
      <Pressable accessibilityRole="button" accessibilityLabel={label ? `${title} ${label}` : `${title} 선택`} onPress={openPicker} style={[styles.input, styles.meetField]}>
        <Text style={[styles.meetFieldText, !label && styles.meetFieldPlaceholder]}>{label ?? `${withJosa(title, '을', '를')} 선택해 주세요`}</Text>
      </Pressable>
      <Modal transparent animationType="fade" visible={open} onRequestClose={() => setOpen(false)}>
        <View style={styles.backdrop}>
          <Pressable accessibilityLabel="선택 창 닫기" style={StyleSheet.absoluteFill} onPress={() => setOpen(false)} />
          <View accessibilityViewIsModal style={styles.panel}>
            <View style={styles.panelHeader}>
              <Text accessibilityRole="header" style={styles.panelTitle}>{title}</Text>
              <Pressable accessibilityRole="button" accessibilityLabel="닫기" onPress={() => setOpen(false)} style={styles.panelClose}>
                <Ionicons name="close-outline" size={24} color={colors.inkSoft} />
              </Pressable>
            </View>
            <View style={styles.pickerColumns}>
              <ScrollView style={[styles.pickerColumn, styles.pickerColumnDate]} showsVerticalScrollIndicator={false}>
                {meetDays.map((d) => {
                  const key = meetDayKey(d);
                  const selected = draftDate === key;
                  return (
                    <Pressable key={key} accessibilityRole="button" accessibilityState={{ selected }} onPress={() => selectDate(key)} style={[styles.pickerRow, selected && styles.pickerRowActive]}>
                      <Text style={[styles.pickerRowText, selected && styles.pickerRowTextActive]}>{meetDayLabel(d, today)}</Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
              <ScrollView style={styles.pickerColumn} showsVerticalScrollIndicator={false}>
                {draftHours.length > 0 ? draftHours.map((h) => {
                  const selected = draftHour === h;
                  return (
                    <Pressable key={h} accessibilityRole="button" accessibilityState={{ selected }} onPress={() => selectHour(h)} style={[styles.pickerRow, selected && styles.pickerRowActive]}>
                      <Text style={[styles.pickerRowText, selected && styles.pickerRowTextActive]}>{pad2(h)}시</Text>
                    </Pressable>
                  );
                }) : <Text style={styles.meetTimeEmpty}>고를 시간이{'\n'}없어요</Text>}
              </ScrollView>
              <ScrollView style={styles.pickerColumn} showsVerticalScrollIndicator={false}>
                {draftHour !== null && draftMinutes.map((m) => {
                  const selected = draftMinute === m;
                  return (
                    <Pressable key={m} accessibilityRole="button" accessibilityState={{ selected }} onPress={() => setDraftMinute(m)} style={[styles.pickerRow, selected && styles.pickerRowActive]}>
                      <Text style={[styles.pickerRowText, selected && styles.pickerRowTextActive]}>{pad2(m)}분</Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>
            <AppButton disabled={draftHour === null || draftMinute === null} label="확인" onPress={confirm} />
          </View>
        </View>
      </Modal>
    </>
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
  fieldLabel: { ...typography.label, color: colors.inkSoft, fontWeight: '700' },
  fieldError: { ...typography.caption, color: colors.danger },
  scope: { gap: spacing.xs },
  scopeOptions: { flexDirection: 'row', gap: spacing.sm },
  scopeOption: { alignItems: 'center', backgroundColor: colors.white, borderColor: colors.line, borderRadius: radius.md, borderWidth: 1, flex: 1, flexDirection: 'row', gap: spacing.xs, justifyContent: 'center', minHeight: 44 },
  hint: { ...typography.caption, color: colors.inkSoft },
  dogs: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  dog: { alignItems: 'center', backgroundColor: colors.white, borderColor: colors.line, borderRadius: 99, borderWidth: 1, flexDirection: 'row', gap: spacing.xs, minHeight: 44, paddingHorizontal: spacing.md },
  meetField: { justifyContent: 'center' },
  meetFieldText: { ...typography.body, color: colors.ink },
  meetFieldPlaceholder: { color: colors.inkFaint },
  backdrop: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(46, 41, 37, 0.40)', padding: spacing.lg },
  panel: { width: '100%', maxWidth: 360, backgroundColor: colors.white, borderRadius: radius.xl, padding: spacing.lg, gap: spacing.md },
  panelHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  panelTitle: { ...typography.heading, color: colors.ink },
  panelClose: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  pickerColumns: { flexDirection: 'row', gap: spacing.sm },
  pickerColumn: { flex: 1, height: 220, backgroundColor: colors.ivorySoft, borderRadius: radius.md },
  pickerColumnDate: { flex: 1.6 },
  pickerRow: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  pickerRowActive: { backgroundColor: colors.orange },
  pickerRowText: { ...typography.body, color: colors.ink, fontVariant: ['tabular-nums'] },
  pickerRowTextActive: { color: colors.white, fontWeight: '700' },
  meetTimeEmpty: { ...typography.caption, color: colors.inkSoft, textAlign: 'center', padding: spacing.md },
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
