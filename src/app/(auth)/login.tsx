import { Link } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { Brand, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/auth';
import { useTheme } from '@/hooks/use-theme';

export default function LoginScreen() {
  const theme = useTheme();
  const { signIn, error, loading } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const submit = async () => {
    setSubmitting(true);
    try {
      await signIn(email.trim(), password);
    } catch {
      // signIn stores the user-facing message in auth context.
    } finally {
      setSubmitting(false);
    }
  };
  const disabled = submitting || loading || !email.trim() || !password;

  return (
    <View style={[styles.screen, { backgroundColor: theme.background }]}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <View style={styles.brandMark}><Text style={styles.brandInitial}>D</Text></View>
          <Text style={styles.brandName}>DocTapp</Text>
          <Text style={[styles.title, { color: theme.text }]}>Welcome back</Text>
          <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
            Sign in to continue to your care.
          </Text>
        </View>

        <View style={[styles.form, { backgroundColor: theme.backgroundElement, borderColor: theme.backgroundSelected }]}>
          <View style={styles.field}>
            <Text style={[styles.label, { color: theme.text }]}>Email address</Text>
            <TextInput
              autoCapitalize="none"
              autoComplete="email"
              keyboardType="email-address"
              placeholder="you@example.com"
              placeholderTextColor={theme.textSecondary}
              value={email}
              onChangeText={setEmail}
              style={[styles.input, { color: theme.text, backgroundColor: theme.background, borderColor: theme.backgroundSelected }]}
              accessibilityLabel="Email address"
              returnKeyType="next"
            />
          </View>
          <View style={styles.field}>
            <Text style={[styles.label, { color: theme.text }]}>Password</Text>
            <TextInput
              secureTextEntry
              autoComplete="current-password"
              placeholder="Enter your password"
              placeholderTextColor={theme.textSecondary}
              value={password}
              onChangeText={setPassword}
              style={[styles.input, { color: theme.text, backgroundColor: theme.background, borderColor: theme.backgroundSelected }]}
              accessibilityLabel="Password"
              returnKeyType="go"
              onSubmitEditing={() => {
                if (!disabled) void submit();
              }}
            />
          </View>

          <Link href="/forgot-password" style={styles.forgotLink}>Forgot password?</Link>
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
            {submitting || loading
              ? <ActivityIndicator color="#fff" />
              : <Text style={styles.primaryButtonText}>Sign in</Text>}
          </Pressable>
        </View>

        <View style={styles.footer}>
          <Text style={{ color: theme.textSecondary }}>New to DocTapp?</Text>
          <Link href="/register" style={styles.footerLink}>Create an account</Link>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  container: { flexGrow: 1, justifyContent: 'center', padding: Spacing.three, paddingVertical: Spacing.five, gap: Spacing.four },
  header: { alignItems: 'center', gap: Spacing.one },
  brandMark: { width: 56, height: 56, borderRadius: 28, backgroundColor: Brand.primary, alignItems: 'center', justifyContent: 'center', marginBottom: Spacing.one },
  brandInitial: { color: '#fff', fontSize: 30, fontWeight: '800' },
  brandName: { color: Brand.primary, fontSize: 16, fontWeight: '800', letterSpacing: 0.6 },
  title: { fontSize: 28, fontWeight: '800', marginTop: Spacing.two },
  subtitle: { fontSize: 14, textAlign: 'center' },
  form: { borderWidth: 1, borderRadius: 20, padding: Spacing.three, gap: Spacing.three, shadowColor: '#10201E', shadowOpacity: 0.06, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 2 },
  field: { gap: Spacing.one },
  label: { fontSize: 13, fontWeight: '600' },
  input: { minHeight: 50, borderWidth: 1, borderRadius: 14, paddingHorizontal: 14, fontSize: 15 },
  forgotLink: { color: Brand.primary, textAlign: 'right', fontWeight: '700', paddingVertical: Spacing.one },
  error: { color: Brand.danger, textAlign: 'center' },
  primaryButton: { minHeight: 52, borderRadius: 14, backgroundColor: Brand.primary, alignItems: 'center', justifyContent: 'center', shadowColor: Brand.primary, shadowOpacity: 0.2, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 3 },
  disabledButton: { opacity: 0.6 },
  pressedButton: { opacity: 0.88, transform: [{ scale: 0.99 }] },
  primaryButtonText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  footer: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: Spacing.one },
  footerLink: { color: Brand.primary, fontWeight: '700', paddingVertical: Spacing.two },
});
