import { Link, useFocusEffect, type Href } from "expo-router";
import { SymbolView, type SymbolViewProps } from "expo-symbols";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { domainApi } from "@/api/domain";
import { mediaUrl } from "@/config/api";
import { Brand, Spacing } from "@/constants/theme";
import { useAuth } from "@/context/auth";
import { useTheme } from "@/hooks/use-theme";
import type { Doctor, PatientProfile } from "@/types/domain";
import { errorMessage, formatDate, roleName } from "@/utils/domain";

type ProfileSymbol = SymbolViewProps["name"];
type ProfileAction = {
  href: Href;
  label: string;
  description: string;
  symbol: ProfileSymbol;
};

const PERSON_SYMBOL: ProfileSymbol = {
  ios: "person.crop.circle.fill",
  android: "account_circle",
  web: "account_circle",
};
const ACTION_SYMBOLS = {
  edit: { ios: "pencil", android: "edit", web: "edit" },
  security: { ios: "lock.fill", android: "lock", web: "lock" },
  appointments: {
    ios: "calendar",
    android: "calendar_month",
    web: "calendar_month",
  },
  doctor: {
    ios: "stethoscope",
    android: "medical_services",
    web: "medical_services",
  },
  team: { ios: "person.2.fill", android: "groups", web: "groups" },
  schedule: { ios: "calendar", android: "event", web: "event" },
  exception: {
    ios: "exclamationmark.triangle.fill",
    android: "event_busy",
    web: "event_busy",
  },
  chambers: { ios: "building.2.fill", android: "apartment", web: "apartment" },
  hospitals: {
    ios: "cross.case.fill",
    android: "local_hospital",
    web: "local_hospital",
  },
  patients: {
    ios: "person.3.fill",
    android: "groups",
    web: "groups",
  },
  reports: {
    ios: "doc.text.image",
    android: "medical_information",
    web: "medical_information",
  },
} satisfies Record<string, ProfileSymbol>;
const CHEVRON_SYMBOL: ProfileSymbol = {
  ios: "chevron.right",
  android: "chevron_right",
  web: "chevron_right",
};

