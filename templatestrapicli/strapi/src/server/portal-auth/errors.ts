export const ERROR_MESSAGES: Record<string, string> = {
  account_disabled: '账号已停用，请联系管理员',
  app_unauthorized: '未获该应用授权，请在统一门户开通',
  phone_missing: '未绑定手机号，请在统一门户补全',
  logto_user_mismatch: '登录身份与本地账号绑定不一致',
  access_denied: '您已取消登录',
  oauth2_failed: '登录失败，请重试',
};

const KNOWN_CODES = new Set(Object.keys(ERROR_MESSAGES));

export class PortalSsoError extends Error {
  code: string;
  detail: string | null;
  constructor(code: string, detail?: string) {
    const message = ERROR_MESSAGES[code] || detail || String(code);
    super(message);
    this.name = 'PortalSsoError';
    this.code = code;
    this.detail = detail || null;
  }
}

export function messageForErrorCode(code: unknown): string {
  const key = typeof code === 'string' ? code : '';
  if (KNOWN_CODES.has(key)) return ERROR_MESSAGES[key];
  return ERROR_MESSAGES.oauth2_failed;
}

export function isKnownErrorCode(code: unknown): boolean {
  return typeof code === 'string' && KNOWN_CODES.has(code);
}
