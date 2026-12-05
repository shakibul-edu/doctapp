import { Redirect } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Button, Image, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { File } from 'expo-file-system';
import { domainApi } from '@/api/domain';
import { SpecialtyMultiSelect, type SpecialtyChoice } from '@/components/specialty-multi-select';
import { mediaUrl } from '@/config/api';
import { Brand } from '@/constants/theme';
import { useAuth } from '@/context/auth';
import { useFilterOptions } from '@/hooks/use-filter-options';
import type { Doctor, DoctorSpecialtyValue } from '@/types/domain';
import { errorMessage, roleName } from '@/utils/domain';

function specialtyId(value: DoctorSpecialtyValue): string {
  return typeof value === 'string' ? value : value.id;
}

export default function DoctorProfileScreen() {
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
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!isDoctor) return;
    domainApi.doctorMe().then((value) => {
      setDoctor(value); setProfessionalName(value.professional_name ?? '');
      setBio(value.bio ?? '');
      setSpecialties((value.specialties ?? []).map(specialtyId));
      setQualifications(value.qualifications ?? '');
      setExperience(String(value.experience_years ?? ''));
      setFee(typeof value.consultation_fee === 'number'
        ? String(value.consultation_fee)
        : value.consultation_fee ?? '');
      setLanguages(Array.isArray(value.languages) ? value.languages.join(', ') : typeof value.languages === 'string' ? value.languages : '');
    }).catch((reason) => setMessage(errorMessage(reason, 'Unable to load doctor profile.')))
      .finally(() => setLoading(false));
  }, [isDoctor, userId]);

  if (!user) return null;
  if (roleName(user.role) !== 'doctor') return <Redirect href="/(app)/(tabs)/profile" />;
  if (loading) return <View style={styles.center}><ActivityIndicator /><Text>Loading doctor profile...</Text></View>;

  const pickImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, quality: 0.8 });
    if (!result.canceled) setImage(result.assets[0]);
  };
  const submit = async () => {
    setMessage('');
    if (!professionalName.trim() || specialties.length === 0 || !registration.trim()) {
      setMessage('Professional name, at least one specialty, and registration number are required.');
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

  const picture = image?.uri || mediaUrl(doctor?.profile_picture ?? null);
  const specialtyOptions: SpecialtyChoice[] = [...filterOptions.options.specialties];
  const knownSpecialtyIds = new Set(specialtyOptions.map((option) => option.id));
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
  return <ScrollView contentContainerStyle={styles.container}>
    <Text style={styles.status}>Verification status: {user.account_status === 'active' ? 'Approved' : user.account_status}</Text>
    {picture && <Image source={{ uri: picture }} style={styles.image} />}
    <Button title="Choose profile picture" onPress={() => void pickImage()} disabled={saving} />
    <TextInput style={styles.input} value={professionalName} onChangeText={setProfessionalName} placeholder="Professional name" />
    <TextInput style={[styles.input, styles.multiline]} value={bio} onChangeText={setBio} placeholder="Bio" multiline />
    <Text style={styles.sectionTitle}>Specialties (select all that apply)</Text>
    {filterOptions.loading ? <View style={styles.optionState}><ActivityIndicator /><Text>Loading specialties...</Text></View> : null}
    {!!filterOptions.error && <View style={styles.optionState}>
      <Text style={styles.error}>{filterOptions.error}</Text>
      <Button title="Retry specialties" onPress={() => void filterOptions.reload()} />
    </View>}
    <SpecialtyMultiSelect
      options={specialtyOptions}
      selectedIds={specialties}
      onChange={setSpecialties}
      disabled={saving}
    />
    <TextInput style={[styles.input, styles.multiline]} value={qualifications} onChangeText={setQualifications} placeholder="Qualifications" multiline />
    <TextInput style={styles.input} value={experience} onChangeText={setExperience} placeholder="Experience years" keyboardType="number-pad" />
    <TextInput style={styles.input} value={registration} onChangeText={setRegistration} placeholder="Medical registration/license number" />
    <TextInput style={styles.input} value={fee} onChangeText={setFee} placeholder="Consultation fee" keyboardType="decimal-pad" />
    <TextInput style={styles.input} value={languages} onChangeText={setLanguages} placeholder="Languages (comma separated)" />
    {!!message && <Text style={message.includes('updated') ? styles.success : styles.error}>{message}</Text>}
    <Button title={saving ? 'Saving...' : 'Save changes'} onPress={() => void submit()} disabled={saving} />
  </ScrollView>;
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, padding: 24, gap: 12 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8 },
  input: { borderWidth: 1, borderColor: '#bbb', borderRadius: 8, padding: 12 },
  sectionTitle: { fontSize: 16, fontWeight: '700' },
  optionState: { alignItems: 'center', gap: 8 },
  multiline: { minHeight: 80, textAlignVertical: 'top' },
  image: { width: 120, height: 120, borderRadius: 60, alignSelf: 'center' },
  status: { textAlign: 'center', color: Brand.primary, fontWeight: '700' },
  error: { color: Brand.danger },
  success: { color: Brand.primaryDark },
});
