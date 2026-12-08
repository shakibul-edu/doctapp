import { Redirect, Stack, useLocalSearchParams } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  Pressable,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { domainApi } from '@/api/domain';
import { Brand, Spacing } from '@/constants/theme';
import { mediaUrl } from '@/config/api';
import { useAuth } from '@/context/auth';
import { useTheme } from '@/hooks/use-theme';
import { ApiError } from '@/types/auth';
import type { MedicalReport, MedicalReportImage } from '@/types/domain';
import { errorMessage, formatLocalDate, roleName } from '@/utils/domain';

type NativeImagePart = {
  uri: string;
  name: string;
  type: string;
};

type NativeMultipartFormData = FormData & {
  append(name: string, value: NativeImagePart): void;
};

function firstParam(value: string | string[] | undefined): string {
  return Array.isArray(value) ? value[0] ?? '' : value ?? '';
}

export default function MedicalReportsScreen() {
  const theme = useTheme();
  const { user } = useAuth();
  const {
    patientId: patientIdParam,
    patientProfileId: patientProfileIdParam,
    patientName: patientNameParam,
  } = useLocalSearchParams<{
    patientId?: string | string[];
    patientProfileId?: string | string[];
    patientName?: string | string[];
  }>();
  const role = roleName(user?.role ?? '');
  const requestedPatientId = firstParam(patientIdParam) || firstParam(patientProfileIdParam);
  const patientName = firstParam(patientNameParam);
  const isPatient = role === 'patient';
  const canManage = role === 'doctor' || role === 'assistant';
  const [reports, setReports] = useState<MedicalReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [accessDenied, setAccessDenied] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editingReportId, setEditingReportId] = useState<string | null>(null);
  const [label, setLabel] = useState('');
  const [originalLabel, setOriginalLabel] = useState('');
  const [selectedImages, setSelectedImages] = useState<ImagePicker.ImagePickerAsset[]>([]);
  const [formError, setFormError] = useState('');
  const [success, setSuccess] = useState('');
  const [saving, setSaving] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [preview, setPreview] = useState<{ image: MedicalReportImage; label: string } | null>(null);

  const load = useCallback(async (isRefresh = false) => {
    if (!user) return;
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError('');
    setAccessDenied(false);
    try {
      const patientProfileId = isPatient
        ? (await domainApi.patientMe()).id
        : requestedPatientId;
      if (!patientProfileId) {
        setReports([]);
        setError('Select a patient to view medical reports.');
        return;
      }
      const response = await domainApi.medicalReports(patientProfileId);
      setReports(response.results);
    } catch (reason) {
      if (reason instanceof ApiError && reason.status === 403) {
        setAccessDenied(true);
      }
      setError(errorMessage(reason, 'Unable to load medical reports.'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [isPatient, requestedPatientId, user]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(timer);
  }, [load]);

  if (!user) return null;
  if (!isPatient && !canManage) return <Redirect href="/(app)/(tabs)/profile" />;

  const patientProfileId = isPatient ? '' : requestedPatientId;
  const beginCreate = () => {
    setEditingReportId(null);
    setLabel('');
    setOriginalLabel('');
    setSelectedImages([]);
    setFormError('');
    setSuccess('');
    setFormOpen(true);
  };
  const beginEdit = (report: MedicalReport) => {
    setEditingReportId(report.id);
    setLabel(report.label);
    setOriginalLabel(report.label);
    setSelectedImages([]);
    setFormError('');
    setSuccess('');
    setFormOpen(true);
  };
  const closeForm = () => {
    setFormOpen(false);
    setEditingReportId(null);
    setSelectedImages([]);
    setFormError('');
  };
  const pickImages = async () => {
    setFormError('');
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsMultipleSelection: true,
        quality: 0.8,
      });
      if (!result.canceled) {
        setSelectedImages((current) => {
          const seen = new Set(current.map((image) => image.uri));
          return [...current, ...result.assets.filter((image) => !seen.has(image.uri))];
        });
      }
    } catch (reason) {
      setFormError(errorMessage(reason, 'Unable to select images.'));
    }
  };
  const submit = async () => {
    const trimmedLabel = label.trim();
    if (!trimmedLabel) {
      setFormError('A report label is required.');
      return;
    }
    if (!editingReportId && selectedImages.length === 0) {
      setFormError('Select at least one image for the report.');
      return;
    }
    const labelChanged = trimmedLabel !== originalLabel.trim();
    if (editingReportId && !labelChanged && selectedImages.length === 0) {
      setFormError('Update the label or select at least one image.');
      return;
    }

    setSaving(true);
    setUploadProgress(null);
    setFormError('');
    setSuccess('');
    try {
      const reportForm = new FormData();
      if (!editingReportId || labelChanged) reportForm.append('label', trimmedLabel);
      selectedImages.forEach((image, index) => {
        const name = image.fileName || `medical-report-${index + 1}.${image.mimeType?.split('/')[1] ?? 'jpg'}`;
        if (Platform.OS === 'web') {
          if (!image.file) throw new Error('Unable to read the selected image. Please choose it again.');
          reportForm.append('files', image.file, name);
        } else {
          (reportForm as NativeMultipartFormData).append('files', {
            uri: image.uri,
            name,
            type: image.mimeType ?? 'image/jpeg',
          });
        }
      });
      if (editingReportId) {
        await domainApi.updateMedicalReport(patientProfileId, editingReportId, reportForm, setUploadProgress);
      } else {
        await domainApi.createMedicalReport(patientProfileId, reportForm, setUploadProgress);
      }
      setSuccess(editingReportId ? 'Report updated.' : 'Report uploaded.');
      setFormOpen(false);
      setEditingReportId(null);
      setLabel('');
      setOriginalLabel('');
      setSelectedImages([]);
      await load(true);
    } catch (reason) {
      setFormError(errorMessage(reason, 'Unable to save the medical report.'));
    } finally {
      setSaving(false);
      setUploadProgress(null);
    }
  };

  const canRetry = isPatient || Boolean(requestedPatientId);
  return (
    <View style={StyleSheet.flatten([styles.screen, { backgroundColor: theme.background }])}>
      <Stack.Screen options={{ title: isPatient ? 'My medical reports' : patientName || 'Patient reports' }} />
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void load(true)}
            tintColor={Brand.primary}
          />
        }
      >
          <View style={styles.header}>
            <Text style={[styles.title, { color: theme.text }]}>
              {isPatient ? 'My medical reports' : patientName || 'Patient medical reports'}
            </Text>
            <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
              {isPatient
                ? 'Your uploaded medical images, organized by report.'
                : 'View and manage this patient’s medical images.'}
            </Text>
          </View>

          {canManage && requestedPatientId ? (
            <Pressable
              accessibilityRole="button"
              disabled={saving}
              onPress={formOpen ? closeForm : beginCreate}
              style={[styles.primaryButton, saving && styles.disabled]}
            >
              <Text style={styles.primaryButtonText}>{formOpen ? 'Close form' : 'Add report'}</Text>
            </Pressable>
          ) : null}

          {canManage && formOpen ? (
            <View
              style={[
                styles.formCard,
                { backgroundColor: theme.backgroundElement, borderColor: theme.backgroundSelected },
              ]}
            >
              <Text style={[styles.formTitle, { color: theme.text }]}>
                {editingReportId ? 'Update report' : 'New report'}
              </Text>
              <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>Report label</Text>
              <TextInput
                accessibilityLabel="Report label"
                editable={!saving}
                maxLength={120}
                onChangeText={setLabel}
                placeholder="e.g. Blood test"
                placeholderTextColor={theme.textSecondary}
                style={[
                  styles.input,
                  { backgroundColor: theme.background, borderColor: theme.backgroundSelected, color: theme.text },
                ]}
                value={label}
              />
              <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>
                Images only — choose one or more
              </Text>
              <Pressable
                accessibilityRole="button"
                disabled={saving}
                onPress={() => void pickImages()}
                style={[styles.outlineButton, { borderColor: theme.backgroundSelected }, saving && styles.disabled]}
              >
                <Text style={[styles.outlineButtonText, { color: theme.text }]}>
                  {selectedImages.length ? 'Add more images' : 'Choose images'}
                </Text>
              </Pressable>
              {selectedImages.length > 0 ? (
                <View style={styles.imageRow}>
                  {selectedImages.map((image) => (
                    <View key={image.uri} style={styles.selectedImage}>
                      <Image source={{ uri: image.uri }} style={styles.thumbnail} />
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="Remove selected image"
                        disabled={saving}
                        onPress={() => setSelectedImages((current) => current.filter((item) => item.uri !== image.uri))}
                        style={styles.removeImage}
                      >
                        <Text style={styles.removeImageText}>×</Text>
                      </Pressable>
                    </View>
                  ))}
                </View>
              ) : null}
              {saving ? (
                <View style={styles.progressRow}>
                  <ActivityIndicator color={Brand.primary} />
                  <Text style={{ color: theme.textSecondary }}>
                    {uploadProgress === null ? 'Uploading…' : `Uploading… ${uploadProgress}%`}
                  </Text>
                </View>
              ) : null}
              {!!formError && <Text accessibilityRole="alert" style={styles.error}>{formError}</Text>}
              <Pressable
                accessibilityRole="button"
                disabled={saving}
                onPress={() => void submit()}
                style={[styles.primaryButton, saving && styles.disabled]}
              >
                <Text style={styles.primaryButtonText}>
                  {saving ? 'Uploading…' : editingReportId ? 'Save changes' : 'Upload report'}
                </Text>
              </Pressable>
            </View>
          ) : null}

          {!!success && <Text style={styles.success}>{success}</Text>}
          {loading ? (
            <View style={styles.state}>
              <ActivityIndicator color={Brand.primary} />
              <Text style={{ color: theme.textSecondary }}>Loading medical reports…</Text>
            </View>
          ) : error ? (
            <View style={styles.state}>
              <Text style={[styles.stateTitle, { color: accessDenied ? Brand.danger : theme.text }]}>
                {accessDenied ? 'Access denied' : 'Unable to load reports'}
              </Text>
              <Text style={styles.error}>{error}</Text>
              {canRetry ? (
                <Pressable accessibilityRole="button" onPress={() => void load()} style={styles.primaryButton}>
                  <Text style={styles.primaryButtonText}>Retry</Text>
                </Pressable>
              ) : null}
            </View>
          ) : reports.length === 0 ? (
            <View style={styles.state}>
              <Text style={[styles.stateTitle, { color: theme.text }]}>No medical reports yet</Text>
              <Text style={{ color: theme.textSecondary }}>
                {isPatient ? 'Reports added by your care team will appear here.' : 'Add the first report for this patient.'}
              </Text>
            </View>
          ) : (
            <View style={styles.reportList}>
              {reports.map((report) => (
                <View
                  key={report.id}
                  style={[
                    styles.reportCard,
                    { backgroundColor: theme.backgroundElement, borderColor: theme.backgroundSelected },
                  ]}
                >
                  <View style={styles.reportHeader}>
                    <View style={styles.reportDetails}>
                      <Text style={[styles.reportLabel, { color: theme.text }]}>{report.label}</Text>
                      <Text style={[styles.reportDate, { color: theme.textSecondary }]}>
                        Uploaded {formatLocalDate(report.created_at)}
                      </Text>
                      {!!report.uploaded_by_name && (
                        <Text style={[styles.reportDate, { color: theme.textSecondary }]}>
                          By {report.uploaded_by_name}
                        </Text>
                      )}
                    </View>
                    {canManage ? (
                      <Pressable
                        accessibilityRole="button"
                        disabled={saving}
                        onPress={() => beginEdit(report)}
                        style={[styles.editButton, { borderColor: theme.backgroundSelected }]}
                      >
                        <Text style={styles.editButtonText}>Edit</Text>
                      </Pressable>
                    ) : null}
                  </View>
                  {report.images.length > 0 ? (
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.imageRow}>
                      {report.images.map((image) => {
                        const uri = mediaUrl(image.url);
                        return uri ? (
                          <Pressable
                            key={image.id}
                            accessibilityRole="button"
                            accessibilityLabel={`Open image from ${report.label}`}
                            onPress={() => setPreview({ image, label: report.label })}
                          >
                            <Image source={{ uri }} style={styles.thumbnail} />
                          </Pressable>
                        ) : null;
                      })}
                    </ScrollView>
                  ) : (
                    <Text style={{ color: theme.textSecondary }}>No images in this report.</Text>
                  )}
                </View>
              ))}
            </View>
          )}
      </ScrollView>
      <Modal
        animationType="fade"
        onRequestClose={() => setPreview(null)}
        statusBarTranslucent
        visible={preview !== null}
      >
        <View style={styles.viewer}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close image"
            onPress={() => setPreview(null)}
            style={styles.closeViewer}
          >
            <Text style={styles.closeViewerText}>×</Text>
          </Pressable>
          {preview ? (
            <>
              <Text style={styles.viewerTitle}>{preview.label}</Text>
              <Image
                resizeMode="contain"
                source={{ uri: mediaUrl(preview.image.url) ?? undefined }}
                style={styles.fullImage}
              />
            </>
          ) : null}
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { flexGrow: 1, padding: Spacing.three, paddingBottom: 36, gap: Spacing.three },
  header: { gap: Spacing.one },
  title: { fontSize: 24, fontWeight: '800' },
  subtitle: { fontSize: 14, lineHeight: 20 },
  formCard: { borderWidth: 1, borderRadius: 16, padding: Spacing.three, gap: Spacing.two },
  formTitle: { fontSize: 18, fontWeight: '700' },
  fieldLabel: { fontSize: 13, fontWeight: '600' },
  input: { minHeight: 48, borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, fontSize: 15 },
  primaryButton: { minHeight: 48, borderRadius: 12, backgroundColor: Brand.primary, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  primaryButtonText: { color: '#fff', fontSize: 15, fontWeight: '700' },
  outlineButton: { minHeight: 46, borderWidth: 1, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  outlineButtonText: { fontSize: 14, fontWeight: '700' },
  imageRow: { flexDirection: 'row', gap: Spacing.two },
  selectedImage: { position: 'relative' },
  thumbnail: { width: 96, height: 96, borderRadius: 12, backgroundColor: '#e8eeed' },
  removeImage: { position: 'absolute', top: 4, right: 4, width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: '#18211f' },
  removeImageText: { color: '#fff', fontSize: 20, lineHeight: 22 },
  progressRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  state: { flex: 1, minHeight: 180, alignItems: 'center', justifyContent: 'center', gap: Spacing.two, padding: Spacing.three },
  stateTitle: { fontSize: 17, fontWeight: '700', textAlign: 'center' },
  reportList: { gap: Spacing.two },
  reportCard: { borderWidth: 1, borderRadius: 16, padding: Spacing.three, gap: Spacing.two },
  reportHeader: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: Spacing.two },
  reportDetails: { flex: 1, gap: 4 },
  reportLabel: { fontSize: 17, fontWeight: '700' },
  reportDate: { fontSize: 12 },
  editButton: { minHeight: 40, minWidth: 56, borderWidth: 1, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  editButtonText: { color: Brand.primary, fontWeight: '700' },
  error: { color: Brand.danger, textAlign: 'center' },
  success: { color: Brand.primaryDark, fontWeight: '600' },
  disabled: { opacity: 0.55 },
  viewer: { flex: 1, backgroundColor: '#000', alignItems: 'center', justifyContent: 'center', padding: 16 },
  closeViewer: { position: 'absolute', zIndex: 1, top: 32, right: 18, width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: '#333' },
  closeViewerText: { color: '#fff', fontSize: 30, lineHeight: 34 },
  viewerTitle: { position: 'absolute', top: 38, left: 20, right: 76, color: '#fff', fontSize: 16, fontWeight: '700' },
  fullImage: { width: '100%', height: '85%' },
});
