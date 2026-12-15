import { Image } from 'expo-image';
import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { domainApi } from '@/api/domain';
import { DoctorCard } from '@/components/doctor-card';
import { Brand, BottomTabInset, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/auth';
import { useDoctorList } from '@/hooks/use-doctor-list';
import { useFilterOptions } from '@/hooks/use-filter-options';
import { useTheme } from '@/hooks/use-theme';
import { mediaUrl } from '@/config/api';
import type { Appointment, Doctor } from '@/types/domain';
import { errorMessage, formatFee, formatLocalDate, formatLocalTime, roleName } from '@/utils/domain';

export default function HomeScreen() {
  const { user } = useAuth();
  return roleName(user?.role ?? '') === 'doctor' || roleName(user?.role ?? '') === 'assistant'
    ? <DoctorDashboard />
    : <PatientHome />;
}

function PatientHome() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const [search, setSearch] = useState('');
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [appointmentError, setAppointmentError] = useState('');
  const [appointmentsLoading, setAppointmentsLoading] = useState(true);
  const filters = useFilterOptions();
  const doctorFilters = useMemo(() => ({}), []);
  const doctors = useDoctorList(doctorFilters);
  const firstName = user?.first_name?.trim();
  const profileImage = mediaUrl(user?.profile_image ?? null);

  const loadAppointments = async () => {
    setAppointmentError('');
    try {
      const response = await domainApi.appointments();
      const items = Array.isArray(response) ? response : response.results;
      setAppointments(items
        .filter((appointment) => {
          const status = String(appointment.status).toUpperCase();
          return (status === 'PENDING' || status === 'CONFIRMED') &&
            new Date(appointment.start_at).getTime() >= Date.now();
        })
        .sort((a, b) => new Date(a.start_at).getTime() - new Date(b.start_at).getTime()));
    } catch (reason) {
      setAppointmentError(errorMessage(reason, 'Unable to load your appointments.'));
    } finally {
      setAppointmentsLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      setAppointments([]);
      if (user) {
        setAppointmentsLoading(true);
        void loadAppointments();
      } else {
        setAppointmentsLoading(false);
      }
    }, 0);
    return () => clearTimeout(timer);
  }, [user]);

  const featuredDoctors = doctors.doctors.slice(0, 3);
  const specialtyOptions = filters.options.specialties.slice(0, 8);
  const showTriageButton = Boolean(user && roleName(user.role) === 'patient');
  const upcoming = appointments[0];
  const upcomingDoctor = typeof upcoming?.doctor === 'object' ? upcoming.doctor : null;
  const upcomingChamber = typeof upcoming?.chamber === 'object' ? upcoming.chamber : null;

  const searchDoctors = (value = search) => {
    router.push({
      pathname: '/(app)/(tabs)/explore',
      params: value.trim() ? { search: value.trim() } : {},
    } as never);
  };

  const openDoctor = (doctor: Doctor) => {
    router.push({ pathname: '/(app)/doctor/[id]', params: { id: doctor.id } } as never);
  };

  return (
    <View style={[styles.screen, { backgroundColor: theme.background }]}>
      <ScrollView
        style={styles.screen}
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: insets.top + Spacing.three,
            paddingBottom:
              Math.max(insets.bottom, 16) +
              BottomTabInset +
              (showTriageButton ? 80 : 0),
          },
        ]}
        refreshControl={
          <RefreshControl
            refreshing={doctors.refreshing}
            onRefresh={() => {
              doctors.refresh();
              if (user) void loadAppointments();
            }}
            tintColor={Brand.primary}
          />
        }>
      <View style={styles.header}>
        <View style={styles.headerTitle}>
          <Text style={[styles.eyebrow, { color: theme.textSecondary }]}>
            {firstName ? `Good to see you, ${firstName}` : 'Your health, made simpler'}
          </Text>
          <Text style={[styles.title, { color: theme.text }]}>Find your doctor</Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={user ? 'Open profile' : 'Sign in'}
          onPress={() => router.push('/(app)/(tabs)/profile')}>
          <Image
            source={profileImage ? { uri: profileImage } : require('@/assets/images/icon.png')}
            style={styles.avatar}
            contentFit="cover"
          />
        </Pressable>
      </View>

      <View style={[styles.searchBox, { backgroundColor: theme.backgroundElement, borderColor: theme.backgroundSelected }]}>
        <TextInput
          value={search}
          onChangeText={setSearch}
          onSubmitEditing={() => searchDoctors()}
          returnKeyType="search"
          accessibilityLabel="Search doctors"
          placeholder="Doctor, hospital or specialty"
          placeholderTextColor={theme.textSecondary}
          style={[styles.searchInput, { color: theme.text }]}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Search doctors"
          onPress={() => searchDoctors()}
          style={styles.searchAction}>
          <Text style={styles.searchActionText}>Search</Text>
        </Pressable>
      </View>

      {specialtyOptions.length > 0 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
          {specialtyOptions.map((item) => (
            <Pressable
              key={item.id}
              onPress={() => router.push({
                pathname: '/(app)/(tabs)/explore',
                params: { specialty: item.id, specialtyName: item.name },
              } as never)}
              style={[styles.chip, { backgroundColor: theme.backgroundElement, borderColor: theme.backgroundSelected }]}>
              <Text style={[styles.chipText, { color: theme.text }]}>{item.name}</Text>
            </Pressable>
          ))}
          {filters.loading && <ActivityIndicator color={Brand.primary} />}
        </ScrollView>
      )}

      <View style={styles.sectionHeading}>
        <Text style={[styles.sectionTitle, { color: theme.text }]}>Upcoming appointment</Text>
        <Pressable onPress={() => router.push('/(app)/appointment' as never)}>
          <Text style={styles.textLink}>See all</Text>
        </Pressable>
      </View>
      {appointmentsLoading ? (
        <View style={[styles.upcomingCard, styles.loadingCard]}>
          <ActivityIndicator color={Brand.primary} />
          <Text style={styles.upcomingSubtitle}>Loading appointments...</Text>
        </View>
      ) : upcoming ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push({ pathname: '/(app)/appointment/[id]', params: { id: upcoming.id } } as never)}
          style={styles.upcomingCard}>
          <Text style={styles.upcomingSubtitle}>Next visit · {formatLocalDate(upcoming.start_at)}</Text>
          <Text style={styles.upcomingName}>{upcomingDoctor?.professional_name || 'Doctor appointment'}</Text>
          <Text style={styles.upcomingSubtitle}>
            {formatLocalTime(upcoming.start_at)} · {upcomingChamber?.chamber_name || upcomingChamber?.address || 'Chamber'}
          </Text>
        </Pressable>
      ) : (
        <View style={[styles.emptyCard, { backgroundColor: theme.backgroundElement, borderColor: theme.backgroundSelected }]}>
          <Text style={[styles.emptyTitle, { color: theme.text }]}>
            {appointmentError ? 'Appointments unavailable' : 'No upcoming appointments'}
          </Text>
          <Text style={[styles.emptyCopy, { color: theme.textSecondary }]}>
            {appointmentError || 'Book a visit with a doctor when you are ready.'}
          </Text>
          {appointmentError ? (
            <Pressable onPress={() => void loadAppointments()}><Text style={styles.textLink}>Try again</Text></Pressable>
          ) : null}
        </View>
      )}

      <View style={styles.sectionHeading}>
        <Text style={[styles.sectionTitle, { color: theme.text }]}>Browse by</Text>
      </View>
      <View style={styles.browseRow}>
        <BrowseTile label="Specialty" detail="Find a specialist" onPress={() => searchDoctors('')} />
        <BrowseTile label="Hospital" detail="Care near you" onPress={() => router.push('/(app)/hospitals' as never)} />
        <BrowseTile label="Appointments" detail="Your visits" onPress={() => router.push('/(app)/appointment' as never)} />
      </View>

      <View style={styles.sectionHeading}>
        <Text style={[styles.sectionTitle, { color: theme.text }]}>Top doctors</Text>
        <Pressable onPress={() => searchDoctors('')}>
          <Text style={styles.textLink}>View all</Text>
        </Pressable>
      </View>
      {doctors.error && doctors.doctors.length === 0 ? (
        <View style={[styles.emptyCard, { backgroundColor: theme.backgroundElement, borderColor: theme.backgroundSelected }]}>
          <Text style={[styles.emptyCopy, { color: theme.textSecondary }]}>{doctors.error}</Text>
          <Pressable onPress={doctors.retry}><Text style={styles.textLink}>Retry</Text></Pressable>
        </View>
      ) : doctors.loading && doctors.doctors.length === 0 ? (
        <View style={styles.loadingDoctors}><ActivityIndicator color={Brand.primary} /><Text style={{ color: theme.textSecondary }}>Finding doctors...</Text></View>
      ) : featuredDoctors.length ? (
        featuredDoctors.map((doctor) => (
          <DoctorCard key={doctor.id} doctor={doctor} onPress={openDoctor} />
        ))
      ) : (
        <Text style={[styles.emptyCopy, { color: theme.textSecondary }]}>No doctors are available right now.</Text>
      )}
      </ScrollView>
      {showTriageButton && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Open AI care guide"
          accessibilityHint="Describe your symptoms to find appropriate care"
          onPress={() => router.push('/(app)/triage' as never)}
          style={({ pressed }) => [
            styles.triageFab,
            {
              bottom: Math.max(insets.bottom, 16) + BottomTabInset + 12,
            },
            pressed && styles.triageFabPressed,
          ]}>
          <SymbolView
            name={{ ios: 'sparkles', android: 'auto_awesome', web: 'auto_awesome' }}
            size={20}
            tintColor="#fff"
          />
          <Text style={styles.triageFabText}>AI care guide</Text>
        </Pressable>
      )}
    </View>
  );
}

