import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { streamTriageChat, type TriageHistoryMessage, type TriageResult, type TriageSpecialty } from '@/api/triage';
import { Brand, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type ChatMessage = TriageHistoryMessage & {
  id: string;
  recommended_specialties?: TriageSpecialty[];
};

function formatDhakaDateTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('en-BD', {
    timeZone: 'Asia/Dhaka',
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

export default function TriageScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const [draft, setDraft] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [recommendations, setRecommendations] = useState<TriageResult | null>(null);
  const [urgent, setUrgent] = useState(false);
  const [sending, setSending] = useState(false);
  const [requestError, setRequestError] = useState('');
  const [retryPrompt, setRetryPrompt] = useState('');
  const controllerRef = useRef<AbortController | null>(null);
  const generationRef = useRef(0);
  const mountedRef = useRef(false);
  const sendingRef = useRef(false);
  const activePromptRef = useRef('');
  const messageSequenceRef = useRef(0);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      generationRef.current += 1;
      controllerRef.current?.abort();
      controllerRef.current = null;
    };
  }, []);

  useFocusEffect(useCallback(() => () => {
    const interruptedPrompt = sendingRef.current ? activePromptRef.current : '';
    generationRef.current += 1;
    controllerRef.current?.abort();
    controllerRef.current = null;
    sendingRef.current = false;
    activePromptRef.current = '';
    if (mountedRef.current) {
      setSending(false);
      if (interruptedPrompt) {
        setRequestError('The request was cancelled when you left the chat. Retry to continue.');
        setRetryPrompt(interruptedPrompt);
      }
    }
  }, []));

  const sendMessage = async (rawMessage: string, retry = false) => {
    const message = rawMessage.trim();
    if (!message || sendingRef.current) return;

    const generation = ++generationRef.current;
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    sendingRef.current = true;
    activePromptRef.current = message;
    setSending(true);
    setRequestError('');
    setRetryPrompt('');
    setRecommendations(null);
    if (!retry) setDraft('');

    const historyMessages = retry ? messages.slice(0, -2) : messages;
    const history = historyMessages.slice(-10).map(({ role, content }) => ({
      role,
      content: content.slice(-1500),
    }));
    messageSequenceRef.current += 1;
    const userId = `user-${messageSequenceRef.current}`;
    const assistantId = `assistant-${messageSequenceRef.current}`;
    setMessages([
      ...historyMessages,
      { id: userId, role: 'user', content: message },
      { id: assistantId, role: 'assistant', content: '' },
    ]);

    const isCurrent = () =>
      mountedRef.current &&
      generationRef.current === generation &&
      !controller.signal.aborted;

    try {
      await streamTriageChat({
        message,
        history,
        signal: controller.signal,
        onToken: (text) => {
          if (!isCurrent()) return;
          setMessages((current) => current.map((item) =>
            item.id === assistantId ? { ...item, content: item.content + text } : item,
          ));
        },
        onDone: (result) => {
          if (!isCurrent()) return;
          setRecommendations(result);
          setMessages((current) => current.map((item) =>
            item.id === assistantId
              ? { ...item, recommended_specialties: result.recommended_specialties }
              : item,
          ));
          if (result.urgent_care_advised) setUrgent(true);
        },
      });
    } catch (reason) {
      if (isCurrent()) {
        setRequestError(reason instanceof Error ? reason.message : 'Unable to get care guidance. Please try again.');
        setRetryPrompt(message);
      }
    } finally {
      if (isCurrent()) {
        controllerRef.current = null;
        sendingRef.current = false;
        activePromptRef.current = '';
        setSending(false);
      }
    }
  };

  const startNewSession = () => {
    generationRef.current += 1;
    controllerRef.current?.abort();
    controllerRef.current = null;
    sendingRef.current = false;
    activePromptRef.current = '';
    setSending(false);
    setDraft('');
    setMessages([]);
    setRecommendations(null);
    setUrgent(false);
    setRequestError('');
    setRetryPrompt('');
  };

  return (
    <KeyboardAvoidingView
      style={[styles.screen, { backgroundColor: theme.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={[styles.header, { borderBottomColor: theme.backgroundSelected }]}>
        <View style={styles.headerCopy}>
          <Text style={[styles.title, { color: theme.text }]}>Care navigation, not a diagnosis</Text>
          <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
            Share what you are experiencing to find appropriate care.
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Start a new chat session"
          onPress={startNewSession}
          style={[styles.newSessionButton, { borderColor: theme.backgroundSelected }]}>
          <Text style={[styles.newSessionText, { color: theme.text }]}>New chat</Text>
        </Pressable>
      </View>

      {urgent && (
        <View
          accessible
          accessibilityRole="alert"
          accessibilityLiveRegion="assertive"
          style={styles.urgentWarning}>
          <Text style={styles.urgentTitle}>Seek emergency care now</Text>
          <Text style={styles.urgentText}>
            This chat is not a substitute for emergency care. Call Bangladesh emergency services at 999 or go to the nearest emergency department now.
          </Text>
        </View>
      )}

      <ScrollView
        style={styles.messages}
        contentContainerStyle={styles.messageContent}
        keyboardShouldPersistTaps="handled">
        {messages.length === 0 ? (
          <View style={[styles.introCard, { backgroundColor: theme.backgroundElement, borderColor: theme.backgroundSelected }]}>
            <Text style={[styles.introTitle, { color: theme.text }]}>How can we help you find care?</Text>
            <Text style={[styles.messageCopy, { color: theme.textSecondary }]}>
              Describe what you are experiencing and we can help you navigate to appropriate care. This service does not diagnose or replace a clinician.
            </Text>
            <Text style={[styles.privacyNote, { color: theme.textSecondary }]}>
              Please do not include names, phone numbers, addresses, email addresses, or national ID numbers.
            </Text>
          </View>
        ) : messages.map((message) => (
          <View
            key={message.id}
            style={[
              styles.messageBubble,
              message.role === 'user'
                ? [styles.userBubble, { backgroundColor: Brand.primary }]
                : [styles.assistantBubble, { backgroundColor: theme.backgroundElement, borderColor: theme.backgroundSelected }],
            ]}>
            <Text style={[styles.messageRole, { color: message.role === 'user' ? '#fff' : theme.textSecondary }]}>
              {message.role === 'user' ? 'You' : 'Care guide'}
            </Text>
            <Text
              accessibilityLiveRegion={message.role === 'assistant' ? 'polite' : 'none'}
              style={[styles.messageCopy, { color: message.role === 'user' ? '#fff' : theme.text }]}>
              {message.content || (sending && message.role === 'assistant' ? 'Thinking…' : '')}
            </Text>
            {message.role === 'assistant' && message.recommended_specialties?.length ? (
              <View style={styles.specialtyActions}>
                {message.recommended_specialties.map((specialty) => (
                  <Pressable
                    key={specialty.id}
                    accessibilityRole="button"
                    accessibilityLabel={`Find ${specialty.title} doctors`}
                    onPress={() => router.push({
                      pathname: '/(app)/(tabs)/explore',
                      params: {
                        specialtyId: specialty.id,
                        specialtyTitle: specialty.title,
                        autoApplyFilter: 'true',
                      },
                    } as never)}
                    style={[styles.specialtyButton, { borderColor: theme.backgroundSelected }]}>
                    <Text style={styles.specialtyButtonText}>Find {specialty.title} doctors  ›</Text>
                  </Pressable>
                ))}
              </View>
            ) : null}
          </View>
        ))}

        {sending && (
          <View accessibilityLiveRegion="polite" style={styles.loadingRow}>
            <ActivityIndicator size="small" color={Brand.primary} />
            <Text style={[styles.loadingText, { color: theme.textSecondary }]}>Getting care guidance…</Text>
          </View>
        )}

        {requestError ? (
          <View style={styles.errorCard}>
            <Text accessibilityRole="alert" style={styles.errorText}>{requestError}</Text>
            {!!retryPrompt && (
              <Pressable
                accessibilityRole="button"
                onPress={() => void sendMessage(retryPrompt, true)}
                style={styles.retryButton}>
                <Text style={styles.retryText}>Retry</Text>
              </Pressable>
            )}
          </View>
        ) : null}

        {recommendations && (
          <View style={styles.recommendations}>
            {recommendations.doctors.length > 0 && (
              <View style={styles.recommendationSection}>
                <Text style={[styles.sectionTitle, { color: theme.text }]}>Doctors</Text>
                {recommendations.doctors.map((doctor) => (
                  <View
                    key={doctor.id}
                    style={[styles.recommendationCard, { backgroundColor: theme.backgroundElement, borderColor: theme.backgroundSelected }]}>
                    <Text style={[styles.doctorName, { color: theme.text }]}>{doctor.name}</Text>
                    {doctor.availability.length > 0 ? doctor.availability.map((slot, index) => (
                      <Text key={`${slot.chamber_id}-${slot.start_at}-${index}`} style={[styles.availability, { color: theme.textSecondary }]}>
                        Chamber {slot.chamber_id}: {formatDhakaDateTime(slot.start_at)} – {formatDhakaDateTime(slot.end_at)}
                      </Text>
                    )) : (
                      <Text style={[styles.availability, { color: theme.textSecondary }]}>No availability details were returned.</Text>
                    )}
                    <View style={styles.doctorActions}>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`View ${doctor.name}'s profile`}
                        onPress={() => router.push({ pathname: '/(app)/doctor/[id]', params: { id: String(doctor.id) } } as never)}
                        style={styles.profileButton}>
                        <Text style={styles.profileButtonText}>View profile</Text>
                      </Pressable>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Book an appointment with ${doctor.name}`}
                        onPress={() => router.push({ pathname: '/(app)/book/availability', params: { doctorId: String(doctor.id) } } as never)}
                        style={[styles.bookButton, { borderColor: Brand.primary }]}>
                        <Text style={styles.bookButtonText}>Book</Text>
                      </Pressable>
                    </View>
                  </View>
                ))}
              </View>
            )}
          </View>
        )}
      </ScrollView>

      <View style={[styles.composer, { paddingBottom: Math.max(insets.bottom, Spacing.two), borderTopColor: theme.backgroundSelected }]}>
        <Text style={[styles.privacyCaption, { color: theme.textSecondary }]}>
          Avoid sharing personal identifying information.
        </Text>
        <View style={styles.composerRow}>
          <TextInput
            accessibilityLabel="Describe your symptoms"
            value={draft}
            onChangeText={setDraft}
            onSubmitEditing={() => void sendMessage(draft)}
            placeholder="Describe what you are experiencing"
            placeholderTextColor={theme.textSecondary}
            maxLength={2000}
            multiline
            blurOnSubmit
            returnKeyType="send"
            editable={!sending}
            style={[styles.input, { color: theme.text, backgroundColor: theme.backgroundElement, borderColor: theme.backgroundSelected }]}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Send symptom description"
            disabled={sending || !draft.trim()}
            onPress={() => void sendMessage(draft)}
            style={[styles.sendButton, (sending || !draft.trim()) && styles.disabledButton]}>
            {sending ? <ActivityIndicator color="#fff" /> : <Text style={styles.sendText}>Send</Text>}
          </Pressable>
        </View>
        <Text style={[styles.characterCount, { color: theme.textSecondary }]}>{draft.length}/2,000</Text>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, padding: Spacing.three, borderBottomWidth: 1 },
  headerCopy: { flex: 1, gap: 3 },
  title: { fontSize: 20, fontWeight: '800' },
  subtitle: { fontSize: 13 },
  newSessionButton: { minHeight: 40, justifyContent: 'center', borderWidth: 1, borderRadius: 12, paddingHorizontal: 12 },
  newSessionText: { fontSize: 13, fontWeight: '700' },
  urgentWarning: { marginHorizontal: Spacing.three, marginTop: Spacing.two, padding: Spacing.three, gap: 6, backgroundColor: '#FFF0F0', borderColor: Brand.danger, borderWidth: 2, borderRadius: 14 },
  urgentTitle: { color: '#861B24', fontSize: 17, fontWeight: '800' },
  urgentText: { color: '#5D141B', fontSize: 14, lineHeight: 21 },
  messages: { flex: 1 },
  messageContent: { flexGrow: 1, width: '100%', maxWidth: 800, alignSelf: 'center', padding: Spacing.three, gap: Spacing.two },
  introCard: { borderWidth: 1, borderRadius: 18, padding: Spacing.three, gap: Spacing.two },
  introTitle: { fontSize: 17, fontWeight: '700' },
  privacyNote: { fontSize: 13, lineHeight: 19, fontWeight: '600' },
  messageBubble: { maxWidth: '90%', borderRadius: 16, padding: 14, gap: 5 },
  userBubble: { alignSelf: 'flex-end', borderBottomRightRadius: 5 },
  assistantBubble: { alignSelf: 'flex-start', borderWidth: 1, borderBottomLeftRadius: 5 },
  messageRole: { fontSize: 12, fontWeight: '700' },
  messageCopy: { fontSize: 14, lineHeight: 21 },
  specialtyActions: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two, marginTop: Spacing.one },
  specialtyButton: { borderWidth: 1, borderRadius: 18, paddingHorizontal: 12, paddingVertical: 9 },
  specialtyButtonText: { color: Brand.primary, fontSize: 13, fontWeight: '700' },
  loadingRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8 },
  loadingText: { fontSize: 13 },
  errorCard: { alignItems: 'flex-start', gap: 10, padding: Spacing.three, backgroundColor: '#FFF0F0', borderRadius: 14, borderWidth: 1, borderColor: '#F3B7BC' },
  errorText: { color: '#861B24', fontSize: 14, lineHeight: 20 },
  retryButton: { minHeight: 40, justifyContent: 'center', paddingHorizontal: 18, borderRadius: 12, backgroundColor: Brand.danger },
  retryText: { color: '#fff', fontWeight: '700' },
  recommendations: { gap: Spacing.three, paddingTop: Spacing.two },
  recommendationSection: { gap: Spacing.two },
  sectionTitle: { fontSize: 17, fontWeight: '800' },
  recommendationCard: { gap: 8, padding: Spacing.three, borderWidth: 1, borderRadius: 16 },
  doctorName: { fontSize: 16, fontWeight: '700' },
  availability: { fontSize: 13, lineHeight: 19 },
  doctorActions: { flexDirection: 'row', gap: Spacing.two, marginTop: 4 },
  profileButton: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: Brand.primary },
  profileButtonText: { color: '#fff', fontSize: 13, fontWeight: '700' },
  bookButton: { minWidth: 82, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 12, borderWidth: 1 },
  bookButtonText: { color: Brand.primary, fontSize: 13, fontWeight: '700' },
  composer: { paddingHorizontal: Spacing.three, paddingTop: Spacing.two, borderTopWidth: 1, gap: 6 },
  privacyCaption: { fontSize: 11 },
  composerRow: { flexDirection: 'row', alignItems: 'flex-end', gap: Spacing.two },
  input: { flex: 1, minHeight: 48, maxHeight: 120, borderWidth: 1, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14 },
  sendButton: { minWidth: 68, height: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 14, backgroundColor: Brand.primary },
  sendText: { color: '#fff', fontSize: 14, fontWeight: '700' },
  disabledButton: { opacity: 0.5 },
  characterCount: { alignSelf: 'flex-end', fontSize: 11 },
});
