import { Redirect, router, Stack } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Image,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { domainApi } from "@/api/domain";
import { ApiError } from "@/types/auth";
import { Brand, Spacing } from "@/constants/theme";
import { mediaUrl } from "@/config/api";
import { useAuth } from "@/context/auth";
import { useTheme } from "@/hooks/use-theme";
import type { AssistantDoctor, ManagedPatient } from "@/types/domain";
import { errorMessage, formatDate, roleName } from "@/utils/domain";

function isProfileManagerDoctor(doctor: AssistantDoctor): boolean {
  return doctor.active !== false && doctor.can_view_patient_profiles !== false;
}

export default function ManagedPatientsScreen() {
  const theme = useTheme();
  const { user } = useAuth();
  const role = roleName(user?.role ?? "");
  const [doctors, setDoctors] = useState<AssistantDoctor[]>([]);
  const [doctorId, setDoctorId] = useState("");
  const [patients, setPatients] = useState<ManagedPatient[]>([]);
  const [count, setCount] = useState(0);
  const [nextPage, setNextPage] = useState<number | null>(null);
  const [search, setSearch] = useState("");
  const [loadingDoctors, setLoadingDoctors] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [accessDenied, setAccessDenied] = useState(false);
  const [error, setError] = useState("");
  const [failedRequest, setFailedRequest] = useState<{
    page: number;
    append: boolean;
  } | null>(null);
  const requestVersion = useRef(0);

  const loadPatients = useCallback(
    async (
      selectedDoctorId: string | undefined,
      pageNumber: number,
      append = false,
      refresh = false,
    ) => {
      if (role === "assistant" && !selectedDoctorId) return;
      const currentRequest = ++requestVersion.current;
      if (refresh) setRefreshing(true);
      else if (pageNumber === 1) setLoading(true);
      else setLoadingMore(true);
      if (pageNumber === 1 && !refresh) {
        setPatients([]);
        setCount(0);
        setNextPage(null);
      }
      setError("");
      setAccessDenied(false);
      setFailedRequest(null);
      try {
        const response = await domainApi.managedPatients({
          ...(role === "assistant" ? { doctorId: selectedDoctorId } : {}),
          page: pageNumber,
        });
        if (currentRequest !== requestVersion.current) return;
        setPatients((current) => {
          if (!append) return response.results;
          const knownIds = new Set(current.map((patient) => patient.id));
          return [
            ...current,
            ...response.results.filter((patient) => !knownIds.has(patient.id)),
          ];
        });
        setCount(response.count);
        setNextPage(response.next ? pageNumber + 1 : null);
      } catch (reason) {
        if (currentRequest !== requestVersion.current) return;
        setFailedRequest({ page: pageNumber, append });
        if (reason instanceof ApiError && reason.status === 403) {
          setPatients([]);
          setAccessDenied(true);
          setError("You do not have permission to view patients for this doctor.");
        } else {
          setError(errorMessage(reason, "Unable to load patients."));
        }
      } finally {
        if (currentRequest === requestVersion.current) {
          setLoading(false);
          setLoadingMore(false);
          setRefreshing(false);
        }
      }
    },
    [role],
  );

  const loadAssistantDoctors = useCallback(async () => {
    setLoadingDoctors(true);
    setError("");
    setAccessDenied(false);
    try {
      const response = await domainApi.assistantDoctors();
      const relatedDoctors = Array.isArray(response) ? response : response.results;
      const available = relatedDoctors.filter(isProfileManagerDoctor);
      setDoctors(available);
      if (available.length) {
        setDoctorId((current) =>
          available.some((doctor) => doctor.id === current)
            ? current
            : available[0].id,
        );
      } else if (relatedDoctors.some((doctor) => doctor.can_view_patient_profiles === false)) {
        setAccessDenied(true);
        setError("Your doctor relationship does not allow access to patient profiles.");
      } else {
        setError("No active associated doctors are available.");
      }
    } catch (reason) {
      if (reason instanceof ApiError && reason.status === 403) {
        setAccessDenied(true);
        setError("You do not have permission to view patient profiles.");
      } else {
        setError(errorMessage(reason, "Unable to load associated doctors."));
      }
    } finally {
      setLoadingDoctors(false);
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (role !== "assistant") return;
    const timer = setTimeout(() => {
      void loadAssistantDoctors();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadAssistantDoctors, role]);

  useEffect(() => {
    if (role === "doctor") {
      const timer = setTimeout(() => {
        void loadPatients(undefined, 1);
      }, 0);
      return () => clearTimeout(timer);
    }
    if (role === "assistant" && doctorId) {
      const timer = setTimeout(() => {
        void loadPatients(doctorId, 1);
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [doctorId, loadPatients, role]);

  const filteredPatients = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    if (!query) return patients;
    return patients.filter((patient) =>
      [
        patient.full_name,
        patient.email,
        patient.phone_number ?? "",
        patient.gender ?? "",
      ]
        .join(" ")
        .toLocaleLowerCase()
        .includes(query),
    );
  }, [patients, search]);

  if (!user) return null;
  if (role !== "doctor" && role !== "assistant") {
    return <Redirect href="/(app)/(tabs)/profile" />;
  }

  const retry = () => {
    if (role === "assistant" && !doctorId) {
      void loadAssistantDoctors();
      return;
    }
    void loadPatients(role === "assistant" ? doctorId : undefined, 1, false, true);
  };
  const openPatient = (patient: ManagedPatient) => {
    router.push({
      pathname: "/(app)/medical-reports",
      params: {
        patientId: patient.patient_profile_id ?? patient.id,
        patientName: patient.full_name,
      },
    } as never);
  };
  const loadMore = () => {
    if (nextPage === null || loadingMore) return;
    void loadPatients(role === "assistant" ? doctorId : undefined, nextPage, true);
  };

  return (
    <View
      style={StyleSheet.flatten([
        styles.screen,
        { backgroundColor: theme.background },
      ])}
    >
      <Stack.Screen options={{ title: "Patient management" }} />
      {role === "assistant" && doctors.length > 0 ? (
        <FlatList
          horizontal
          data={doctors}
          keyExtractor={(doctor) => doctor.id}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.doctorSelector}
          renderItem={({ item }) => (
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected: doctorId === item.id }}
              onPress={() => {
                if (doctorId === item.id) return;
                setPatients([]);
                setCount(0);
                setNextPage(null);
                setDoctorId(item.id);
              }}
              style={[
                styles.doctorChip,
                { borderColor: theme.backgroundSelected },
                doctorId === item.id && styles.doctorChipSelected,
              ]}
            >
              <Text
                style={[
                  styles.doctorChipText,
                  { color: theme.text },
                  doctorId === item.id && styles.doctorChipSelectedText,
                ]}
              >
                {item.professional_name || "Doctor"}
              </Text>
            </Pressable>
          )}
        />
      ) : null}

      <View style={styles.header}>
        <Text style={[styles.title, { color: theme.text }]}>Patients</Text>
        <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
          {role === "assistant"
            ? "Choose an associated doctor to view their patients."
            : "Search and open patient records."}
        </Text>
      </View>

      <TextInput
        accessibilityLabel="Search patients"
        autoCapitalize="none"
        autoCorrect={false}
        onChangeText={setSearch}
        placeholder="Search name, email, phone, or gender"
        placeholderTextColor={theme.textSecondary}
        returnKeyType="search"
        style={[
          styles.searchInput,
          {
            backgroundColor: theme.backgroundElement,
            borderColor: theme.backgroundSelected,
            color: theme.text,
          },
        ]}
        value={search}
      />

      {accessDenied ? (
        <View style={styles.state}>
          <Text style={styles.deniedTitle}>Access denied</Text>
          <Text style={[styles.stateText, { color: theme.textSecondary }]}>
            {error}
          </Text>
          {doctors.length > 1 ? (
            <Text style={[styles.stateText, { color: theme.textSecondary }]}>
              Try another associated doctor or ask the doctor to enable patient-profile access.
            </Text>
          ) : null}
          <Pressable accessibilityRole="button" onPress={retry} style={styles.retryButton}>
            <Text style={styles.retryButtonText}>Retry</Text>
          </Pressable>
        </View>
      ) : loading || (role === "assistant" && loadingDoctors) ? (
        <View style={styles.state}>
          <ActivityIndicator color={Brand.primary} />
          <Text style={[styles.stateText, { color: theme.textSecondary }]}>
            {loadingDoctors ? "Loading associated doctors..." : "Loading patients..."}
          </Text>
        </View>
      ) : error && patients.length === 0 ? (
        <View style={styles.state}>
          <Text style={[styles.stateTitle, { color: theme.text }]}>
            Unable to load patients
          </Text>
          <Text style={styles.error}>{error}</Text>
          <Pressable accessibilityRole="button" onPress={retry} style={styles.retryButton}>
            <Text style={styles.retryButtonText}>Retry</Text>
          </Pressable>
        </View>
      ) : (
        <>
          <Text style={[styles.count, { color: theme.textSecondary }]}>
            {patients.length} of {count} patients loaded
          </Text>
          <FlatList
            data={filteredPatients}
            keyExtractor={(patient) => patient.id}
            contentContainerStyle={styles.patientList}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={() =>
                  void loadPatients(
                    role === "assistant" ? doctorId : undefined,
                    1,
                    false,
                    true,
                  )
                }
                tintColor={Brand.primary}
              />
            }
            ListEmptyComponent={
              <View style={styles.state}>
                <Text style={[styles.stateTitle, { color: theme.text }]}>
                  {search ? "No matching patients on loaded pages" : "No patients found"}
                </Text>
                <Text style={[styles.stateText, { color: theme.textSecondary }]}>
                  {search && nextPage !== null
                    ? "Load another page to search more patients."
                    : search
                      ? "Try a different search."
                      : "Patients managed by this account will appear here."}
                </Text>
              </View>
            }
            ListFooterComponent={
              <View style={styles.footer}>
                {error ? (
                  <>
                    <Text style={styles.error}>{error}</Text>
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => {
                        if (!failedRequest) {
                          retry();
                          return;
                        }
                        void loadPatients(
                          role === "assistant" ? doctorId : undefined,
                          failedRequest.page,
                          failedRequest.append,
                          failedRequest.page === 1,
                        );
                      }}
                      style={styles.retryButton}
                    >
                      <Text style={styles.retryButtonText}>Retry loading patients</Text>
                    </Pressable>
                  </>
                ) : null}
                {nextPage !== null ? (
                  <Pressable
                    accessibilityRole="button"
                    disabled={loadingMore}
                    onPress={loadMore}
                    style={[styles.loadMoreButton, loadingMore && styles.disabled]}
                  >
                    {loadingMore ? (
                      <ActivityIndicator color="#fff" />
                    ) : (
                      <Text style={styles.retryButtonText}>Load more patients</Text>
                    )}
                  </Pressable>
                ) : null}
              </View>
            }
            renderItem={({ item }) => (
              <PatientCard patient={item} onPress={() => openPatient(item)} />
            )}
          />
          {!!error && <Text style={styles.error}>{error}</Text>}
        </>
      )}
    </View>
  );
}

