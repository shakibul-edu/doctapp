import { afterEach, describe, expect, it, jest } from '@jest/globals';

import { createTriageSseParser, streamTriageChat } from '@/api/triage';
import { loadTokens } from '@/storage/tokens';

jest.mock('@/config/api', () => ({ apiUrl: (path: string) => `https://api.test${path}` }));
jest.mock('@/storage/tokens', () => ({ loadTokens: jest.fn() }));

afterEach(() => {
  jest.restoreAllMocks();
});

describe('createTriageSseParser', () => {
  it('parses split CRLF frames and multiple events without depending on chunk boundaries', () => {
    const events: unknown[] = [];
    const parser = createTriageSseParser((event) => events.push(event));
    const chunks = [
      'event: tok',
      'en\r\ndata: {"text":"Hello"}\r',
      '\n\r\nevent: token\r\ndata: {"text":" there"}\r\n\r\n',
      'event: done\r\ndata: {"urgent_care_advised":false,"recommended_specialties":[{"id":"s1","title":"Cardiology"}],"doctors":[]}',
    ];

    chunks.forEach((chunk) => parser.push(chunk));
    parser.finish();

    expect(events).toEqual([
      { type: 'token', text: 'Hello' },
      { type: 'token', text: ' there' },
      {
        type: 'done',
        result: {
          urgent_care_advised: false,
          recommended_specialties: [{ id: 's1', title: 'Cardiology' }],
          doctors: [],
        },
      },
    ]);
  });

  it('ignores malformed and unknown events without breaking later frames', () => {
    const events: unknown[] = [];
    const parser = createTriageSseParser((event) => events.push(event));
    parser.push('event: token\ndata: not-json\n\n');
    parser.push('event: update\ndata: {"text":"ignored"}\n\n');
    parser.push('event: token\ndata: {"text":"still working"}\n\n');

    expect(events).toEqual([{ type: 'token', text: 'still working' }]);
  });

  it('passes server error events to the stream handler', () => {
    const onEvent = jest.fn();
    const parser = createTriageSseParser(onEvent);
    parser.push('event: error\ndata: {"message":"Service unavailable"}\n\n');

    expect(onEvent).toHaveBeenCalledWith({ type: 'error', message: 'Service unavailable' });
  });
});

describe('streamTriageChat', () => {
  it('sends the patient access token and keeps callback delivery tied to streamed events', async () => {
    jest.mocked(loadTokens).mockResolvedValue({ access: 'patient-access-token', refresh: 'refresh-token' });
    const reader = {
      read: jest.fn<() => Promise<unknown>>()
        .mockResolvedValueOnce({
          done: false,
          value: new TextEncoder().encode([
            'event: token',
            'data: {"text":"Finding care"}',
            '',
            'event: done',
            'data: {"urgent_care_advised":false,"recommended_specialties":[],"doctors":[]}',
            '',
            '',
          ].join('\n')),
        })
        .mockResolvedValueOnce({ done: true, value: undefined }),
      releaseLock: jest.fn(),
    };
    const fetchMock = jest.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      body: { getReader: () => reader },
    } as unknown as Response);
    const onToken = jest.fn();
    const onDone = jest.fn();

    await streamTriageChat({
      message: 'I need help finding care',
      history: [{ role: 'user', content: 'Earlier message' }],
      signal: new AbortController().signal,
      onToken,
      onDone,
    });

    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.test/doctors/triage/chat/',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({
          Authorization: 'Bearer patient-access-token',
          Accept: 'text/event-stream',
        }),
        body: JSON.stringify({
          message: 'I need help finding care',
          history: [{ role: 'user', content: 'Earlier message' }],
        }),
      }),
    );
    expect(onToken).toHaveBeenCalledWith('Finding care');
    expect(onDone).toHaveBeenCalledWith({
      urgent_care_advised: false,
      recommended_specialties: [],
      doctors: [],
    });
    expect(reader.releaseLock).toHaveBeenCalled();
  });
});