function BrowseTile({ label, detail, onPress }: { label: string; detail: string; onPress: () => void }) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={[styles.browseTile, { backgroundColor: theme.backgroundElement, borderColor: theme.backgroundSelected }]}>
      <Text style={[styles.browseLabel, { color: theme.text }]}>{label}</Text>
      <Text style={[styles.browseDetail, { color: theme.textSecondary }]}>{detail}</Text>
    </Pressable>
  );
}

function DoctorDashboard() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [now, setNow] = useState(0);

  const load = async (refresh = false) => {
    if (refresh) setRefreshing(true);
    else setLoading(true);
    setError('');
    try {
      const response = await domainApi.appointments();
      setAppointments(Array.isArray(response) ? response : response.results);
    } catch (reason) {
      setError(errorMessage(reason, 'Unable to load your appointments.'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => { void load(); }, 0);
    return () => clearTimeout(timer);
  }, [user?.id]);
  useEffect(() => {
    const timer = setTimeout(() => setNow(Date.now()), 0);
    return () => clearTimeout(timer);
  }, []);

  const todayCount = useMemo(() => appointments.filter((appointment) => {
    const date = new Date(appointment.start_at);
    const today = new Date();
    return date.getFullYear() === today.getFullYear() &&
      date.getMonth() === today.getMonth() &&
      date.getDate() === today.getDate();
  }).length, [appointments]);
  const pendingCount = appointments.filter((item) => String(item.status).toUpperCase() === 'PENDING').length;
  const doneCount = appointments.filter((item) => String(item.status).toUpperCase() === 'COMPLETED').length;
  const queue = appointments
    .filter((appointment) =>
      new Date(appointment.start_at).getTime() >= now &&
      ['PENDING', 'CONFIRMED'].includes(String(appointment.status).toUpperCase()),
    )
    .sort((a, b) => new Date(a.start_at).getTime() - new Date(b.start_at).getTime());
  const earnings = appointments
    .filter((item) => String(item.status).toUpperCase() === 'COMPLETED')
    .reduce((total, item) => total + Number(item.fee_snapshot ?? item.consultation_fee ?? 0), 0);

  return (
    <ScrollView
      style={[styles.screen, { backgroundColor: theme.background }]}
      contentContainerStyle={[styles.content, { paddingTop: insets.top + Spacing.three, paddingBottom: Math.max(insets.bottom, 16) + BottomTabInset }]}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void load(true)} tintColor={Brand.primary} />}>
      <View style={styles.header}>
        <View style={styles.headerTitle}>
          <Text style={[styles.eyebrow, { color: theme.textSecondary }]}>Welcome back</Text>
          <Text style={[styles.title, { color: theme.text }]}>{user?.first_name || 'Doctor'}{user?.last_name ? ` ${user.last_name}` : ''}</Text>
        </View>
        <Pressable onPress={() => router.push('/(app)/(tabs)/profile')}>
          <Image
            source={user?.profile_image ? { uri: mediaUrl(user.profile_image) ?? undefined } : require('@/assets/images/icon.png')}
            style={styles.avatar}
            contentFit="cover"
          />
        </Pressable>
      </View>

      <Pressable
        accessibilityRole="button"
        onPress={() => router.push('/(app)/schedules' as never)}
        style={styles.scheduleBanner}>
        <View style={styles.bannerCopy}>
          <Text style={styles.bannerTitle}>Manage your availability</Text>
          <Text style={styles.bannerSubtitle}>Keep your schedule up to date for patients.</Text>
        </View>
        <Text style={styles.bannerAction}>Open</Text>
      </Pressable>

      <View style={styles.metricsGrid}>
        <MetricTile label="Today" value={loading ? '—' : String(todayCount)} />
        <MetricTile label="Pending" value={loading ? '—' : String(pendingCount)} />
        <MetricTile label="Completed" value={loading ? '—' : String(doneCount)} />
        <MetricTile label="Completed fees" value={loading ? '—' : formatFee(earnings)} />
      </View>

      <View style={styles.sectionHeading}>
        <Text style={[styles.sectionTitle, { color: theme.text }]}>Appointments</Text>
        <Pressable onPress={() => router.push('/(app)/doctor-appointments' as never)}>
          <Text style={styles.textLink}>Manage</Text>
        </Pressable>
      </View>
      {loading ? (
        <View style={styles.loadingDoctors}><ActivityIndicator color={Brand.primary} /><Text style={{ color: theme.textSecondary }}>Loading appointments...</Text></View>
      ) : error ? (
        <View style={[styles.emptyCard, { backgroundColor: theme.backgroundElement, borderColor: theme.backgroundSelected }]}>
          <Text style={[styles.emptyCopy, { color: theme.textSecondary }]}>{error}</Text>
          <Pressable onPress={() => void load()}><Text style={styles.textLink}>Retry</Text></Pressable>
        </View>
      ) : queue.length ? (
        queue.slice(0, 3).map((appointment) => (
          <Pressable
            key={appointment.id}
            onPress={() => router.push({ pathname: '/(app)/appointment/[id]', params: { id: appointment.id } } as never)}
            style={[styles.appointmentRow, { backgroundColor: theme.backgroundElement, borderColor: theme.backgroundSelected }]}>
            <View style={styles.appointmentTime}>
              <Text style={styles.appointmentTimeText}>{formatLocalTime(appointment.start_at)}</Text>
            </View>
            <View style={styles.appointmentInfo}>
              <Text style={[styles.appointmentName, { color: theme.text }]}>
                {typeof appointment.patient === 'object'
                  ? [appointment.patient.first_name, appointment.patient.last_name].filter(Boolean).join(' ') || 'Patient'
                  : 'Patient appointment'}
              </Text>
              <Text style={[styles.appointmentStatus, { color: theme.textSecondary }]}>{String(appointment.status).toLowerCase()}</Text>
            </View>
          </Pressable>
        ))
      ) : (
        <View style={[styles.emptyCard, { backgroundColor: theme.backgroundElement, borderColor: theme.backgroundSelected }]}>
          <Text style={[styles.emptyTitle, { color: theme.text }]}>No appointments yet</Text>
          <Text style={[styles.emptyCopy, { color: theme.textSecondary }]}>New patient requests will appear here.</Text>
        </View>
      )}

      <Pressable onPress={() => router.push('/(app)/doctor-profile' as never)} style={styles.outlineAction}>
        <Text style={styles.outlineActionText}>Manage doctor profile</Text>
      </Pressable>
    </ScrollView>
  );
}

