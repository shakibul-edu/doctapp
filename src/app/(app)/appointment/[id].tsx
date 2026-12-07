import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { domainApi } from '@/api/domain';
import { Brand } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { Appointment, Chamber, Doctor } from '@/types/domain';
import { StatusBadge } from '@/components/status-badge';
import { useAuth } from '@/context/auth';
import { errorMessage, formatFee, formatLocalDate, formatLocalTime, roleName } from '@/utils/domain';

export default function AppointmentDetailScreen() {
  const theme = useTheme();
  const { user } = useAuth();
  const role = roleName(user?.role ?? '');
  const { id, justBooked } = useLocalSearchParams<{ id: string; justBooked?: string }>();
  const [appointment, setAppointment] = useState<Appointment | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [reason, setReason] = useState('');
  const [cancelling, setCancelling] = useState(false);

  const load = async (isRefresh = false) => {
    if (!id) return;
    isRefresh ? setRefreshing(true) : setLoading(true);
    setError('');
    try { setAppointment(await domainApi.appointment(id)); }
    catch (reasonValue) { setError(errorMessage(reasonValue, 'Unable to load appointment.')); }
    finally { setLoading(false); setRefreshing(false); }
  };
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { void load(); }, [id]);

  const cancel = () => {
    if (!appointment || !id) return;
    if (!reason.trim()) {
      Alert.alert('Cancellation reason required', 'Please explain why you need to cancel.');
      return;
    }
    Alert.alert('Cancel appointment?', 'This action cannot be undone.', [
      { text: 'Keep appointment', style: 'cancel' },
      { text: 'Cancel appointment', style: 'destructive', onPress: async () => {
        setCancelling(true);
        try {
          setAppointment(await domainApi.cancelAppointment(id, reason.trim()));
        } catch (reasonValue) {
          Alert.alert('Cancellation failed', errorMessage(reasonValue, 'The appointment could not be cancelled.'));
        } finally { setCancelling(false); }
      } },
    ]);
  };

  if (loading) return <View style={styles.center}><Text>Loading appointment...</Text></View>;
  if (!appointment) return <View style={styles.center}><Text style={styles.error}>{error || 'Appointment not found.'}</Text></View>;
  const doctor = typeof appointment.doctor === 'object' ? appointment.doctor as Doctor : null;
  const chamber = typeof appointment.chamber === 'object' ? appointment.chamber as Chamber : null;
  const status = String(appointment.status).toUpperCase();
  const canCancel = appointment.can_cancel !== false && (status === 'PENDING' || status === 'CONFIRMED');
  const patientProfileId = typeof appointment.patient === 'object'
    ? String(appointment.patient.id)
    : appointment.patient;
  const canOpenReports = (role === 'doctor' || role === 'assistant') && Boolean(patientProfileId);
  return (
    <>
      <Stack.Screen options={{ title: 'Appointment details' }} />
      <ScrollView style={{ backgroundColor: theme.background }} contentContainerStyle={styles.container} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void load(true)} tintColor={Brand.primary} />}>
        {justBooked === 'true' ? (
          <View style={styles.successCard}>
            <View style={styles.successIcon}><Text style={styles.checkmark}>✓</Text></View>
            <Text style={styles.successTitle}>Appointment booked</Text>
            <Text style={styles.successText}>Your appointment request has been sent.</Text>
          </View>
        ) : null}
        <View style={[styles.detailsCard, { backgroundColor: theme.backgroundElement, borderColor: theme.backgroundSelected }]}>
          <View style={styles.header}><Text style={[styles.title, { color: theme.text }]}>{doctor?.professional_name || 'Doctor'}</Text><StatusBadge status={status} /></View>
          <Text style={[styles.label, { color: theme.textSecondary }]}>Chamber</Text><Text style={[styles.value, { color: theme.text }]}>{chamber?.chamber_name || chamber?.address || 'Chamber'}</Text>
          <Text style={[styles.label, { color: theme.textSecondary }]}>Date</Text><Text style={[styles.value, { color: theme.text }]}>{formatLocalDate(appointment.start_at)}</Text>
          <Text style={[styles.label, { color: theme.textSecondary }]}>Time</Text><Text style={[styles.value, { color: theme.text }]}>{formatLocalTime(appointment.start_at)} (device local timezone)</Text>
          <Text style={[styles.label, { color: theme.textSecondary }]}>Duration</Text><Text style={[styles.value, { color: theme.text }]}>{appointment.duration_minutes ? `${appointment.duration_minutes} minutes` : 'Not listed'}</Text>
          <Text style={[styles.label, { color: theme.textSecondary }]}>Fee snapshot</Text><Text style={[styles.value, { color: theme.text }]}>{formatFee(appointment.fee_snapshot ?? appointment.consultation_fee)}</Text>
          <Text style={[styles.label, { color: theme.textSecondary }]}>Notes</Text><Text style={[styles.value, { color: theme.text }]}>{appointment.patient_notes || 'No notes'}</Text>
        </View>
        {canCancel && (
          <View style={styles.cancelSection}>
            <Text style={[styles.label, { color: theme.text }]}>Cancellation reason</Text>
            <TextInput value={reason} onChangeText={setReason} placeholder="Required reason" placeholderTextColor={theme.textSecondary} style={[styles.reason, { backgroundColor: theme.backgroundElement, borderColor: theme.backgroundSelected, color: theme.text }]} />
            <Pressable disabled={cancelling} accessibilityRole="button" style={[styles.cancelButton, cancelling && styles.disabled]} onPress={cancel}>
              <Text style={styles.cancelText}>{cancelling ? 'Cancelling...' : 'Cancel appointment'}</Text>
            </Pressable>
          </View>
        )}
        {appointment.cancellation_reason && <><Text style={[styles.label, { color: theme.textSecondary }]}>Cancellation reason</Text><Text style={[styles.value, { color: theme.text }]}>{appointment.cancellation_reason}</Text></>}
        {canOpenReports && (
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push({
              pathname: '/(app)/medical-reports' as never,
              params: { patientProfileId },
            })}
            style={styles.viewAppointments}>
            <Text style={styles.viewAppointmentsText}>View patient medical reports</Text>
          </Pressable>
        )}
        {justBooked === 'true' ? (
          <Pressable style={styles.viewAppointments} onPress={() => router.replace('/(app)/appointment' as never)}>
            <Text style={styles.viewAppointmentsText}>View my appointments</Text>
          </Pressable>
        ) : null}
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, padding: 20, gap: 12 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 6, gap: 8 },
  detailsCard: { borderWidth: 1, borderRadius: 16, padding: 16, gap: 5 },
  title: { flex: 1, fontSize: 20, fontWeight: '700' },
  label: { fontSize: 12, marginTop: 8 },
  value: { fontSize: 15, fontWeight: '600' },
  cancelSection: { marginTop: 16, gap: 8 },
  reason: { minHeight: 48, borderWidth: 1, borderRadius: 14, paddingHorizontal: 12 },
  cancelButton: { minHeight: 52, borderRadius: 14, backgroundColor: Brand.danger, alignItems: 'center', justifyContent: 'center' },
  disabled: { opacity: 0.55 },
  cancelText: { color: '#fff', fontWeight: '800' },
  error: { color: Brand.danger },
  successCard: { alignItems: 'center', gap: 8, paddingVertical: 18 },
  successIcon: { width: 68, height: 68, borderRadius: 34, backgroundColor: Brand.primary, alignItems: 'center', justifyContent: 'center' },
  checkmark: { color: '#fff', fontSize: 40, fontWeight: '700' },
  successTitle: { color: Brand.primaryDark, fontSize: 22, fontWeight: '700' },
  successText: { color: '#51625F', fontSize: 13 },
  viewAppointments: { minHeight: 52, borderRadius: 14, backgroundColor: Brand.primary, alignItems: 'center', justifyContent: 'center' },
  viewAppointmentsText: { color: '#fff', fontSize: 15, fontWeight: '700' },
});
