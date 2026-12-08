import { Link } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { Brand, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/auth';
import { useTheme } from '@/hooks/use-theme';

const FIELDS = [
  { key: 'first_name', label: 'First name', autoCapitalize: 'words' as const },
  { key: 'last_name', label: 'Last name', autoCapitalize: 'words' as const },
  { key: 'email', label: 'Email address', autoCapitalize: 'none' as const },
  { key: 'phone_number', label: 'Phone number', autoCapitalize: 'none' as const },
  { key: 'password', label: 'Password', autoCapitalize: 'none' as const },
] as const;

export default function RegisterScreen() {
  const theme = useTheme();
  const { signUp, error } = useAuth();
  const [values, setValues] = useState({
    email: '',
    password: '',
    first_name: '',
    last_name: '',
    phone_number: '',
  });
  const [submitting, setSubmitting] = useState(false);

  const update = (key: keyof typeof values, value: string) =>
    setValues((current) => ({ ...current, [key]: value }));

  const submit = async () => {
    setSubmitting(true);
    try {
      await signUp(values);
    } catch {
      // signUp stores the user-facing message in auth context.
    } finally {
      setSubmitting(false);
    }
  };

  const disabled =
    !values.email.trim() ||
    !values.password ||
    !values.first_name.trim() ||
    submitting;

  return (
    <ScrollView
      contentContainerStyle={[
        styles.container,
        { backgroundColor: theme.background },
      ]}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.content}>
        <View style={styles.brandMark}>
          <Text style={styles.brandInitial}>D</Text>
        </View>
        <View style={styles.heading}>
          <Text style={[styles.eyebrow, { color: Brand.primary }]}>DOCTAPP</Text>
          <Text style={[styles.title, { color: theme.text }]}>
            Create your account
          </Text>
          <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
            Join DocTapp to manage your care and appointments.
          </Text>
        </View>

        <View
          style={[
            styles.roleCard,
            {
              backgroundColor: theme.backgroundElement,
              borderColor: theme.backgroundSelected,
            },
          ]}
        >
          <Text style={[styles.roleTitle, { color: theme.text }]}>
            Account type
          </Text>
          <View style={styles.patientBadge}>
            <Text style={styles.patientBadgeText}>Patient</Text>
          </View>
          <Text style={[styles.roleHint, { color: theme.textSecondary }]}>
            Public registration creates a patient account. Doctor and assistant
            roles are assigned and approved by the backend administrator.
          </Text>
        </View>

        <View style={styles.form}>
          {FIELDS.map(({ key, label, autoCapitalize }) => (
            <TextInput
              key={key}
              accessibilityLabel={label}
              autoCapitalize={autoCapitalize}
              autoCorrect={false}
              keyboardType={
                key === 'email'
                  ? 'email-address'
                  : key === 'phone_number'
                    ? 'phone-pad'
                    : 'default'
              }
              onChangeText={(value) => update(key, value)}
              placeholder={label}
              placeholderTextColor={theme.textSecondary}
              secureTextEntry={key === 'password'}
              style={[
                styles.input,
                {
                  backgroundColor: theme.backgroundElement,
                  borderColor: theme.backgroundSelected,
                  color: theme.text,
                },
              ]}
              value={values[key]}
            />
          ))}
        </View>

        {!!error && (
          <Text accessibilityRole="alert" style={styles.error}>
            {error}
          </Text>
        )}

        <Pressable
          accessibilityRole="button"
          disabled={disabled}
          onPress={() => void submit()}
          style={({ pressed }) => [
            styles.primaryButton,
            disabled && styles.disabled,
            pressed && !disabled && styles.pressed,
          ]}
        >
          {submitting ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.primaryButtonText}>Create account</Text>
          )}
        </Pressable>

        <View style={styles.footer}>
          <Text style={[styles.footerText, { color: theme.textSecondary }]}>
            Already have an account?
          </Text>
          <Link href="/login" asChild>
            <Pressable accessibilityRole="button">
              <Text style={styles.linkText}>Sign in</Text>
            </Pressable>
          </Link>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: Spacing.four,
  },
  content: {
    width: '100%',
    maxWidth: 440,
    alignSelf: 'center',
    paddingVertical: Spacing.four,
    gap: Spacing.three,
  },
  brandMark: {
    width: 56,
    height: 56,
    borderRadius: 20,
    backgroundColor: Brand.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandInitial: { color: '#fff', fontSize: 30, fontWeight: '800' },
  heading: { gap: Spacing.one },
  eyebrow: { fontSize: 12, fontWeight: '800', letterSpacing: 1.4 },
  title: { fontSize: 28, fontWeight: '800' },
  subtitle: { fontSize: 15, lineHeight: 22 },
  roleCard: {
    borderWidth: 1,
    borderRadius: 16,
    padding: Spacing.three,
    gap: Spacing.two,
  },
  roleTitle: { fontSize: 14, fontWeight: '700' },
  patientBadge: {
    alignSelf: 'flex-start',
    borderRadius: 999,
    backgroundColor: Brand.softMint,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  patientBadgeText: { color: Brand.primaryDark, fontSize: 13, fontWeight: '700' },
  roleHint: { fontSize: 13, lineHeight: 19 },
  form: { gap: Spacing.two },
  input: {
    minHeight: 52,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: Spacing.three,
    fontSize: 15,
  },
  primaryButton: {
    minHeight: 54,
    borderRadius: 14,
    backgroundColor: Brand.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryButtonText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: Spacing.one,
    paddingBottom: Spacing.three,
  },
  footerText: { fontSize: 14 },
  linkText: { color: Brand.primary, fontSize: 14, fontWeight: '700' },
  error: {
    color: Brand.danger,
    backgroundColor: '#FFF0F1',
    borderRadius: 12,
    padding: Spacing.two,
    textAlign: 'center',
  },
  disabled: { opacity: 0.6 },
  pressed: { opacity: 0.75 },
});
