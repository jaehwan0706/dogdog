package com.dangsanchaek.moderation.domain;

public enum ReportReason {
    /** 스팸·광고 */
    SPAM,
    /** 욕설·비방·혐오 */
    ABUSE,
    /** 음란물·선정적 내용 */
    SEXUAL,
    /** 사기·거래 유도 */
    FRAUD,
    /** 기타 (detail 에 사유) */
    ETC,
    /** 시설: 폐업·이전 */
    CLOSED,
    /** 시설: 전화·운영시간·동반 조건 등이 다름 */
    WRONG_INFO;

    /** 시설은 시설용 사유로만, 글·댓글·사용자는 그 밖의 사유로만 신고할 수 있다 (ETC 는 모두) */
    public boolean fits(ReportTargetType target) {
        boolean facilityReason = this == CLOSED || this == WRONG_INFO;
        return this == ETC || facilityReason == (target == ReportTargetType.FACILITY);
    }
}
