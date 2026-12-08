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

  const disabled = !email.trim() || !password || submitting || loading;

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
          <Text style={[styles.title, { color: theme.text }]}>Welcome back</Text>
          <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
            Sign in to manage your healthcare in one place.
          </Text>
        </View>

        <View style={styles.form}>
          <TextInput
            accessibilityLabel="Email"
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
            onChangeText={setEmail}
            placeholder="Email address"
            placeholderTextColor={theme.textSecondary}
            returnKeyType="next"
            style={[
              styles.input,
              {
                backgroundColor: theme.backgroundElement,
                borderColor: theme.backgroundSelected,
                color: theme.text,
              },
            ]}
            value={email}
          />
          <TextInput
            accessibilityLabel="Password"
            autoCapitalize="none"
            onChangeText={setPassword}
            onSubmitEditing={() => {
              if (!disabled) void submit();
            }}
            placeholder="Password"
            placeholderTextColor={theme.textSecondary}
            returnKeyType="go"
            secureTextEntry
            style={[
              styles.input,
              {
                backgroundColor: theme.backgroundElement,
                borderColor: theme.backgroundSelected,
                color: theme.text,
              },
            ]}
            value={password}
          />
        </View>

        <Link href="/forgot-password" asChild>
          <Pressable accessibilityRole="button" style={styles.forgotLink}>
            <Text style={styles.linkText}>Forgot password?</Text>
          </Pressable>
        </Link>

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
          {submitting || loading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.primaryButtonText}>Sign in</Text>
          )}
        </Pressable>

        <View style={styles.footer}>
          <Text style={[styles.footerText, { color: theme.textSecondary }]}>
            New to DocTapp?
          </Text>
          <Link href="/register" asChild>
            <Pressable accessibilityRole="button">
              <Text style={styles.linkText}>Create an account</Text>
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
    gap: Spacing.three,
  },
  brandMark: {
    width: 64,
    height: 64,
    borderRadius: 22,
    backgroundColor: Brand.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandInitial: { color: '#fff', fontSize: 34, fontWeight: '800' },
  heading: { gap: Spacing.one },
  eyebrow: { fontSize: 12, fontWeight: '800', letterSpacing: 1.4 },
  title: { fontSize: 30, fontWeight: '800' },
  subtitle: { fontSize: 15, lineHeight: 22 },
  form: { gap: Spacing.two },
  input: {
    minHeight: 54,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: Spacing.three,
    fontSize: 15,
  },
  forgotLink: { alignSelf: 'flex-end', paddingVertical: Spacing.one },
  linkText: { color: Brand.primary, fontSize: 14, fontWeight: '700' },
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
    paddingTop: Spacing.two,
  },
  footerText: { fontSize: 14 },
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
