package com.dangsanchaek.common.exception;

import lombok.Getter;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;

@Getter
@RequiredArgsConstructor
public enum ErrorCode {

    // 공통
    INVALID_INPUT(HttpStatus.BAD_REQUEST, "요청 값이 올바르지 않습니다."),
    UNAUTHORIZED(HttpStatus.UNAUTHORIZED, "로그인이 필요합니다."),
    FORBIDDEN(HttpStatus.FORBIDDEN, "권한이 없습니다."),
    NOT_FOUND(HttpStatus.NOT_FOUND, "요청한 리소스를 찾을 수 없습니다."),
    METHOD_NOT_ALLOWED(HttpStatus.METHOD_NOT_ALLOWED, "지원하지 않는 HTTP 메서드입니다."),
    CONFLICT(HttpStatus.CONFLICT, "이미 처리되었거나 충돌하는 요청입니다."),
    INTERNAL_ERROR(HttpStatus.INTERNAL_SERVER_ERROR, "서버 오류가 발생했습니다."),

    // 인증/회원
    EMAIL_ALREADY_EXISTS(HttpStatus.CONFLICT, "이미 사용 중인 이메일입니다."),
    EMAIL_VERIFICATION_REQUIRED(HttpStatus.BAD_REQUEST, "이메일 인증이 필요합니다. 앱을 최신 버전으로 업데이트한 뒤 인증해 주세요."),
    EMAIL_CODE_MISMATCH(HttpStatus.BAD_REQUEST, "인증코드가 일치하지 않아요."),
    EMAIL_CODE_EXPIRED(HttpStatus.BAD_REQUEST, "인증코드가 만료됐어요. 다시 받아 주세요."),
    EMAIL_CODE_TOO_MANY_ATTEMPTS(HttpStatus.TOO_MANY_REQUESTS, "인증코드를 5번 잘못 입력했어요. 코드를 다시 받아 주세요."),
    EMAIL_CODE_RESEND_TOO_SOON(HttpStatus.TOO_MANY_REQUESTS, "인증코드는 60초 뒤에 다시 받을 수 있어요."),
    EMAIL_CODE_DAILY_LIMIT(HttpStatus.TOO_MANY_REQUESTS, "오늘 받을 수 있는 인증코드를 모두 사용했어요. 내일 다시 시도해 주세요."),
    EMAIL_SEND_FAILED(HttpStatus.SERVICE_UNAVAILABLE, "인증 메일을 보내지 못했어요. 잠시 후 다시 시도해 주세요."),
    NICKNAME_ALREADY_EXISTS(HttpStatus.CONFLICT, "이미 사용 중인 닉네임입니다."),
    EMAIL_REGISTERED_WITH_OTHER_PROVIDER(HttpStatus.CONFLICT, "다른 로그인 방식으로 가입된 이메일입니다."),
    INVALID_CREDENTIALS(HttpStatus.UNAUTHORIZED, "이메일 또는 비밀번호가 일치하지 않습니다."),
    LOGIN_TOO_MANY_ATTEMPTS(HttpStatus.TOO_MANY_REQUESTS, "로그인을 여러 번 실패했어요. 잠시 후 다시 시도해 주세요."),
    INVALID_REFRESH_TOKEN(HttpStatus.UNAUTHORIZED, "리프레시 토큰이 유효하지 않거나 만료되었습니다."),
    INVALID_SOCIAL_TOKEN(HttpStatus.UNAUTHORIZED, "소셜 로그인 토큰을 검증할 수 없습니다."),
    UNSUPPORTED_PROVIDER(HttpStatus.BAD_REQUEST, "지원하지 않는 로그인 방식입니다."),
    SOCIAL_LOGIN_NOT_CONFIGURED(HttpStatus.SERVICE_UNAVAILABLE, "이 소셜 로그인은 아직 준비 중입니다."),
    INVALID_REDIRECT_URI(HttpStatus.BAD_REQUEST, "허용되지 않은 앱 주소입니다."),
    INVALID_OAUTH_STATE(HttpStatus.BAD_REQUEST, "로그인 요청이 만료되었거나 올바르지 않습니다. 다시 시도해 주세요."),
    INVALID_OAUTH_TICKET(HttpStatus.UNAUTHORIZED, "로그인 정보가 만료되었습니다. 다시 로그인해 주세요."),
    USER_NOT_FOUND(HttpStatus.NOT_FOUND, "사용자를 찾을 수 없습니다."),
    PASSWORD_LOGIN_NOT_AVAILABLE(HttpStatus.BAD_REQUEST, "소셜 로그인 계정은 비밀번호를 변경할 수 없습니다."),
    INVALID_CURRENT_PASSWORD(HttpStatus.BAD_REQUEST, "현재 비밀번호가 일치하지 않습니다."),
    USER_SUSPENDED(HttpStatus.FORBIDDEN, "이용이 정지된 계정입니다. 고객센터로 문의해 주세요."),