function PatientCard({
  patient,
  onPress,
}: {
  patient: ManagedPatient;
  onPress: () => void;
}) {
  const theme = useTheme();
  const picture = mediaUrl(patient.profile_picture);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`View reports for ${patient.full_name || "patient"}`}
      onPress={onPress}
      style={[
        styles.patientCard,
        {
          backgroundColor: theme.backgroundElement,
          borderColor: theme.backgroundSelected,
        },
      ]}
    >
      <View style={styles.patientHeader}>
        <View style={styles.avatar}>
          {picture ? (
            <Image source={{ uri: picture }} style={styles.avatarImage} />
          ) : (
            <Text style={styles.avatarInitial}>
              {(patient.full_name || "P").charAt(0).toUpperCase()}
            </Text>
          )}
        </View>
        <View style={styles.patientCopy}>
          <Text style={[styles.patientName, { color: theme.text }]}>
            {patient.full_name || "Patient"}
          </Text>
          <Text style={[styles.patientInfo, { color: theme.textSecondary }]}>
            {patient.email || "Email not provided"}
          </Text>
        </View>
      </View>
      <View style={styles.patientFacts}>
        {patient.phone_number ? (
          <Text style={[styles.patientInfo, { color: theme.textSecondary }]}>
            Phone: {patient.phone_number}
          </Text>
        ) : null}
        {patient.date_of_birth ? (
          <Text style={[styles.patientInfo, { color: theme.textSecondary }]}>
            Date of birth: {formatDate(patient.date_of_birth)}
          </Text>
        ) : null}
        {patient.gender ? (
          <Text style={[styles.patientInfo, { color: theme.textSecondary }]}>
            Gender: {patient.gender}
          </Text>
        ) : null}
      </View>
      <Text style={styles.openReports}>Open patient reports</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, padding: Spacing.three, gap: Spacing.two },
  doctorSelector: { gap: Spacing.two, paddingBottom: Spacing.two },
  doctorChip: {
    minHeight: 42,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: Spacing.three,
    justifyContent: "center",
  },
  doctorChipSelected: { backgroundColor: Brand.primary, borderColor: Brand.primary },
  doctorChipText: { fontSize: 13, fontWeight: "600" },
  doctorChipSelectedText: { color: "#fff" },
  header: { gap: Spacing.one },
  title: { fontSize: 24, fontWeight: "800" },
  subtitle: { fontSize: 14, lineHeight: 20 },
  searchInput: {
    minHeight: 48,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    fontSize: 15,
  },
  count: { fontSize: 12 },
  patientList: { gap: Spacing.two, paddingBottom: 24 },
  footer: { gap: Spacing.two },
  patientCard: { borderWidth: 1, borderRadius: 16, padding: Spacing.three, gap: Spacing.two },
  patientHeader: { flexDirection: "row", alignItems: "center", gap: Spacing.two },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: Brand.softMint,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  avatarImage: { width: 52, height: 52 },
  avatarInitial: { color: Brand.primaryDark, fontSize: 22, fontWeight: "700" },
  patientCopy: { flex: 1, gap: 4 },
  patientName: { fontSize: 16, fontWeight: "700" },
  patientFacts: { gap: 4, paddingLeft: 60 },
  patientInfo: { fontSize: 13 },
  openReports: { color: Brand.primary, fontSize: 13, fontWeight: "700", paddingLeft: 60 },
  state: { flex: 1, alignItems: "center", justifyContent: "center", gap: Spacing.two, padding: Spacing.three },
  stateTitle: { fontSize: 18, fontWeight: "700", textAlign: "center" },
  stateText: { textAlign: "center", lineHeight: 20 },
  deniedTitle: { color: Brand.danger, fontSize: 20, fontWeight: "800" },
  error: { color: Brand.danger, textAlign: "center" },
  retryButton: {
    minHeight: 46,
    borderRadius: 12,
    backgroundColor: Brand.primary,
    paddingHorizontal: Spacing.four,
    justifyContent: "center",
    alignItems: "center",
  },
  retryButtonText: { color: "#fff", fontWeight: "700" },
  loadMoreButton: {
    minHeight: 48,
    borderRadius: 12,
    backgroundColor: Brand.primary,
    alignItems: "center",
    justifyContent: "center",
    marginTop: Spacing.two,
  },
  disabled: { opacity: 0.6 },
});
