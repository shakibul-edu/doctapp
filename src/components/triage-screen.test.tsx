import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';

import { streamTriageChat, type TriageResult } from '@/api/triage';
import TriageScreen from '@/app/(app)/triage';

jest.mock('@/api/triage', () => ({ streamTriageChat: jest.fn() }));
let mockFocusCleanup: (() => void) | undefined;
jest.mock('expo-router', () => ({
  Stack: { Screen: () => null },
  router: { push: jest.fn() },
  useFocusEffect: (callback: () => void | (() => void)) => {
    mockFocusCleanup = callback() ?? undefined;
  },
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));
jest.mock('@/constants/theme', () => ({
  Brand: { primary: '#0E7C72', danger: '#B42332' },
  Spacing: { two: 8, three: 16 },
}));
jest.mock('@/hooks/use-theme', () => ({
  useTheme: () => ({
    background: '#FFFFFF',
    backgroundElement: '#FFFFFF',
    backgroundSelected: '#E1EAE8',
    text: '#10201E',
    textSecondary: '#51625F',
  }),
}));

const mockedStream = jest.mocked(streamTriageChat);
const recommendations: TriageResult = {
  urgent_care_advised: true,
  recommended_specialties: [{ id: 'specialty-1', title: 'Cardiology' }],
  doctors: [{
    id: 'doctor-1',
    name: 'Dr Returned Name',
    availability: [{ chamber_id: 'chamber-7', start_at: '2026-02-01T04:00:00Z', end_at: '2026-02-01T05:00:00Z' }],
  }],
};

async function preparePatientMessage(message = 'I have a symptom') {
  await fireEvent.changeText(screen.getByLabelText('Describe your symptoms'), message);
  await fireEvent.press(screen.getByLabelText('Send symptom description'));
}

describe('TriageScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockFocusCleanup = undefined;
  });

  it('renders assistant text as tokens arrive', async () => {
    mockedStream.mockImplementation(async ({ onToken }) => {
      onToken('Please ');
      onToken('describe when it started.');
    });

    await render(<TriageScreen />);
    await preparePatientMessage();

    expect(await screen.findByText('Please describe when it started.')).toBeTruthy();
  }, 15000);

  it('renders completed specialty actions, returned availability, and the urgent warning', async () => {
    let complete: ((result: TriageResult) => void) | undefined;
    let finish: (() => void) | undefined;
    mockedStream.mockImplementation(({ onDone }) => new Promise<void>((resolve) => {
      complete = onDone;
      finish = resolve;
    }));

    await render(<TriageScreen />);
    await preparePatientMessage();
    expect(screen.queryByLabelText('Find Cardiology doctors')).toBeNull();

    await act(async () => {
      complete?.(recommendations);
      finish?.();
    });

    expect(await screen.findByLabelText('Find Cardiology doctors')).toBeTruthy();
    expect(screen.getByText('Dr Returned Name')).toBeTruthy();
    expect(screen.getByText(/Chamber chamber-7:/)).toBeTruthy();
    expect(screen.getByRole('alert')).toBeTruthy();
    expect(screen.getByText(/This chat is not a substitute for emergency care/)).toBeTruthy();
    expect(screen.getByText(/Call Bangladesh emergency services at 999/)).toBeTruthy();
    expect(screen.getByText(/nearest emergency department now/)).toBeTruthy();
  });

  it('opens doctor search with the selected specialty ready to apply', async () => {
    mockedStream.mockImplementation(async ({ onDone }) => onDone(recommendations));

    await render(<TriageScreen />);
    await preparePatientMessage();
    await fireEvent.press(await screen.findByLabelText('Find Cardiology doctors'));

    expect(router.push).toHaveBeenCalledWith({
      pathname: '/(app)/(tabs)/explore',
      params: {
        specialtyId: 'specialty-1',
        specialtyTitle: 'Cardiology',
        autoApplyFilter: 'true',
      },
    });
  });

  it('shows API errors and lets the patient retry', async () => {
    mockedStream
      .mockRejectedValueOnce(new Error('Service unavailable'))
      .mockImplementationOnce(async ({ onToken }) => onToken('Retried successfully'));

    await render(<TriageScreen />);
    await preparePatientMessage();

    expect(await screen.findByText('Service unavailable')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Retry' }));

    expect(await screen.findByText('Retried successfully')).toBeTruthy();
    expect(mockedStream).toHaveBeenCalledTimes(2);
  });

  it('aborts an active stream when a new chat session starts', async () => {
    let requestSignal: AbortSignal | undefined;
    mockedStream.mockImplementation(({ signal }) => new Promise<void>((_resolve, reject) => {
      requestSignal = signal;
      signal.addEventListener('abort', () => reject(new Error('aborted')), { once: true });
    }));

    await render(<TriageScreen />);
    await preparePatientMessage();
    await waitFor(() => expect(requestSignal).toBeDefined());
    await fireEvent.press(screen.getByLabelText('Start a new chat session'));

    expect(requestSignal?.aborted).toBe(true);
    expect(screen.getByText('How can we help you find care?')).toBeTruthy();
  });

  it('aborts the stream when the screen unmounts', async () => {
    let requestSignal: AbortSignal | undefined;
    mockedStream.mockImplementation(({ signal }) => new Promise<void>((_resolve, reject) => {
      requestSignal = signal;
      signal.addEventListener('abort', () => reject(new Error('aborted')), { once: true });
    }));

    const screenInstance = await render(<TriageScreen />);
    await preparePatientMessage();
    await waitFor(() => expect(requestSignal).toBeDefined());
    await screenInstance.unmount();

    expect(requestSignal?.aborted).toBe(true);
  });

  it('aborts an active stream and offers retry when leaving the screen', async () => {
    let requestSignal: AbortSignal | undefined;
    mockedStream.mockImplementation(({ signal }) => new Promise<void>((_resolve, reject) => {
      requestSignal = signal;
      signal.addEventListener('abort', () => reject(new Error('aborted')), { once: true });
    }));

    await render(<TriageScreen />);
    await preparePatientMessage();
    await waitFor(() => expect(requestSignal).toBeDefined());
    await act(async () => mockFocusCleanup?.());

    expect(requestSignal?.aborted).toBe(true);
    expect(await screen.findByText('The request was cancelled when you left the chat. Retry to continue.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Retry' })).toBeTruthy();
  });

  it('uses the existing doctor profile and booking routes', async () => {
    mockedStream.mockImplementation(async ({ onDone }) => onDone(recommendations));

    await render(<TriageScreen />);
    await preparePatientMessage();
    await fireEvent.press(await screen.findByLabelText("View Dr Returned Name's profile"));

    expect(router.push).toHaveBeenCalledWith({
      pathname: '/(app)/doctor/[id]',
      params: { id: 'doctor-1' },
    });

    await fireEvent.press(screen.getByLabelText('Start a new chat session'));
    mockedStream.mockImplementation(async ({ onDone }) => onDone(recommendations));
    await preparePatientMessage();
    await fireEvent.press(await screen.findByLabelText('Book an appointment with Dr Returned Name'));
    expect(router.push).toHaveBeenCalledWith({
      pathname: '/(app)/book/availability',
      params: { doctorId: 'doctor-1' },
    });
  });
});