    // 위치정보
    LOCATION_CONSENT_REQUIRED(HttpStatus.FORBIDDEN, "위치정보 이용에 동의해야 이용할 수 있습니다."),

    // 동네
    REGION_REQUIRED(HttpStatus.BAD_REQUEST, "커뮤니티에서 동네를 먼저 설정해 주세요. 설정 버튼이 없으면 앱을 최신 버전으로 업데이트해 주세요."),
    REGION_NOT_FOUND(HttpStatus.NOT_FOUND, "이 위치의 동네를 찾지 못했어요. 동네를 직접 선택해 주세요."),
    REGION_OUT_OF_RANGE(HttpStatus.BAD_REQUEST, "국내 위치만 동네로 설정할 수 있어요."),
    REGION_CODE_INVALID(HttpStatus.BAD_REQUEST, "선택한 동네를 찾지 못했어요. 다시 선택해 주세요."),

    // 반려견
    DOG_NOT_FOUND(HttpStatus.NOT_FOUND, "반려견 정보를 찾을 수 없습니다."),
    DOG_LIMIT_EXCEEDED(HttpStatus.BAD_REQUEST, "반려견은 최대 10마리까지 등록할 수 있습니다."),

    // 파일 업로드
    IMAGE_REQUIRED(HttpStatus.BAD_REQUEST, "사진을 첨부해 주세요."),
    UNSUPPORTED_IMAGE_TYPE(HttpStatus.BAD_REQUEST, "JPG, PNG, WEBP, HEIC 사진만 올릴 수 있습니다."),
    FILE_TOO_LARGE(HttpStatus.CONTENT_TOO_LARGE, "사진은 10MB 이하만 올릴 수 있습니다."),

    // 사진 핀
    PHOTO_PIN_NOT_FOUND(HttpStatus.NOT_FOUND, "사진 핀을 찾을 수 없습니다."),

    // 산책
    WALK_NOT_FOUND(HttpStatus.NOT_FOUND, "산책 기록을 찾을 수 없습니다."),
    WALK_ALREADY_IN_PROGRESS(HttpStatus.CONFLICT, "이미 진행 중인 산책이 있습니다."),
    WALK_ALREADY_FINISHED(HttpStatus.CONFLICT, "이미 종료된 산책입니다."),

    // 친화시설
    FACILITY_NOT_FOUND(HttpStatus.NOT_FOUND, "시설 정보를 찾을 수 없습니다."),
    FAVORITE_LIMIT_EXCEEDED(HttpStatus.BAD_REQUEST, "즐겨찾기는 200곳까지 할 수 있어요."),

