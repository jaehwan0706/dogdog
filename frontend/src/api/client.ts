// Spring Boot API 공통 호출부. 백엔드 오류 형식: {"status":409,"code":"OUT_OF_STOCK","message":"...","errors":[{"field","message"}]?}
// 베이스 URL 은 frontend/.env 의 EXPO_PUBLIC_API_BASE_URL (예: http://192.168.0.10:8080)

export const API_BASE_URL = process.env.EXPO_PUBLIC_API_BASE_URL ?? '';

// 서버가 준 "/files/..." 같은 상대 경로에 API 주소를 붙인다 (S3 등 전체 주소는 그대로)
export function toAbsoluteUrl(url: string): string {
  return url.startsWith('/') ? `${API_BASE_URL}${url}` : url;
}

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message);
  }
}

// 응답이 없을 때 무한히 기다리지 않도록 한 요청의 제한 시간 (응답 본문을 다 받을 때까지)
const REQUEST_TIMEOUT_MS = 20_000;
// 사진 올리기는 느린 통신에서도 끝나도록 넉넉하게
const UPLOAD_TIMEOUT_MS = 90_000;
// 조회가 연결 문제로 실패하면 이만큼 뒤에 한 번만 다시 시도한다
const RETRY_DELAY_MS = 800;

// 토큰은 auth/authService 가 authStore 에서 꺼내도록 등록한다
let accessTokenProvider: () => string | null = () => null;
let userIdProvider: () => number | null = () => null;
// 401 을 받았을 때 토큰 재발급을 시도하고 성공 여부를 돌려준다
let unauthorizedHandler: () => Promise<boolean> = async () => false;

export function setAccessTokenProvider(provider: () => string | null, getUserId: () => number | null) {
  accessTokenProvider = provider;
  userIdProvider = getUserId;
}

export function setUnauthorizedHandler(handler: () => Promise<boolean>) {
  unauthorizedHandler = handler;
}

type RequestOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  query?: Record<string, string | number | undefined>;
  // 로그인·재발급 요청처럼 401 이어도 재발급을 다시 시도하면 안 되는 요청
  skipAuthRetry?: boolean;
};

// 조회(GET)는 몇 번을 보내도 결과가 같아 잠깐 끊긴 연결은 자동으로 한 번 더 시도한다.
// 저장·삭제는 서버가 이미 처리했을 수 있어 자동으로 다시 보내지 않는다. 시간 초과도 두 배로 기다리게 되므로 다시 보내지 않는다
export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  try {
    return await sendRequest<T>(path, options);
  } catch (e) {
    if ((options.method ?? 'GET') !== 'GET' || !(e instanceof ApiError) || e.code !== 'NETWORK_ERROR') throw e;
    const userId = userIdProvider();
    await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
    if (userIdProvider() !== userId) throw e;
    return sendRequest<T>(path, options);
  }
}

async function sendRequest<T>(path: string, options: RequestOptions): Promise<T> {
  const { method = 'GET', body, query, skipAuthRetry } = options;
  const params = Object.entries(query ?? {})
    .filter(([, value]) => value !== undefined && value !== '')
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`)
    .join('&');
  const token = accessTokenProvider();
  const userId = userIdProvider();
  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;

  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, isFormData ? UPLOAD_TIMEOUT_MS : REQUEST_TIMEOUT_MS);

  let response: Response;
  let payload: any;
  try {
    response = await fetch(`${API_BASE_URL}${path}${params ? `?${params}` : ''}`, {
      method,
      headers: {
        Accept: 'application/json',
        // FormData(사진 업로드)는 fetch 가 multipart 경계값을 넣은 Content-Type 을 직접 붙인다
        ...(body !== undefined && !isFormData && { 'Content-Type': 'application/json' }),
        ...(token && { Authorization: `Bearer ${token}` }),
      },
      body: isFormData ? body : body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
    payload = response.status === 204 ? undefined : await response.json().catch((e: unknown) => {
      // 오류 응답은 본문이 JSON 이 아닐 수 있다. 정상 응답을 못 읽었거나 시간이 지났으면 실패로 본다
      if (response.ok || controller.signal.aborted) throw e;
      return null;
    });
  } catch (e) {
    // 요청 본문 변환 실패 같은 앱 쪽 오류도 여기로 오므로 개발 중에는 실제 원인을 Metro 터미널에 남긴다
    if (__DEV__) console.warn(`[api] ${method} ${path} 요청 실패:`, e);
    if (timedOut) {
      throw new ApiError(0, 'TIMEOUT', method === 'GET'
        ? '응답이 늦어지고 있어요. 잠시 후 다시 시도해 주세요.'
        : '응답이 늦어지고 있어요. 이미 처리됐을 수 있으니 확인한 뒤 다시 시도해 주세요.');
    }
    throw new ApiError(0, 'NETWORK_ERROR', '네트워크 연결을 확인해 주세요.');
  } finally {
    clearTimeout(timer);
  }

  // 그 사이 로그아웃·계정 전환이 있었으면 다른 계정의 토큰으로 다시 보내지 않는다
  if (response.status === 401 && token && !skipAuthRetry && userIdProvider() === userId && (await unauthorizedHandler()) && userIdProvider() === userId) {
    return sendRequest<T>(path, { ...options, skipAuthRetry: true });
  }

  if (!response.ok) {
    const error = payload;
    // 입력값 검증 오류(INVALID_INPUT)는 errors[].message 에 필드별 사유가 있어 첫 번째를 보여준다
    const message = error?.errors?.[0]?.message ?? error?.message ?? '요청을 처리하지 못했어요.';
    throw new ApiError(response.status, error?.code ?? 'UNKNOWN', message);
  }
  return payload as T;
}