function MetricTile({ label, value }: { label: string; value: string }) {
  const theme = useTheme();
  return (
    <View style={[styles.metricTile, { backgroundColor: theme.backgroundElement, borderColor: theme.backgroundSelected }]}>
      <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.metricValue, { color: theme.text }]}>{value}</Text>
      <Text style={[styles.metricLabel, { color: theme.textSecondary }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { paddingHorizontal: Spacing.three, gap: Spacing.three },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.two },
  headerTitle: { flex: 1, gap: 4 },
  eyebrow: { fontSize: 13 },
  title: { fontSize: 25, fontWeight: '700' },
  avatar: { width: 46, height: 46, borderRadius: 23, backgroundColor: Brand.mint },
  searchBox: { minHeight: 52, borderWidth: 1, borderRadius: 15, paddingLeft: Spacing.three, paddingRight: 6, flexDirection: 'row', alignItems: 'center' },
  searchInput: { flex: 1, minHeight: 48, paddingVertical: 0 },
  searchAction: { minHeight: 40, borderRadius: 12, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: Brand.primary },
  searchActionText: { color: '#fff', fontWeight: '700' },
  chipRow: { gap: Spacing.two, paddingRight: Spacing.three },
  chip: { minHeight: 40, borderWidth: 1, borderRadius: 999, paddingHorizontal: 15, justifyContent: 'center' },
  chipText: { fontSize: 13, fontWeight: '600' },
  sectionHeading: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 2 },
  sectionTitle: { fontSize: 18, fontWeight: '700' },
  textLink: { color: Brand.primary, fontWeight: '700' },
  upcomingCard: { borderRadius: 17, backgroundColor: Brand.primary, padding: Spacing.three, gap: 7 },
  loadingCard: { minHeight: 108, justifyContent: 'center', alignItems: 'center' },
  upcomingName: { color: '#fff', fontSize: 18, fontWeight: '700' },
  upcomingSubtitle: { color: '#E3F2EF', fontSize: 13 },
  emptyCard: { borderRadius: 16, borderWidth: 1, padding: Spacing.three, gap: 7 },
  emptyTitle: { fontSize: 15, fontWeight: '700' },
  emptyCopy: { fontSize: 13, lineHeight: 19 },
  browseRow: { flexDirection: 'row', gap: Spacing.two },
  browseTile: { flex: 1, minHeight: 86, borderWidth: 1, borderRadius: 15, padding: 11, justifyContent: 'center', gap: 5 },
  browseLabel: { fontSize: 13, fontWeight: '700' },
  browseDetail: { fontSize: 11 },
  loadingDoctors: { minHeight: 100, alignItems: 'center', justifyContent: 'center', gap: Spacing.two },
  scheduleBanner: { backgroundColor: Brand.primary, borderRadius: 17, padding: Spacing.three, flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  triageFab: {
    position: 'absolute',
    right: Spacing.three,
    minHeight: 56,
    borderRadius: 28,
    paddingHorizontal: Spacing.three,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
    backgroundColor: Brand.primary,
    shadowColor: '#10201E',
    shadowOpacity: 0.24,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 5 },
    elevation: 8,
  },
  triageFabText: { color: '#fff', fontSize: 14, fontWeight: '700' },
  triageFabPressed: { opacity: 0.82, transform: [{ scale: 0.98 }] },
  bannerCopy: { flex: 1, gap: 5 },
  bannerTitle: { color: '#fff', fontSize: 17, fontWeight: '700' },
  bannerSubtitle: { color: '#E3F2EF', fontSize: 13, lineHeight: 18 },
  bannerAction: { color: '#fff', fontWeight: '700', padding: Spacing.two },
  metricsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  metricTile: { width: '48%', minHeight: 82, borderWidth: 1, borderRadius: 16, padding: 12, justifyContent: 'center', gap: 5 },
  metricValue: { fontSize: 20, fontWeight: '700' },
  metricLabel: { fontSize: 12 },
  appointmentRow: { minHeight: 72, borderWidth: 1, borderRadius: 15, padding: 12, flexDirection: 'row', alignItems: 'center', gap: 12 },
  appointmentTime: { minWidth: 72 },
  appointmentTimeText: { color: Brand.primary, fontWeight: '700' },
  appointmentInfo: { flex: 1, gap: 4 },
  appointmentName: { fontSize: 14, fontWeight: '700' },
  appointmentStatus: { fontSize: 12, textTransform: 'capitalize' },
  outlineAction: { minHeight: 50, borderWidth: 1.5, borderColor: Brand.primary, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  outlineActionText: { color: Brand.primary, fontSize: 15, fontWeight: '700' },
});
