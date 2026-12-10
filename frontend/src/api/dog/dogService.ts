import { API_BASE_URL, apiRequest } from '../client';
import { isMockAuth } from '../auth/authService';
import { appendPhoto } from '../photoUpload';
import type { Dog, DogInput } from '../../types/dog';
import type { PickedPhoto } from '../../types/photoPin';

export type DogService = {
  getMyDogs: () => Promise<Dog[]>;
  getDog: (dogId: number) => Promise<Dog>;
  createDog: (input: DogInput, photo?: PickedPhoto) => Promise<Dog>;
  updateDog: (dogId: number, input: Partial<DogInput>, photo?: PickedPhoto, useDefaultPhoto?: boolean) => Promise<Dog>;
  deleteDog: (dogId: number) => Promise<void>;
};

function withAbsolutePhoto(dog: Dog): Dog {
  const url = dog.profileImageUrl;
  if (!url) return { ...dog, profileImageUrl: null };
  return url?.startsWith('/') && !url.startsWith('//') ? { ...dog, profileImageUrl: `${API_BASE_URL}${url}` } : dog;
}

async function requestBody(input: Partial<DogInput> & { profileImageUrl?: string }, photo?: PickedPhoto) {
  if (!photo) return input;

  const form = new FormData();
  for (const [key, value] of Object.entries(input)) {
    if (value !== undefined) form.append(key, String(value));
  }
  await appendPhoto(form, photo);
  return form;
}

const httpDogService: DogService = {
  getMyDogs: async () => (await apiRequest<Dog[]>('/dogs')).map(withAbsolutePhoto),
  getDog: async (dogId) => withAbsolutePhoto(await apiRequest<Dog>(`/dogs/${dogId}`)),
  createDog: async (input, photo) =>
    withAbsolutePhoto(await apiRequest<Dog>('/dogs', { method: 'POST', body: await requestBody(input, photo) })),
  updateDog: async (dogId, input, photo, useDefaultPhoto = false) =>
    withAbsolutePhoto(await apiRequest<Dog>(`/dogs/${dogId}`, { method: 'PATCH', body: await requestBody(useDefaultPhoto && !photo ? { ...input, profileImageUrl: '' } : input, photo) })),
  deleteDog: (dogId) => apiRequest<void>(`/dogs/${dogId}`, { method: 'DELETE' }),
};

// 서버 없이 실행할 때: 앱을 켜 있는 동안만 메모리에 저장
let mockDogs: Dog[] = [];
let mockId = 1;

function getMockDog(dogId: number) {
  const dog = mockDogs.find((item) => item.id === dogId);
  if (!dog) throw new Error('반려견을 찾을 수 없어요.');
  return dog;
}

const mockDogService: DogService = {
  getMyDogs: async () => [...mockDogs],
  getDog: async (dogId) => ({ ...getMockDog(dogId) }),
  async createDog(input, photo) {
    const now = new Date().toISOString();
    const dog: Dog = { id: mockId++, ownerId: 1, breed: null, gender: null, birthDate: null, weightKg: null, neutered: null, profileImageUrl: photo?.uri ?? null, ...input, createdAt: now, updatedAt: now };
    mockDogs.push(dog);
    return dog;
  },
  async updateDog(dogId, input, photo, useDefaultPhoto = false) {
    const previous = getMockDog(dogId);
    const dog = {
      ...previous,
      ...Object.fromEntries(Object.entries(input).filter(([, value]) => value !== undefined)),
      profileImageUrl: photo?.uri ?? (useDefaultPhoto ? null : previous.profileImageUrl),
      updatedAt: new Date().toISOString(),
    };
    mockDogs = mockDogs.map((item) => item.id === dogId ? dog : item);
    return dog;
  },
  async deleteDog(dogId) {
    mockDogs = mockDogs.filter((item) => item.id !== dogId);
  },
};

export const dogService: DogService = isMockAuth ? mockDogService : httpDogService;