export default function ProfileScreen() {
  const theme = useTheme();
  const { user, signOut } = useAuth();
  const [patient, setPatient] = useState<PatientProfile | null>(null);
  const [doctor, setDoctor] = useState<Doctor | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [failedProfileImageUrl, setFailedProfileImageUrl] = useState<
    string | null
  >(null);

  const load = useCallback(
    async (refresh = false) => {
      if (!user) return;
      if (refresh) setRefreshing(true);
      else setLoading(true);
      setError("");
      try {
        const role = roleName(user.role);
        if (role === "patient") {
          setPatient(await domainApi.patientMe());
        } else if (role === "doctor") {
          setDoctor(await domainApi.doctorMe());
        }
      } catch (reason) {
        setError(errorMessage(reason, "Unable to load your profile."));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [user],
  );

  useFocusEffect(
    useCallback(() => {
      const timer = setTimeout(() => {
        void load();
      }, 0);
      return () => clearTimeout(timer);
    }, [load]),
  );

  if (!user) {
    return (
      <ScrollView
        style={{ backgroundColor: theme.background }}
        contentContainerStyle={styles.guestContainer}
      >
        <View style={styles.guestMark}>
          <Text style={styles.guestInitial}>D</Text>
        </View>
        <Text style={[styles.title, { color: theme.text }]}>
          Welcome to DocTapp
        </Text>
        <Text style={[styles.guestMessage, { color: theme.textSecondary }]}>
          Sign in or create an account to manage your healthcare in one place.
        </Text>
        <Link href="/(auth)/login" asChild>
          <Pressable style={styles.guestPrimary} accessibilityRole="button">
            <Text style={styles.guestPrimaryText}>Sign in</Text>
          </Pressable>
        </Link>
        <Link href="/(auth)/register" asChild>
          <Pressable
            style={StyleSheet.flatten([
              styles.guestSecondary,
              {
                backgroundColor: theme.backgroundElement,
                borderColor: theme.backgroundSelected,
              },
            ])}
            accessibilityRole="button"
          >
            <Text style={styles.guestSecondaryText}>Create an account</Text>
          </Pressable>
        </Link>
      </ScrollView>
    );
  }

  const role = roleName(user.role);
  if (loading) {
    return (
      <View style={[styles.center, { backgroundColor: theme.background }]}>
        <ActivityIndicator color={Brand.primary} />
        <Text style={{ color: theme.textSecondary }}>Loading profile...</Text>
      </View>
    );
  }

  const profileImageUrl = mediaUrl(
    role === "patient"
      ? (patient?.profile_picture ?? null)
      : role === "doctor"
        ? (doctor?.profile_picture ?? null)
        : user.profile_image,
  );
  const profileImageFailed =
    profileImageUrl !== null && failedProfileImageUrl === profileImageUrl;
  const actions: ProfileAction[] = [];

  if (role === "patient") {
    actions.push(
      {
        href: "/edit-profile",
        label: "Edit patient profile",
        description: "Update your personal information and contact details.",
        symbol: ACTION_SYMBOLS.edit,
      },
      {
        href: "/change-password",
        label: "Change password",
        description: "Keep your account secure.",
        symbol: ACTION_SYMBOLS.security,
      },
      {
        href: "/(app)/appointment" as Href,
        label: "My appointments",
        description: "Review your upcoming and past visits.",
        symbol: ACTION_SYMBOLS.appointments,
      },
      {
        href: "/(app)/medical-reports" as Href,
        label: "My medical reports",
        description: "View your medical reports and images.",
        symbol: ACTION_SYMBOLS.reports,
      },
    );
  }
  if (role === "doctor") {
    actions.push(
      {
        href: "/(app)/doctor-profile" as Href,
        label: "Manage doctor profile",
        description: "Update the profile patients see.",
        symbol: ACTION_SYMBOLS.doctor,
      },
      {
        href: "/(app)/assistants" as Href,
        label: "Manage assistants",
        description: "Manage your clinic support team.",
        symbol: ACTION_SYMBOLS.team,
      },
      {
        href: "/(app)/schedules" as Href,
        label: "Manage schedules",
        description: "Set your available appointment times.",
        symbol: ACTION_SYMBOLS.schedule,
      },
      {
        href: "/(app)/schedule-exceptions" as Href,
        label: "Manage schedule exceptions",
        description: "Adjust availability for specific dates.",
        symbol: ACTION_SYMBOLS.exception,
      },
    );
  }
  if (role === "assistant") {
    actions.push(
      {
        href: "/(app)/associated-doctors" as Href,
        label: "Associated doctors",
        description: "View doctors connected to your account.",
        symbol: ACTION_SYMBOLS.team,
      },
      {
        href: "/(app)/chambers" as Href,
        label: "Manage chambers",
        description: "View clinic locations and hours.",
        symbol: ACTION_SYMBOLS.chambers,
      },
    );
  }
  if (role === "doctor" || role === "assistant") {
    actions.push(
      {
        href: "/(app)/doctor-appointments" as Href,
        label: "Manage appointments",
        description: "Review and manage patient bookings.",
        symbol: ACTION_SYMBOLS.appointments,
      },
      {
        href: "/(app)/patients" as Href,
        label: "Manage patients",
        description: "Search patients and view their medical reports.",
        symbol: ACTION_SYMBOLS.patients,
      },
    );
  }
  actions.push({
    href: "/(app)/hospitals" as Href,
    label: "Browse hospitals",
    description: "Explore hospitals and care locations.",
    symbol: ACTION_SYMBOLS.hospitals,
  });

  return (
    <ScrollView
      style={{ backgroundColor: theme.background }}
      contentContainerStyle={styles.container}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => void load(true)}
          tintColor={Brand.primary}
        />
      }
    >
      <View style={styles.pageHeader}>
        <Text style={[styles.pageTitle, { color: theme.text }]}>Your profile</Text>
        <Text style={{ color: theme.textSecondary }}>
          Manage your details and account tools.
        </Text>
      </View>

      <View
        style={[
          styles.profileHero,
          {
            backgroundColor: theme.backgroundElement,
            borderColor: theme.backgroundSelected,
          },
        ]}
      >
        <View style={styles.avatar}>
          {profileImageUrl && !profileImageFailed ? (
            <Image
              source={{ uri: profileImageUrl }}
              style={styles.image}
              onError={() => setFailedProfileImageUrl(profileImageUrl)}
            />
          ) : (
            <SymbolView
              name={PERSON_SYMBOL}
              size={42}
              tintColor={Brand.primary}
            />
          )}
        </View>
        <View style={styles.profileInfo}>
          <Text style={[styles.profileName, { color: theme.text }]}>
            {[user.first_name, user.last_name].filter(Boolean).join(" ") ||
              user.email}
          </Text>
          <Text style={{ color: theme.textSecondary }}>{user.email}</Text>
          <View style={styles.roleBadge}>
            <Text style={styles.roleText}>
              {role.charAt(0).toUpperCase() + role.slice(1)}
            </Text>
          </View>
        </View>
      </View>

      {!!error && <Text style={styles.error}>{error}</Text>}

      {role === "patient" && patient && (
        <>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>
            Personal details
          </Text>
          <View
            style={[
              styles.detailsCard,
              {
                backgroundColor: theme.backgroundElement,
                borderColor: theme.backgroundSelected,
              },
            ]}
          >
            {[
              ["Date of birth", formatDate(patient.date_of_birth)],
              ["Gender", patient.gender || "Not provided"],
              ["Address", patient.address || "Not provided"],
              [
                "Emergency contact",
                patient.emergency_contact_name || "Not provided",
              ],
              [
                "Emergency phone",
                patient.emergency_contact_phone || "Not provided",
              ],
            ].map(([label, value], index) => (
              <View
                key={label}
                style={[
                  styles.detailRow,
                  index > 0 && {
                    borderTopColor: theme.backgroundSelected,
                    borderTopWidth: 1,
                  },
                ]}
              >
                <Text style={[styles.detailLabel, { color: theme.textSecondary }]}>
                  {label}
                </Text>
                <Text style={[styles.detailValue, { color: theme.text }]}>
                  {value}
                </Text>
              </View>
            ))}
          </View>
        </>
      )}

      <Text style={[styles.sectionTitle, { color: theme.text }]}>
        Account and tools
      </Text>
      <View style={styles.actions}>
        {actions.map((action) => (
          <ProfileActionLink key={action.label} action={action} theme={theme} />
        ))}
      </View>

      <Pressable
        style={({ pressed }) => [
          styles.signOutButton,
          pressed && styles.pressed,
        ]}
        onPress={() => void signOut()}
        accessibilityRole="button"
      >
        <Text style={styles.signOutText}>Sign out</Text>
      </Pressable>
    </ScrollView>
  );
}

