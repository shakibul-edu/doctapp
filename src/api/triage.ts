import { apiUrl } from '@/config/api';
import { loadTokens } from '@/storage/tokens';

export type TriageHistoryMessage = {
  role: 'user' | 'assistant';
  content: string;
};

export type TriageSpecialty = {
  id: string;
  title: string;
};

export type TriageAvailability = {
  chamber_id: string | number;
  start_at: string;
  end_at: string;
};

export type TriageDoctor = {
  id: string | number;
  name: string;
  availability: TriageAvailability[];
};

export type TriageResult = {
  urgent_care_advised: boolean;
  recommended_specialties: TriageSpecialty[];
  doctors: TriageDoctor[];
};

type TriageEvent =
  | { type: 'token'; text: string }
  | { type: 'done'; result: TriageResult }
  | { type: 'error'; message: string };

type TriageStreamOptions = {
  message: string;
  history: TriageHistoryMessage[];
  signal: AbortSignal;
  onToken: (text: string) => void;
  onDone: (result: TriageResult) => void;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isIdentifier(value: unknown): value is string | number {
  return typeof value === 'string' || typeof value === 'number';
}

function isTriageResult(value: unknown): value is TriageResult {
  if (!isRecord(value) || typeof value.urgent_care_advised !== 'boolean') return false;
  if (!Array.isArray(value.recommended_specialties) || !Array.isArray(value.doctors)) return false;
  const validSpecialties = value.recommended_specialties.every((item) =>
    isRecord(item) &&
    typeof item.id === 'string' &&
    typeof item.title === 'string',
  );
  const validDoctors = value.doctors.every((item) =>
    isRecord(item) &&
    isIdentifier(item.id) &&
    typeof item.name === 'string' &&
    Array.isArray(item.availability) &&
    item.availability.every((slot) =>
      isRecord(slot) &&
      isIdentifier(slot.chamber_id) &&
      typeof slot.start_at === 'string' &&
      typeof slot.end_at === 'string',
    ),
  );
  return validSpecialties && validDoctors;
}

export function createTriageSseParser(onEvent: (event: TriageEvent) => void) {
  let buffer = '';
  let eventName = '';
  let dataLines: string[] = [];

  const dispatch = () => {
    if (dataLines.length === 0) {
      eventName = '';
      return;
    }

    const name = eventName || 'message';
    const data = dataLines.join('\n');
    eventName = '';
    dataLines = [];

    let payload: unknown;
    try {
      payload = JSON.parse(data);
    } catch {
      return;
    }

    if (name === 'token' && isRecord(payload) && typeof payload.text === 'string') {
      onEvent({ type: 'token', text: payload.text });
    } else if (name === 'done' && isTriageResult(payload)) {
      onEvent({ type: 'done', result: payload });
    } else if (name === 'error' && isRecord(payload) && typeof payload.message === 'string') {
      onEvent({ type: 'error', message: payload.message });
    }
  };

  const processLine = (line: string) => {
    if (line.endsWith('\r')) line = line.slice(0, -1);
    if (line === '') {
      dispatch();
      return;
    }
    if (line.startsWith(':')) return;

    const separator = line.indexOf(':');
    const field = separator === -1 ? line : line.slice(0, separator);
    let value = separator === -1 ? '' : line.slice(separator + 1);
    if (value.startsWith(' ')) value = value.slice(1);
    if (field === 'event') eventName = value;
    if (field === 'data') dataLines.push(value);
  };

  return {
    push(chunk: string) {
      buffer += chunk;
      let newline = buffer.indexOf('\n');
      while (newline !== -1) {
        processLine(buffer.slice(0, newline));
        buffer = buffer.slice(newline + 1);
        newline = buffer.indexOf('\n');
      }
    },
    finish() {
      if (buffer.length > 0) processLine(buffer);
      buffer = '';
      dispatch();
    },
  };
}

function errorMessageFromResponse(body: string): string {
  if (body) {
    try {
      const payload: unknown = JSON.parse(body);
      if (isRecord(payload)) {
        if (typeof payload.message === 'string') return payload.message;
        if (typeof payload.detail === 'string') return payload.detail;
      }
    } catch {
      return body;
    }
    return body;
  }
  return 'Unable to get care guidance. Please try again.';
}

export async function streamTriageChat({
  message,
  history,
  signal,
  onToken,
  onDone,
}: TriageStreamOptions): Promise<void> {
  if (message.length > 2000) throw new Error('Your message is too long. Please keep it under 2,000 characters.');
  if (history.length > 10) throw new Error('Only the 10 most recent messages can be sent.');
  if (history.some((item) => item.content.length > 1500)) {
    throw new Error('A previous message is too long to continue this conversation.');
  }

  const tokens = await loadTokens();
  if (signal.aborted) throw new Error('The request was cancelled.');
  if (!tokens?.access) throw new Error('Your sign-in session has expired. Please sign in again.');

  const response = await fetch(apiUrl('/doctors/triage/chat/'), {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${tokens.access}`,
      'Content-Type': 'application/json',
      Accept: 'text/event-stream',
    },
    body: JSON.stringify({ message, history }),
    signal,
  });

  if (!response.ok) {
    throw new Error(errorMessageFromResponse(await response.text()));
  }
  if (!response.body) {
    throw new Error('The care guidance stream could not be opened. Please try again.');
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let receivedDone = false;
  const parser = createTriageSseParser((event) => {
    if (event.type === 'token') onToken(event.text);
    if (event.type === 'done') {
      receivedDone = true;
      onDone(event.result);
    }
    if (event.type === 'error') throw new Error(event.message || 'Unable to get care guidance. Please try again.');
  });

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      parser.push(decoder.decode(value, { stream: true }));
    }
    parser.push(decoder.decode());
    parser.finish();
    if (!receivedDone) {
      throw new Error('The care guidance response ended before it was complete. Please retry.');
    }
  } finally {
    reader.releaseLock();
  }
}
