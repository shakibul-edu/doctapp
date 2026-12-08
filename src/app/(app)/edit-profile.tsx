import { Redirect } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { File } from 'expo-file-system';
import DateTimePicker, {
  type DateTimePickerChangeEvent,
} from '@react-native-community/datetimepicker';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';

import { domainApi } from '@/api/domain';
import { mediaUrl } from '@/config/api';
import { Brand, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/auth';
import { useTheme } from '@/hooks/use-theme';
import type { PatientProfile } from '@/types/domain';
import { errorMessage, roleName } from '@/utils/domain';

const PERSON_SYMBOL: SymbolViewProps['name'] = {
  ios: 'person.crop.circle.fill',
  android: 'account_circle',
  web: 'account_circle',
};

export default function EditProfileScreen() {
  const theme = useTheme();
  const { user, refreshUser } = useAuth();
  const [profile, setProfile] = useState<PatientProfile | null>(null);
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [gender, setGender] = useState('');
  const [address, setAddress] = useState('');
  const [emergencyName, setEmergencyName] = useState('');
  const [emergencyPhone, setEmergencyPhone] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [image, setImage] = useState<ImagePicker.ImagePickerAsset | null>(null);
  const [failedImageUri, setFailedImageUri] = useState<string | null>(null);
  const [showDatePicker, setShowDatePicker] = useState(false);

  const parsedBirthDate = dateOfBirth
    ? new Date(`${dateOfBirth}T12:00:00`)
    : new Date(2000, 0, 1);

  const onBirthDateChange = (
    _event: DateTimePickerChangeEvent,
    selectedDate: Date,
  ) => {
    if (Platform.OS !== 'ios') setShowDatePicker(false);
    if (!selectedDate) return;
    const year = selectedDate.getFullYear();
    const month = String(selectedDate.getMonth() + 1).padStart(2, '0');
    const day = String(selectedDate.getDate()).padStart(2, '0');
    setDateOfBirth(`${year}-${month}-${day}`);
  };

  useEffect(() => {
    if (!user || roleName(user.role) !== 'patient') return;
    domainApi
      .patientMe()
      .then((value) => {
        setProfile(value);
        setDateOfBirth(value.date_of_birth ?? '');
        setGender(value.gender ?? '');
        setAddress(value.address ?? '');
        setEmergencyName(value.emergency_contact_name ?? '');
        setEmergencyPhone(value.emergency_contact_phone ?? '');
      })
      .catch((reason) =>
        setMessage(errorMessage(reason, 'Unable to load your profile.')),
      )
      .finally(() => setLoading(false));
  }, [user]);

  if (!user) return null;
  if (roleName(user.role) !== 'patient') {
    return <Redirect href="/(app)/(tabs)/profile" />;
  }

  const pickImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      quality: 0.8,
    });
    if (!result.canceled) {
      setImage(result.assets[0]);
      setFailedImageUri(null);
    }
  };

  const submit = async () => {
    setMessage('');
    if (emergencyPhone && emergencyPhone.replace(/\D/g, '').length < 7) {
      setMessage('Enter a valid emergency contact phone.');
      return;
    }
    setSaving(true);
    try {
      const body = new FormData();
      body.append('date_of_birth', dateOfBirth);
      body.append('gender', gender);
      body.append('address', address);
      body.append('emergency_contact_name', emergencyName);
      body.append('emergency_contact_phone', emergencyPhone);
      if (image) body.append('profile_picture', new File(image.uri) as unknown as Blob);
      await domainApi.updatePatientMe(body);
      await refreshUser();
      setMessage('Profile updated.');
    } catch (reason) {
      setMessage(errorMessage(reason, 'Unable to update your profile.'));
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <View style={[styles.center, { backgroundColor: theme.background }]}>
        <ActivityIndicator color={Brand.primary} />
        <Text style={{ color: theme.textSecondary }}>Loading profile...</Text>
      </View>
    );
  }

  const picture = image?.uri || mediaUrl(profile?.profile_picture ?? null);
  const inputStyle = [
    styles.input,
    {
      backgroundColor: theme.background,
      borderColor: theme.backgroundSelected,
      color: theme.text,
    },
  ];

  return (
    <ScrollView
      style={{ backgroundColor: theme.background }}
      contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.content}>
        <View style={styles.heading}>
          <Text style={[styles.title, { color: theme.text }]}>
            Edit patient profile
          </Text>
          <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
            Keep your personal and emergency contact details up to date.
          </Text>
        </View>

        <View
          style={[
            styles.photoCard,
            {
              backgroundColor: theme.backgroundElement,
              borderColor: theme.backgroundSelected,
            },
          ]}
        >
          <View style={styles.avatar}>
            {picture && picture !== failedImageUri ? (
              <Image
                source={{ uri: picture }}
                style={styles.avatarImage}
                onError={() => setFailedImageUri(picture)}
              />
            ) : (
              <SymbolView
                name={PERSON_SYMBOL}
                size={52}
                tintColor={Brand.primary}
              />
            )}
          </View>
          <View style={styles.photoCopy}>
            <Text style={[styles.photoTitle, { color: theme.text }]}>
              Profile picture
            </Text>
            <Text style={[styles.photoHint, { color: theme.textSecondary }]}>
              Choose a clear photo so your care team can recognize you.
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            disabled={saving}
            onPress={() => void pickImage()}
            style={({ pressed }) => [
              styles.photoButton,
              pressed && styles.pressed,
              saving && styles.disabled,
            ]}
          >
            <Text style={styles.photoButtonText}>Choose</Text>
          </Pressable>
        </View>

        <View
          style={[
            styles.formCard,
            {
              backgroundColor: theme.backgroundElement,
              borderColor: theme.backgroundSelected,
            },
          ]}
        >
          <Text style={[styles.sectionTitle, { color: theme.text }]}>
            Personal details
          </Text>
          <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>
            Date of birth
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Choose date of birth"
            onPress={() => setShowDatePicker(true)}
            style={[
              styles.dateButton,
              {
                backgroundColor: theme.background,
                borderColor: theme.backgroundSelected,
              },
            ]}
          >
            <Text
              style={[
                styles.dateText,
                { color: dateOfBirth ? theme.text : theme.textSecondary },
              ]}
            >
              {dateOfBirth || 'Choose date of birth'}
            </Text>
            <SymbolView
              name={{
                ios: 'calendar',
                android: 'calendar_month',
                web: 'calendar_month',
              }}
              size={20}
              tintColor={theme.textSecondary}
            />
          </Pressable>
          {showDatePicker ? (
            <DateTimePicker
              value={
                Number.isNaN(parsedBirthDate.getTime())
                  ? new Date(2000, 0, 1)
                  : parsedBirthDate
              }
              mode="date"
              display={Platform.OS === 'ios' ? 'spinner' : 'default'}
              maximumDate={new Date()}
              onValueChange={onBirthDateChange}
              onDismiss={() => setShowDatePicker(false)}
            />
          ) : null}
          <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>
            Gender
          </Text>
          <TextInput
            accessibilityLabel="Gender"
            onChangeText={setGender}
            placeholder="Gender"
            placeholderTextColor={theme.textSecondary}
            style={inputStyle}
            value={gender}
          />
          <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>
            Address
          </Text>
          <TextInput
            accessibilityLabel="Address"
            multiline
            onChangeText={setAddress}
            placeholder="Address"
            placeholderTextColor={theme.textSecondary}
            style={[inputStyle, styles.multiline]}
            textAlignVertical="top"
            value={address}
          />
        </View>

        <View
          style={[
            styles.formCard,
            {
              backgroundColor: theme.backgroundElement,
              borderColor: theme.backgroundSelected,
            },
          ]}
        >
          <Text style={[styles.sectionTitle, { color: theme.text }]}>
            Emergency contact
          </Text>
          <TextInput
            accessibilityLabel="Emergency contact name"
            onChangeText={setEmergencyName}
            placeholder="Contact name"
            placeholderTextColor={theme.textSecondary}
            style={inputStyle}
            value={emergencyName}
          />
          <TextInput
            accessibilityLabel="Emergency contact phone"
            keyboardType="phone-pad"
            onChangeText={setEmergencyPhone}
            placeholder="Contact phone"
            placeholderTextColor={theme.textSecondary}
            style={inputStyle}
            value={emergencyPhone}
          />
        </View>

        {!!message && (
          <Text
            accessibilityRole="alert"
            style={message === 'Profile updated.' ? styles.success : styles.error}
          >
            {message}
          </Text>
        )}

        <Pressable
          accessibilityRole="button"
          disabled={saving}
          onPress={() => void submit()}
          style={({ pressed }) => [
            styles.saveButton,
            saving && styles.disabled,
            pressed && !saving && styles.pressed,
          ]}
        >
          {saving ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.saveButtonText}>Save changes</Text>
          )}
        </Pressable>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    padding: Spacing.three,
    paddingBottom: Spacing.five,
  },
  content: {
    width: '100%',
    maxWidth: 720,
    alignSelf: 'center',
    gap: Spacing.three,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
  },
  heading: { gap: Spacing.one },
  title: { fontSize: 26, fontWeight: '800' },
  subtitle: { fontSize: 14, lineHeight: 20 },
  photoCard: {
    minHeight: 104,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 16,
    padding: Spacing.two,
    gap: Spacing.two,
  },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: Brand.softMint,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImage: { width: 64, height: 64, borderRadius: 32 },
  photoCopy: { flex: 1, gap: Spacing.one },
  photoTitle: { fontSize: 14, fontWeight: '700' },
  photoHint: { fontSize: 12, lineHeight: 16 },
  photoButton: {
    minHeight: 40,
    borderRadius: 12,
    backgroundColor: Brand.softMint,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.two,
  },
  photoButtonText: { color: Brand.primaryDark, fontSize: 13, fontWeight: '700' },
  formCard: {
    borderWidth: 1,
    borderRadius: 16,
    padding: Spacing.three,
    gap: Spacing.two,
  },
  sectionTitle: { fontSize: 17, fontWeight: '700', marginBottom: Spacing.one },
  fieldLabel: { fontSize: 13, fontWeight: '600', marginBottom: -Spacing.one },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: Spacing.two,
    fontSize: 15,
  },
  multiline: { minHeight: 88, paddingTop: Spacing.two },
  dateButton: {
    minHeight: 48,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: Spacing.two,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  dateText: { fontSize: 15 },
  saveButton: {
    minHeight: 52,
    borderRadius: 14,
    backgroundColor: Brand.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveButtonText: { color: '#fff', fontSize: 15, fontWeight: '700' },
  error: {
    color: Brand.danger,
    backgroundColor: '#FFF0F1',
    borderRadius: 12,
    padding: Spacing.two,
    textAlign: 'center',
  },
  success: {
    color: Brand.primaryDark,
    backgroundColor: Brand.softMint,
    borderRadius: 12,
    padding: Spacing.two,
    textAlign: 'center',
  },
  disabled: { opacity: 0.6 },
  pressed: { opacity: 0.75 },
});