function ProfileActionLink({
  action,
  theme,
}: {
  action: ProfileAction;
  theme: ReturnType<typeof useTheme>;
}) {
  const [hovered, setHovered] = useState(false);
  return (
    <Link href={action.href} asChild>
      <Pressable
        style={({ pressed }) => [
          styles.actionLink,
          {
            backgroundColor: theme.backgroundElement,
            borderColor: hovered ? Brand.primary : theme.backgroundSelected,
          },
          hovered && styles.actionHovered,
          pressed && styles.pressed,
        ]}
        onHoverIn={() => setHovered(true)}
        onHoverOut={() => setHovered(false)}
        accessibilityLabel={`${action.label}. ${action.description}`}
        accessibilityHint={`Opens ${action.label.toLowerCase()}`}
        accessibilityRole="button"
      >
        <View style={styles.actionIcon}>
          <SymbolView name={action.symbol} size={22} tintColor={Brand.primary} />
        </View>
        <View style={styles.actionCopy}>
          <Text
            numberOfLines={1}
            ellipsizeMode="tail"
            style={[styles.actionLabel, { color: theme.text }]}
          >
            {action.label}
          </Text>
          <Text
            numberOfLines={2}
            ellipsizeMode="tail"
            style={[styles.actionDescription, { color: theme.textSecondary }]}
          >
            {action.description}
          </Text>
        </View>
        <View style={[styles.actionArrow, { backgroundColor: theme.background }]}>
          <SymbolView
            name={CHEVRON_SYMBOL}
            size={16}
            tintColor={theme.textSecondary}
          />
        </View>
      </Pressable>
    </Link>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    padding: Spacing.three,
    paddingBottom: 120,
    gap: Spacing.three,
  },
  guestContainer: {
    flexGrow: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
    gap: 14,
  },
  guestMark: {
    width: 64,
    height: 64,
    borderRadius: 22,
    backgroundColor: Brand.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  guestInitial: { color: "#fff", fontSize: 34, fontWeight: "800" },
  guestMessage: { textAlign: "center", lineHeight: 21, marginBottom: 8 },
  guestPrimary: {
    width: "100%",
    minHeight: 52,
    borderRadius: 14,
    backgroundColor: Brand.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  guestPrimaryText: { color: "#fff", fontSize: 16, fontWeight: "700" },
  guestSecondary: {
    width: "100%",
    minHeight: 52,
    borderWidth: 1,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  guestSecondaryText: { color: Brand.primary, fontSize: 16, fontWeight: "700" },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 8 },
  pageHeader: { gap: Spacing.one },
  pageTitle: { fontSize: 26, fontWeight: "800" },
  profileHero: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderRadius: 18,
    padding: Spacing.three,
    gap: Spacing.two,
  },
  avatar: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: Brand.softMint,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  image: { width: 72, height: 72, borderRadius: 36 },
  profileInfo: { flex: 1, gap: Spacing.one },
  profileName: { fontSize: 18, fontWeight: "700" },
  roleBadge: {
    alignSelf: "flex-start",
    borderRadius: 999,
    backgroundColor: Brand.softMint,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  roleText: {
    color: Brand.primaryDark,
    fontSize: 12,
    fontWeight: "700",
    textTransform: "capitalize",
  },
  title: { fontSize: 28, fontWeight: "700", textAlign: "center" },
  sectionTitle: { fontSize: 17, fontWeight: "700", marginBottom: -Spacing.two },
  detailsCard: {
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.one,
  },
  detailRow: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: Spacing.two,
    paddingVertical: Spacing.two,
  },
  detailLabel: { width: 112, fontSize: 13 },
  detailValue: { flex: 1, textAlign: "right", fontSize: 14 },
  actions: { gap: Spacing.two },
  actionLink: {
    minHeight: 78,
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.two,
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.two,
    shadowColor: "#10201E",
    shadowOpacity: 0.04,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  actionHovered: {
    shadowOpacity: 0.12,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  actionIcon: {
    width: 42,
    height: 42,
    flexShrink: 0,
    borderRadius: 14,
    backgroundColor: Brand.softMint,
    alignItems: "center",
    justifyContent: "center",
  },
  actionCopy: { flex: 1, minWidth: 0, gap: 4 },
  actionLabel: { fontSize: 14, fontWeight: "700" },
  actionDescription: { fontSize: 12, lineHeight: 16 },
  actionArrow: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  signOutButton: {
    minHeight: 52,
    borderWidth: 1,
    borderColor: Brand.danger,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  signOutText: { color: Brand.danger, fontSize: 15, fontWeight: "700" },
  pressed: { opacity: 0.72 },
  error: { color: Brand.danger, textAlign: "center" },
});
