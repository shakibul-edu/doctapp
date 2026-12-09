import { Link } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { Brand, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/auth';
import { useTheme } from '@/hooks/use-theme';

export default function RegisterScreen() {
  const theme = useTheme();
  const { signUp, error } = useAuth();
  const [values, setValues] = useState({ email: '', password: '', first_name: '', last_name: '', phone_number: '' });
  const [submitting, setSubmitting] = useState(false);
  const update = (key: keyof typeof values, value: string) => setValues((current) => ({ ...current, [key]: value }));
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
  const disabled = submitting || !values.email.trim() || !values.password || !values.first_name.trim();
  const fieldLabels = {
    first_name: 'First name',
    last_name: 'Last name',
    email: 'Email address',
    phone_number: 'Phone number',
    password: 'Password',
  } as const;

  return (
    <View style={[styles.screen, { backgroundColor: theme.background }]}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <View style={styles.brandMark}><Text style={styles.brandInitial}>D</Text></View>
          <Text style={styles.brandName}>DocTapp</Text>
          <Text style={[styles.title, { color: theme.text }]}>Create your account</Text>
          <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
            A few details to get started with better care.
          </Text>
        </View>

        <View style={[styles.form, { backgroundColor: theme.backgroundElement, borderColor: theme.backgroundSelected }]}>
          <View style={[styles.roleCard, { backgroundColor: theme.background, borderColor: theme.backgroundSelected }]}>
            <Text style={[styles.roleTitle, { color: theme.text }]}>Account type</Text>
            <Text style={styles.roleSelected}>Patient</Text>
            <Text style={[styles.roleHint, { color: theme.textSecondary }]}>
              Public registration creates a patient account. Doctor and assistant roles are assigned and approved by the backend administrator.
            </Text>
          </View>
          {(['first_name', 'last_name', 'email', 'phone_number', 'password'] as const).map((key) => (
            <View style={styles.field} key={key}>
              <Text style={[styles.label, { color: theme.text }]}>{fieldLabels[key]}</Text>
              <TextInput
                style={[styles.input, { color: theme.text, backgroundColor: theme.background, borderColor: theme.backgroundSelected }]}
                placeholder={key === 'email' ? 'you@example.com' : key === 'phone_number' ? 'Phone number' : fieldLabels[key]}
                placeholderTextColor={theme.textSecondary}
                secureTextEntry={key === 'password'}
                autoCapitalize={key === 'email' || key === 'phone_number' || key === 'password' ? 'none' : 'words'}
                autoComplete={
                  key === 'first_name' ? 'given-name'
                    : key === 'last_name' ? 'family-name'
                      : key === 'email' ? 'email'
                        : key === 'phone_number' ? 'tel'
                          : 'new-password'
                }
                keyboardType={key === 'email' ? 'email-address' : key === 'phone_number' ? 'phone-pad' : 'default'}
                value={values[key]}
                onChangeText={(value) => update(key, value)}
                accessibilityLabel={fieldLabels[key]}
              />
            </View>
          ))}
          {!!error && <Text style={styles.error}>{error}</Text>}
          <Pressable
            style={({ pressed }) => [
              styles.primaryButton,
              disabled && styles.disabledButton,
              pressed && !disabled && styles.pressedButton,
            ]}
            onPress={() => void submit()}
            disabled={disabled}
            accessibilityRole="button">
            {submitting
              ? <ActivityIndicator color="#fff" />
              : <Text style={styles.primaryButtonText}>Create account</Text>}
          </Pressable>
        </View>

        <View style={styles.footer}>
          <Text style={{ color: theme.textSecondary }}>Already have an account?</Text>
          <Link href="/login" style={styles.footerLink}>Sign in</Link>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  container: { flexGrow: 1, justifyContent: 'center', padding: Spacing.three, paddingVertical: Spacing.four, gap: Spacing.three },
  header: { alignItems: 'center', gap: Spacing.one },
  brandMark: { width: 52, height: 52, borderRadius: 26, backgroundColor: Brand.primary, alignItems: 'center', justifyContent: 'center', marginBottom: Spacing.one },
  brandInitial: { color: '#fff', fontSize: 28, fontWeight: '800' },
  brandName: { color: Brand.primary, fontSize: 15, fontWeight: '800', letterSpacing: 0.6 },
  title: { fontSize: 26, fontWeight: '800', marginTop: Spacing.one, textAlign: 'center' },
  subtitle: { fontSize: 14, textAlign: 'center' },
  form: { borderWidth: 1, borderRadius: 20, padding: Spacing.three, gap: Spacing.three, shadowColor: '#10201E', shadowOpacity: 0.06, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 2 },
  roleCard: { borderWidth: 1, borderRadius: 14, padding: Spacing.two, gap: Spacing.one },
  roleTitle: { fontWeight: '700' },
  roleSelected: { color: Brand.primary, fontSize: 16, fontWeight: '700' },
  roleHint: { fontSize: 12, lineHeight: 18 },
  field: { gap: Spacing.one },
  label: { fontSize: 13, fontWeight: '600' },
  input: { minHeight: 48, borderWidth: 1, borderRadius: 14, paddingHorizontal: 14, fontSize: 14 },
  error: { color: Brand.danger, textAlign: 'center' },
  primaryButton: { minHeight: 52, borderRadius: 14, backgroundColor: Brand.primary, alignItems: 'center', justifyContent: 'center', shadowColor: Brand.primary, shadowOpacity: 0.2, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 3 },
  disabledButton: { opacity: 0.6 },
  pressedButton: { opacity: 0.88, transform: [{ scale: 0.99 }] },
  primaryButtonText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  footer: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: Spacing.one },
  footerLink: { color: Brand.primary, fontWeight: '700', paddingVertical: Spacing.two },
});
