import DOMPurify from 'dompurify';
import { ipcRenderer } from 'electron';
import React, { useEffect, useRef, useState } from 'react';
import { Message, localized } from 'mailspring-exports';
import {
  OPENBOT_EMAIL_BODY_LIMIT,
  OPENBOT_EMAIL_CHANNEL,
  OPENBOT_EMAIL_HEADER_LIMIT,
  OpenBotEmailRequest,
  OpenBotEmailResult,
} from '../../../src/openbot-email';
import { bodyText } from '../../views/lib/bridge/content';

type ButtonState = 'idle' | 'sending' | OpenBotEmailResult;

export default function OpenBotEmailButton({ message }: { message: Message }) {
  const [state, setState] = useState<ButtonState>('idle');
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const send = async () => {
    const { accountId, id, subject, from = [], date, body, plaintext } = message;
    if (state === 'sending' || state === 'queued' || typeof body !== 'string') return;
    setState('sending');

    let result: OpenBotEmailResult = 'unconfirmed';
    try {
      // Bound parsing work and remove resource attributes before converting the HTML to text.
      const input = body.slice(0, 100_000);
      const safeBody = plaintext
        ? input
        : DOMPurify.sanitize(input, {
            ALLOWED_ATTR: ['class', 'id', 'type'],
            ALLOW_ARIA_ATTR: false,
            ALLOW_DATA_ATTR: false,
            FORBID_TAGS: [
              'audio',
              'base',
              'iframe',
              'img',
              'link',
              'meta',
              'source',
              'style',
              'video',
            ],
          });
      const text = bodyText(safeBody, { plaintext, includeQuoted: false });
      const request: OpenBotEmailRequest = {
        accountId,
        messageId: id,
        subject: (subject || '').slice(0, OPENBOT_EMAIL_HEADER_LIMIT),
        from: (from[0]?.email || '').slice(0, OPENBOT_EMAIL_HEADER_LIMIT),
        date: date && Number.isFinite(date.getTime()) ? date.toISOString() : '',
        body: text.slice(0, OPENBOT_EMAIL_BODY_LIMIT),
        truncated: input.length < body.length || text.length > OPENBOT_EMAIL_BODY_LIMIT,
      };
      result = await ipcRenderer.invoke(OPENBOT_EMAIL_CHANNEL, request);
    } catch {
      // No receipt arrived. A retry uses the same OpenBot request key.
    } finally {
      if (mounted.current) setState(result);
    }
  };

  const ready = typeof message.body === 'string';
  const label = {
    idle: localized('Ask Email'),
    sending: localized('Sending…'),
    queued: localized('Received by OpenBot'),
    unavailable: localized('Email agent unavailable'),
    unconfirmed: localized('Retry OpenBot'),
  }[state];
  const status = {
    idle: ready
      ? localized('Analyze this message in OpenBot')
      : localized('Waiting for the message body'),
    sending: localized('Sending to OpenBot…'),
    queued: localized('Received by OpenBot'),
    unavailable: localized('Open OpenBot and enable Local scripts for the Email agent.'),
    unconfirmed: localized('OpenBot did not confirm receipt. Try again.'),
  }[state];

  return (
    <button
      type="button"
      className="btn btn-default openbot-email-action"
      aria-label={label}
      aria-busy={state === 'sending'}
      title={status}
      disabled={!ready || state === 'sending' || state === 'queued'}
      onClick={send}
    >
      {label}
      <span className="sr-only" role="status">
        {state !== 'idle' && status}
      </span>
    </button>
  );
}
