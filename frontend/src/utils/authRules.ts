export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// 서버 AuthDtos.PASSWORD_REGEX 와 같은 규칙
export const PASSWORD_REGEX = /^(?=.*[A-Za-z])(?=.*\d)\S{8,64}$/;
export const PASSWORD_RULE_TEXT = '영문과 숫자를 넣어 공백 없이 8~64자로 정해 주세요.';
