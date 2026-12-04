export const OPENBOT_EMAIL_CHANNEL = 'openbot:analyze-email';
export const OPENBOT_EMAIL_BODY_LIMIT = 12_000;
export const OPENBOT_EMAIL_HEADER_LIMIT = 512;

export type OpenBotEmailRequest = {
  accountId: string;
  messageId: string;
  subject: string;
  from: string;
  date: string;
  body: string;
  truncated: boolean;
};

export type OpenBotEmailResult = 'queued' | 'unavailable' | 'unconfirmed';