    // 커뮤니티
    CONTENT_NOT_ALLOWED(HttpStatus.BAD_REQUEST, "사용할 수 없는 표현이 들어 있어요. 내용을 바꿔 주세요."),
    POST_NOT_FOUND(HttpStatus.NOT_FOUND, "게시글을 찾을 수 없습니다."),
    INVALID_POST_IMAGE(HttpStatus.BAD_REQUEST, "첨부한 사진을 찾을 수 없어요. 사진을 다시 올려 주세요."),
    COMMENT_NOT_FOUND(HttpStatus.NOT_FOUND, "댓글을 찾을 수 없습니다."),
    RECRUIT_FIELDS_REQUIRED(HttpStatus.BAD_REQUEST, "모집 게시글은 일시(meetAt, 현재 이후)와 모집 인원(maxParticipants)이 필요합니다."),
    NOT_RECRUIT_POST(HttpStatus.BAD_REQUEST, "모집(친구모집/품앗이) 게시글이 아닙니다."),
    RECRUIT_CLOSED(HttpStatus.CONFLICT, "모집이 마감되었습니다."),
    RECRUIT_FULL(HttpStatus.CONFLICT, "모집 인원이 가득 찼습니다."),
    ALREADY_PARTICIPATING(HttpStatus.CONFLICT, "이미 참여 신청한 모집입니다."),
    CANNOT_JOIN_OWN_POST(HttpStatus.BAD_REQUEST, "본인 게시글에는 참여 신청할 수 없습니다."),
    LIABILITY_AGREEMENT_REQUIRED(HttpStatus.BAD_REQUEST, "케어 품앗이는 면책 사항에 동의해야 이용할 수 있습니다."),
    NOT_PARTICIPATING(HttpStatus.NOT_FOUND, "참여 신청 내역이 없습니다."),
    MAX_PARTICIPANTS_TOO_SMALL(HttpStatus.BAD_REQUEST, "모집 인원은 현재 참여 인원보다 적을 수 없습니다."),
    INVALID_PARENT_COMMENT(HttpStatus.BAD_REQUEST, "답글은 같은 게시글의 최상위 댓글에만 달 수 있습니다."),

    // 공지
    NOTICE_NOT_FOUND(HttpStatus.NOT_FOUND, "공지를 찾을 수 없습니다."),

    // 신고·차단·관리자
    REPORT_NOT_FOUND(HttpStatus.NOT_FOUND, "신고 내역을 찾을 수 없습니다."),
    REPORT_TARGET_NOT_FOUND(HttpStatus.NOT_FOUND, "신고 대상을 찾을 수 없습니다."),
    ALREADY_REPORTED(HttpStatus.CONFLICT, "이미 신고한 대상입니다."),
    CANNOT_REPORT_SELF(HttpStatus.BAD_REQUEST, "본인은 신고할 수 없습니다."),
    REPORT_ALREADY_RESOLVED(HttpStatus.CONFLICT, "이미 처리된 신고입니다."),
    CANNOT_BLOCK_SELF(HttpStatus.BAD_REQUEST, "본인은 차단할 수 없습니다."),
    CANNOT_SUSPEND_ADMIN(HttpStatus.BAD_REQUEST, "관리자 계정은 이용정지할 수 없습니다."),

    // 마켓
    PRODUCT_NOT_FOUND(HttpStatus.NOT_FOUND, "상품을 찾을 수 없습니다."),
    PRODUCT_NOT_ON_SALE(HttpStatus.BAD_REQUEST, "판매 중인 상품이 아닙니다."),
    OUT_OF_STOCK(HttpStatus.CONFLICT, "재고가 부족합니다."),
    CART_ITEM_NOT_FOUND(HttpStatus.NOT_FOUND, "장바구니 항목을 찾을 수 없습니다."),
    ORDER_NOT_FOUND(HttpStatus.NOT_FOUND, "주문을 찾을 수 없습니다."),
    ORDERS_NOT_AVAILABLE(HttpStatus.FORBIDDEN, "지금은 앱에서 주문을 받지 않아요. 상품은 쿠팡에서 구매해 주세요."),
    ORDER_ITEMS_REQUIRED(HttpStatus.BAD_REQUEST, "items 또는 cartItemIds 중 하나만 지정해야 합니다."),
    INVALID_ORDER_STATUS(HttpStatus.CONFLICT, "현재 주문 상태에서는 처리할 수 없습니다."),
    PAYMENT_AMOUNT_MISMATCH(HttpStatus.BAD_REQUEST, "결제 금액이 주문 금액과 일치하지 않습니다."),
    PAYMENT_FAILED(HttpStatus.BAD_GATEWAY, "결제 승인에 실패했습니다."),
    PAYMENT_CANCEL_FAILED(HttpStatus.BAD_GATEWAY, "결제 취소에 실패했습니다.");

    private final HttpStatus status;
    private final String message;
}
