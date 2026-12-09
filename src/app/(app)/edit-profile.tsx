import { Redirect } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Image, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { File } from 'expo-file-system';
import DateTimePicker, { type DateTimePickerChangeEvent } from '@react-native-community/datetimepicker';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';

import { domainApi } from '@/api/domain';
import { mediaUrl } from '@/config/api';
import { Brand, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/auth';
import { useTheme } from '@/hooks/use-theme';
import type { PatientProfile } from '@/types/domain';
import { errorMessage, roleName } from '@/utils/domain';

type ProfileSymbol = SymbolViewProps['name'];

const EDIT_SYMBOL: ProfileSymbol = {
  ios: 'pencil',
  android: 'edit',
  web: 'edit',
};
const PERSON_SYMBOL: ProfileSymbol = {
  ios: 'person.crop.circle.fill',
  android: 'account_circle',
  web: 'account_circle',
};
const CAMERA_SYMBOL: ProfileSymbol = {
  ios: 'camera.fill',
  android: 'photo_camera',
  web: 'photo_camera',
};
const CALENDAR_SYMBOL: ProfileSymbol = {
  ios: 'calendar',
  android: 'calendar_month',
  web: 'calendar_month',
};
const SAVE_SYMBOL: ProfileSymbol = {
  ios: 'checkmark',
  android: 'check',
  web: 'check',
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
  const [profileImageFailed, setProfileImageFailed] = useState(false);
  const [showDatePicker, setShowDatePicker] = useState(false);

  const parsedBirthDate = dateOfBirth
    ? new Date(`${dateOfBirth}T12:00:00`)
    : new Date(2000, 0, 1);

  const onBirthDateChange = (_event: DateTimePickerChangeEvent, selectedDate: Date) => {
    if (Platform.OS !== 'ios') setShowDatePicker(false);
    if (!selectedDate) return;
    const year = selectedDate.getFullYear();
    const month = String(selectedDate.getMonth() + 1).padStart(2, '0');
    const day = String(selectedDate.getDate()).padStart(2, '0');
    setDateOfBirth(`${year}-${month}-${day}`);
  };

  useEffect(() => {
    if (!user || roleName(user.role) !== 'patient') return;
    domainApi.patientMe().then((value) => {
      setProfile(value);
      setDateOfBirth(value.date_of_birth ?? '');
      setGender(value.gender ?? '');
      setAddress(value.address ?? '');
      setEmergencyName(value.emergency_contact_name ?? '');
      setEmergencyPhone(value.emergency_contact_phone ?? '');
    }).catch((reason) => setMessage(errorMessage(reason, 'Unable to load your profile.')))
      .finally(() => setLoading(false));
  }, [user]);

  if (!user) return null;
  if (roleName(user.role) !== 'patient') return <Redirect href="/(app)/(tabs)/profile" />;

  const pickImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, quality: 0.8 });
    if (!result.canceled) {
      setImage(result.assets[0]);
      setProfileImageFailed(false);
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

  if (loading) return (
    <View style={[styles.center, { backgroundColor: theme.background }]}>
      <ActivityIndicator color={Brand.primary} />
      <Text style={{ color: theme.textSecondary }}>Loading profile...</Text>
    </View>
  );
  const picture = image?.uri || mediaUrl(profile?.profile_picture ?? null);
  const inputStyle = [
    styles.input,
    {
      color: theme.text,
      backgroundColor: theme.backgroundElement,
      borderColor: theme.backgroundSelected,
    },
  ];

  return (
    <ScrollView
      style={{ backgroundColor: theme.background }}
      contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled">
      <View style={styles.header}>
        <View style={styles.headerTag}>
          <SymbolView name={EDIT_SYMBOL} size={14} tintColor={Brand.primary} />
          <Text style={styles.headerTagText}>ACCOUNT SETTINGS</Text>
        </View>
        <Text style={[styles.title, { color: theme.text }]}>Edit profile</Text>
        <Text style={{ color: theme.textSecondary }}>
          Keep your personal details and emergency contact up to date.
        </Text>
      </View>

      <View style={[styles.profileCard, { backgroundColor: theme.backgroundElement, borderColor: theme.backgroundSelected }]}>
        <View style={styles.avatar}>
          {picture && !profileImageFailed ? (
            <Image
              source={{ uri: picture }}
              style={styles.image}
              onError={() => setProfileImageFailed(true)}
            />
          ) : (
            <SymbolView name={PERSON_SYMBOL} size={36} tintColor={Brand.primary} />
          )}
        </View>
        <View style={styles.profileInfo}>
          <Text numberOfLines={1} style={[styles.profileName, { color: theme.text }]}>
            {[user.first_name, user.last_name].filter(Boolean).join(' ') || user.email}
          </Text>
          <Text numberOfLines={1} style={{ color: theme.textSecondary }}>{user.email}</Text>
        </View>
        <Pressable
          style={({ pressed }) => [
            styles.photoButton,
            { borderColor: theme.backgroundSelected },
            pressed && styles.pressed,
          ]}
          onPress={() => void pickImage()}
          disabled={saving}
          accessibilityRole="button"
          accessibilityLabel="Choose profile picture">
          <SymbolView name={CAMERA_SYMBOL} size={16} tintColor={Brand.primary} />
          <Text style={styles.photoButtonText}>Change photo</Text>
        </Pressable>
      </View>

      <View style={styles.sectionHeader}>
        <Text style={[styles.sectionTitle, { color: theme.text }]}>Personal details</Text>
        <Text style={{ color: theme.textSecondary }}>Your information helps us personalize your care.</Text>
      </View>
      <View style={[styles.formCard, { backgroundColor: theme.backgroundElement, borderColor: theme.backgroundSelected }]}>
        <View style={styles.field}>
          <Text style={[styles.label, { color: theme.text }]}>Date of birth</Text>
          <Pressable
            style={({ pressed }) => [
              styles.dateButton,
              { backgroundColor: theme.background, borderColor: theme.backgroundSelected },
              pressed && styles.pressed,
            ]}
            onPress={() => setShowDatePicker(true)}
            accessibilityRole="button"
            accessibilityLabel="Choose date of birth">
            <SymbolView name={CALENDAR_SYMBOL} size={18} tintColor={Brand.primary} />
            <Text style={[styles.dateText, { color: dateOfBirth ? theme.text : theme.textSecondary }]}>
              {dateOfBirth || 'Choose date of birth'}
            </Text>
            <SymbolView name={{ ios: 'chevron.down', android: 'expand_more', web: 'expand_more' }} size={18} tintColor={theme.textSecondary} />
          </Pressable>
        </View>
        {showDatePicker && <DateTimePicker
          value={Number.isNaN(parsedBirthDate.getTime()) ? new Date(2000, 0, 1) : parsedBirthDate}
          mode="date"
          display={Platform.OS === 'ios' ? 'spinner' : 'default'}
          maximumDate={new Date()}
          onValueChange={onBirthDateChange}
          onDismiss={() => setShowDatePicker(false)}
        />}
        <View style={styles.field}>
          <Text style={[styles.label, { color: theme.text }]}>Gender</Text>
          <TextInput
            style={inputStyle}
            value={gender}
            onChangeText={setGender}
            placeholder="Enter your gender"
            placeholderTextColor={theme.textSecondary}
            accessibilityLabel="Gender"
          />
        </View>
        <View style={styles.field}>
          <Text style={[styles.label, { color: theme.text }]}>Address</Text>
          <TextInput
            style={[inputStyle, styles.multiline]}
            value={address}
            onChangeText={setAddress}
            placeholder="Enter your address"
            placeholderTextColor={theme.textSecondary}
            multiline
            accessibilityLabel="Address"
          />
        </View>
      </View>

      <View style={styles.sectionHeader}>
        <Text style={[styles.sectionTitle, { color: theme.text }]}>Emergency contact</Text>
        <Text style={{ color: theme.textSecondary }}>Someone we can reach if you need support.</Text>
      </View>
      <View style={[styles.formCard, { backgroundColor: theme.backgroundElement, borderColor: theme.backgroundSelected }]}>
        <View style={styles.field}>
          <Text style={[styles.label, { color: theme.text }]}>Contact name</Text>
          <TextInput
            style={inputStyle}
            value={emergencyName}
            onChangeText={setEmergencyName}
            placeholder="Enter contact name"
            placeholderTextColor={theme.textSecondary}
            accessibilityLabel="Emergency contact name"
          />
        </View>
        <View style={styles.field}>
          <Text style={[styles.label, { color: theme.text }]}>Phone number</Text>
          <TextInput
            style={inputStyle}
            value={emergencyPhone}
            onChangeText={setEmergencyPhone}
            placeholder="Enter phone number"
            placeholderTextColor={theme.textSecondary}
            keyboardType="phone-pad"
            accessibilityLabel="Emergency contact phone"
          />
        </View>
      </View>

      {!!message && (
        <View
          style={[
            styles.messageCard,
            {
              backgroundColor: theme.backgroundElement,
              borderColor: message === 'Profile updated.' ? Brand.primary : Brand.danger,
            },
          ]}>
          <SymbolView
            name={message === 'Profile updated.'
              ? { ios: 'checkmark.circle.fill', android: 'check_circle', web: 'check_circle' }
              : { ios: 'exclamationmark.circle.fill', android: 'error', web: 'error' }}
            size={20}
            tintColor={message === 'Profile updated.' ? Brand.primary : Brand.danger}
          />
          <Text style={[styles.messageText, { color: theme.text }]}>{message}</Text>
        </View>
      )}
      <Pressable
        style={({ pressed }) => [
          styles.saveButton,
          saving && styles.disabledButton,
          pressed && !saving && styles.savePressed,
        ]}
        onPress={() => void submit()}
        disabled={saving}
        accessibilityRole="button">
        {saving
          ? <ActivityIndicator color="#fff" />
          : <>
            <SymbolView name={SAVE_SYMBOL} size={18} tintColor="#fff" />
            <Text style={styles.saveButtonText}>Save changes</Text>
          </>}
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, padding: Spacing.three, paddingBottom: Spacing.five, gap: Spacing.three },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.two },
  header: { gap: Spacing.one, marginBottom: Spacing.one },
  headerTag: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one, marginBottom: Spacing.one },
  headerTagText: { color: Brand.primary, fontSize: 11, fontWeight: '800', letterSpacing: 1 },
  title: { fontSize: 28, fontWeight: '800' },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    borderWidth: 1,
    borderRadius: 20,
    padding: Spacing.three,
    shadowColor: '#10201E',
    shadowOpacity: 0.05,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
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
  image: { width: 64, height: 64, borderRadius: 32 },
  profileInfo: { flex: 1, minWidth: 0, gap: Spacing.one },
  profileName: { fontSize: 16, fontWeight: '700' },
  photoButton: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 12,
  },
  photoButtonText: { color: Brand.primary, fontSize: 12, fontWeight: '700' },
  sectionHeader: { gap: Spacing.one, marginBottom: -Spacing.two },
  sectionTitle: { fontSize: 18, fontWeight: '700' },
  formCard: {
    borderWidth: 1,
    borderRadius: 18,
    padding: Spacing.three,
    gap: Spacing.three,
    shadowColor: '#10201E',
    shadowOpacity: 0.04,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 1,
  },
  field: { gap: Spacing.one },
  label: { fontSize: 13, fontWeight: '700' },
  input: { minHeight: 52, borderWidth: 1, borderRadius: 14, paddingHorizontal: 14, fontSize: 14 },
  multiline: { minHeight: 96, paddingVertical: 12, textAlignVertical: 'top' },
  dateButton: {
    minHeight: 52,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  dateText: { flex: 1, fontSize: 14 },
  messageCard: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
  },
  messageText: { flex: 1, fontSize: 14, fontWeight: '600' },
  saveButton: {
    minHeight: 54,
    flexDirection: 'row',
    gap: Spacing.two,
    borderRadius: 16,
    backgroundColor: Brand.primary,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: Brand.primary,
    shadowOpacity: 0.2,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  disabledButton: { opacity: 0.65 },
  savePressed: { opacity: 0.88, transform: [{ scale: 0.99 }] },
  pressed: { opacity: 0.72 },
  saveButtonText: { color: '#fff', fontSize: 16, fontWeight: '700' },
});
