<<<<<<< Updated upstream
import { Link } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Button, Image, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useAuth } from '@/context/auth';
import { mediaUrl } from '@/config/api';
import { domainApi } from '@/api/domain';
import type { PatientProfile } from '@/types/domain';
import { errorMessage, formatDate, roleName } from '@/utils/domain';
import { Brand } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
=======
import { Link, type Href } from "expo-router";
import { SymbolView, type SymbolViewProps } from "expo-symbols";
import { useCallback, useEffect, useState } from "react";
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
import type { PatientProfile } from "@/types/domain";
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
>>>>>>> Stashed changes

export default function ProfileScreen() {
  const theme = useTheme();
  const { user, signOut } = useAuth();
  const [patient, setPatient] = useState<PatientProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
<<<<<<< Updated upstream
  const [error, setError] = useState('');
  const load = async (refresh = false) => {
    if (!user) return;
    refresh ? setRefreshing(true) : setLoading(true);
    setError('');
    try {
      if (roleName(user.role) === 'patient') setPatient(await domainApi.patientMe());
    } catch (reason) {
      setError(errorMessage(reason, 'Unable to load your profile.'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { void load(); }, [user?.id]);
  if (!user) return <View style={styles.center}>
    <Text style={styles.title}>Welcome to DocTapp</Text>
    <Link href="/(auth)/login" style={styles.signInLink}>Sign in</Link>
  </View>;
=======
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
        if (roleName(user.role) === "patient")
          setPatient(await domainApi.patientMe());
      } catch (reason) {
        setError(errorMessage(reason, "Unable to load your profile."));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [user],
  );
  useEffect(() => {
    const timer = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(timer);
  }, [load]);
  if (!user)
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
>>>>>>> Stashed changes
  const role = roleName(user.role);
  if (loading) return <View style={[styles.center, { backgroundColor: theme.background }]}><ActivityIndicator color={Brand.primary} /><Text style={{ color: theme.textSecondary }}>Loading profile...</Text></View>;
  const profileImageUrl = mediaUrl(role === 'patient' ? patient?.profile_picture ?? null : user.profile_image);
  const linkStyle = [styles.link, { backgroundColor: theme.backgroundElement, borderColor: theme.backgroundSelected }];
  return <ScrollView style={{ backgroundColor: theme.background }} contentContainerStyle={styles.container} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void load(true)} tintColor={Brand.primary} />}>
    <View style={[styles.profileHero, { backgroundColor: theme.backgroundElement, borderColor: theme.backgroundSelected }]}>
      <Image source={profileImageUrl ? { uri: profileImageUrl } : require('@/assets/images/icon.png')} style={styles.image} />
      <Text style={[styles.title, { color: theme.text }]}>{user.first_name} {user.last_name}</Text>
      <Text style={{ color: theme.textSecondary }}>{user.email}</Text>
    </View>
    {!!error && <Text style={styles.error}>{error}</Text>}
    {role === 'patient' && patient && <>
      <Text style={[styles.sectionTitle, { color: theme.text }]}>Personal details</Text>
      <View style={[styles.detailsCard, { backgroundColor: theme.backgroundElement, borderColor: theme.backgroundSelected }]}>
        <Text style={{ color: theme.text }}>Date of birth: {formatDate(patient.date_of_birth)}</Text>
        <Text style={{ color: theme.text }}>Gender: {patient.gender || 'Not provided'}</Text>
        <Text style={{ color: theme.text }}>Address: {patient.address || 'Not provided'}</Text>
        <Text style={{ color: theme.text }}>Emergency contact: {patient.emergency_contact_name || 'Not provided'}</Text>
        <Text style={{ color: theme.text }}>Emergency phone: {patient.emergency_contact_phone || 'Not provided'}</Text>
      </View>
<<<<<<< Updated upstream
      <Link href="/edit-profile" style={linkStyle}>Edit patient profile</Link>
    </>}
    {role === 'doctor' && <Link href={'/(app)/doctor-profile' as never} style={linkStyle}>Manage doctor profile</Link>}
    {role === 'doctor' && <Link href={'/(app)/assistants' as never} style={linkStyle}>Manage assistants</Link>}
    {(role === 'doctor' || role === 'assistant') && <Link href={'/(app)/chambers' as never} style={linkStyle}>Manage chambers</Link>}
    {role === 'assistant' && <Link href={'/(app)/associated-doctors' as never} style={linkStyle}>Associated doctors</Link>}
    <Link href={'/(app)/hospitals' as never} style={linkStyle}>Browse hospitals</Link>
    {role === 'patient' && <Link href="/change-password" style={linkStyle}>Change password</Link>}
    {role === 'patient' && <Link href={'/(app)/appointment' as never} style={linkStyle}>My appointments</Link>}
    {role === 'doctor' && <Link href={'/(app)/schedules' as never} style={linkStyle}>Manage schedules</Link>}
    {role === 'doctor' && <Link href={'/(app)/schedule-exceptions' as never} style={linkStyle}>Schedule exceptions</Link>}
    {(role === 'doctor' || role === 'assistant') && <Link href={'/(app)/doctor-appointments' as never} style={linkStyle}>Manage appointments</Link>}
    <Button title="Sign out" onPress={() => void signOut()} />
  </ScrollView>;
=======
    );
  const profileImageUrl = mediaUrl(
    role === "patient"
      ? (patient?.profile_picture ?? null)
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
    actions.push({
      href: "/(app)/doctor-appointments" as Href,
      label: "Manage appointments",
      description: "Review and manage patient bookings.",
      symbol: ACTION_SYMBOLS.appointments,
    });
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
        <Text style={[styles.pageTitle, { color: theme.text }]}>
          Your profile
        </Text>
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
                <Text
                  style={[styles.detailLabel, { color: theme.textSecondary }]}
                >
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
>>>>>>> Stashed changes
}
const styles = StyleSheet.create({
  container: { flexGrow: 1, padding: 20, gap: 12 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8 },
  profileHero: { alignItems: 'center', borderWidth: 1, borderRadius: 18, padding: 20, gap: 8 },
  image: { width: 80, height: 80, borderRadius: 40, alignSelf: 'center', backgroundColor: '#BFE3DE' },
  title: { fontSize: 28, fontWeight: '700', textAlign: 'center' },
  link: { color: '#1769aa', paddingVertical: 10 },
  signInLink: { color: '#1769aa', fontSize: 16, fontWeight: '700', paddingVertical: 12 },
  error: { color: '#b00020' },
});
