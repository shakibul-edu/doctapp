import { Redirect, useFocusEffect } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { File } from 'expo-file-system';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';

import { domainApi } from '@/api/domain';
import { SpecialtyMultiSelect, type SpecialtyChoice } from '@/components/specialty-multi-select';
import { mediaUrl } from '@/config/api';
import { Brand, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/auth';
import { useFilterOptions } from '@/hooks/use-filter-options';
import { useTheme } from '@/hooks/use-theme';
import type { Doctor, DoctorSpecialtyValue } from '@/types/domain';
import { errorMessage, roleName } from '@/utils/domain';

const PERSON_SYMBOL: SymbolViewProps['name'] = {
  ios: 'person.crop.circle.fill',
  android: 'account_circle',
  web: 'account_circle',
};

function specialtyId(value: DoctorSpecialtyValue): string {
  return typeof value === 'string' ? value : value.id;
}

export default function DoctorProfileScreen() {
  const theme = useTheme();
  const { user } = useAuth();
  const isDoctor = Boolean(user && roleName(user.role) === 'doctor');
  const userId = user?.id;
  const filterOptions = useFilterOptions(isDoctor);
  const [doctor, setDoctor] = useState<Doctor | null>(null);
  const [professionalName, setProfessionalName] = useState('');
  const [bio, setBio] = useState('');
  const [specialties, setSpecialties] = useState<string[]>([]);
  const [qualifications, setQualifications] = useState('');
  const [experience, setExperience] = useState('');
  const [registration, setRegistration] = useState('');
  const [fee, setFee] = useState('');
  const [languages, setLanguages] = useState('');
  const [image, setImage] = useState<ImagePicker.ImagePickerAsset | null>(null);
  const [failedImageUri, setFailedImageUri] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');

  useFocusEffect(
    useCallback(() => {
      if (!isDoctor || userId == null) {
        setLoading(false);
        return;
      }
      let active = true;
      setLoading(true);
      setMessage('');
      domainApi
        .doctorMe()
        .then((value) => {
          if (!active) return;
          setDoctor(value);
          setProfessionalName(value.professional_name ?? '');
          setBio(value.bio ?? '');
          setSpecialties((value.specialties ?? []).map(specialtyId));
          setQualifications(value.qualifications ?? '');
          setExperience(String(value.experience_years ?? ''));
          setRegistration(value.medical_registration_number ?? '');
          setFee(
            typeof value.consultation_fee === 'number'
              ? String(value.consultation_fee)
              : value.consultation_fee ?? '',
          );
          setLanguages(
            Array.isArray(value.languages)
              ? value.languages.join(', ')
              : typeof value.languages === 'string'
                ? value.languages
                : '',
          );
        })
        .catch((reason) => {
          if (active) {
            setMessage(errorMessage(reason, 'Unable to load doctor profile.'));
          }
        })
        .finally(() => {
          if (active) setLoading(false);
        });
      return () => {
        active = false;
      };
    }, [isDoctor, userId]),
  );

  if (!user) return null;
  if (roleName(user.role) !== 'doctor') {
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
    if (!professionalName.trim() || specialties.length === 0 || !registration.trim()) {
      setMessage(
        'Professional name, at least one specialty, and registration number are required.',
      );
      return;
    }
    setSaving(true);
    try {
      await domainApi.updateDoctorMe({
        professional_name: professionalName,
        bio,
        specialties,
        qualifications,
        ...(experience ? { experience_years: Number(experience) } : {}),
        medical_registration_number: registration,
        ...(fee ? { consultation_fee: fee } : {}),
        languages,
      });
      if (image) {
        const imageBody = new FormData();
        imageBody.append('profile_picture', new File(image.uri) as unknown as Blob);
        await domainApi.updateDoctorMe(imageBody);
      }
      setMessage('Doctor profile updated.');
    } catch (reason) {
      setMessage(errorMessage(reason, 'Unable to update doctor profile.'));
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <View style={[styles.center, { backgroundColor: theme.background }]}>
        <ActivityIndicator color={Brand.primary} />
        <Text style={{ color: theme.textSecondary }}>
          Loading doctor profile...
        </Text>
      </View>
    );
  }

  const picture = image?.uri || mediaUrl(doctor?.profile_picture ?? null);
  const specialtyOptions: SpecialtyChoice[] = [
    ...filterOptions.options.specialties,
  ];
  const knownSpecialtyIds = new Set(
    specialtyOptions.map((option) => option.id),
  );
  (doctor?.specialties ?? []).forEach((value) => {
    const id = specialtyId(value);
    if (!knownSpecialtyIds.has(id)) {
      specialtyOptions.push({
        id,
        name: typeof value === 'string' ? value : value.name,
        current: true,
      });
    }
  });

  const inputStyle = [
    styles.input,
    {
      color: theme.text,
      backgroundColor: theme.background,
      borderColor: theme.backgroundSelected,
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
            Manage doctor profile
          </Text>
          <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
            Keep your professional information and patient-facing profile current.
          </Text>
        </View>

        <View
          style={[
            styles.statusCard,
            {
              backgroundColor: theme.backgroundElement,
              borderColor: theme.backgroundSelected,
            },
          ]}
        >
          <View style={styles.statusMark}>
            <SymbolView
              name={{
                ios: 'checkmark.seal.fill',
                android: 'verified',
                web: 'verified',
              }}
              size={22}
              tintColor={Brand.primary}
            />
          </View>
          <View style={styles.statusCopy}>
            <Text style={[styles.statusTitle, { color: theme.text }]}>
              Verification status
            </Text>
            <Text style={[styles.statusValue, { color: Brand.primary }]}>
              {user.account_status === 'active'
                ? 'Approved'
                : user.account_status}
            </Text>
          </View>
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
              This photo appears on your doctor profile and in the app.
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            disabled={saving}
            onPress={() => void pickImage()}
            style={({ pressed }) => [
              styles.outlineButton,
              { borderColor: theme.backgroundSelected },
              pressed && styles.pressed,
              saving && styles.disabled,
            ]}
          >
            <Text style={[styles.outlineButtonText, { color: theme.text }]}>
              Choose
            </Text>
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
            Professional profile
          </Text>
          <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>
            Professional name
          </Text>
          <TextInput
            accessibilityLabel="Professional name"
            onChangeText={setProfessionalName}
            placeholder="Professional name"
            placeholderTextColor={theme.textSecondary}
            style={inputStyle}
            value={professionalName}
          />
          <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>
            Biography
          </Text>
          <TextInput
            accessibilityLabel="Biography"
            multiline
            onChangeText={setBio}
            placeholder="Tell patients about your practice"
            placeholderTextColor={theme.textSecondary}
            style={[inputStyle, styles.multiline]}
            textAlignVertical="top"
            value={bio}
          />
          <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>
            Specialties
          </Text>
          {filterOptions.loading ? (
            <View style={styles.optionState}>
              <ActivityIndicator color={Brand.primary} />
              <Text style={{ color: theme.textSecondary }}>
                Loading specialties...
              </Text>
            </View>
          ) : null}
          {!!filterOptions.error && (
            <View style={styles.optionState}>
              <Text style={styles.error}>{filterOptions.error}</Text>
              <Pressable
                accessibilityRole="button"
                onPress={() => void filterOptions.reload()}
                style={styles.retryButton}
              >
                <Text style={styles.retryButtonText}>Retry specialties</Text>
              </Pressable>
            </View>
          )}
          <SpecialtyMultiSelect
            options={specialtyOptions}
            selectedIds={specialties}
            onChange={setSpecialties}
            disabled={saving}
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
            Professional details
          </Text>
          <TextInput
            accessibilityLabel="Qualifications"
            multiline
            onChangeText={setQualifications}
            placeholder="Qualifications"
            placeholderTextColor={theme.textSecondary}
            style={[inputStyle, styles.multiline]}
            textAlignVertical="top"
            value={qualifications}
          />
          <TextInput
            accessibilityLabel="Years of experience"
            keyboardType="number-pad"
            onChangeText={setExperience}
            placeholder="Years of experience"
            placeholderTextColor={theme.textSecondary}
            style={inputStyle}
            value={experience}
          />
          <TextInput
            accessibilityLabel="Medical registration number"
            onChangeText={setRegistration}
            placeholder="Medical registration/license number"
            placeholderTextColor={theme.textSecondary}
            style={inputStyle}
            value={registration}
          />
          <TextInput
            accessibilityLabel="Consultation fee"
            keyboardType="decimal-pad"
            onChangeText={setFee}
            placeholder="Consultation fee"
            placeholderTextColor={theme.textSecondary}
            style={inputStyle}
            value={fee}
          />
          <TextInput
            accessibilityLabel="Languages"
            onChangeText={setLanguages}
            placeholder="Languages (comma separated)"
            placeholderTextColor={theme.textSecondary}
            style={inputStyle}
            value={languages}
          />
        </View>

        {!!message && (
          <Text
            accessibilityRole="alert"
            style={
              message === 'Doctor profile updated.'
                ? styles.success
                : styles.error
            }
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
  statusCard: {
    minHeight: 76,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 16,
    padding: Spacing.two,
    gap: Spacing.two,
  },
  statusMark: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: Brand.softMint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusCopy: { gap: Spacing.one },
  statusTitle: { fontSize: 13, fontWeight: '600' },
  statusValue: { fontSize: 14, fontWeight: '700', textTransform: 'capitalize' },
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
  outlineButton: {
    minHeight: 40,
    borderWidth: 1,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.two,
  },
  outlineButtonText: { fontSize: 13, fontWeight: '700' },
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
  optionState: { alignItems: 'center', gap: Spacing.two },
  retryButton: {
    minHeight: 42,
    borderRadius: 12,
    backgroundColor: Brand.softMint,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.three,
  },
  retryButtonText: { color: Brand.primaryDark, fontWeight: '700' },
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
