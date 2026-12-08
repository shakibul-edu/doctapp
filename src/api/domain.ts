import { request } from '@/api/client';
import type {
  AssistantDoctor, Chamber, Doctor, DoctorAssistant, DoctorAssistantCreate,
  DoctorFilterOptions, DoctorHospitalOption, DoctorSpecialtyOption, Hospital, Paginated, PatientProfile,
  AvailabilityResponse, Appointment, DoctorSchedule, ScheduleException,
  MedicalReport, ManagedPatient,
} from '@/types/domain';

export type FilterOptionsResponse = DoctorFilterOptions;

export type DoctorFilters = {
  search?: string;
  specialties?: string[];
  experience_years?: number;
  consultation_fee?: number;
  hospital?: string[];
  location?: string;
  ordering?: string;
  page?: number;
  page_size?: number;
};

export const domainApi = {
  availability: (doctorId: string, params: { date?: string; chamber?: string; from?: string; to?: string }) => {
    const search = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value) search.set(key, value);
    });
    const query = search.toString();
    return request<AvailabilityResponse>(`/doctors/${doctorId}/availability/${query ? `?${query}` : ''}`);
  },
  createAppointment: (body: { doctor: string; chamber: string; start_at: string; patient_notes?: string }) =>
    request<Appointment>('/appointments/', { method: 'POST', body }),
  appointments: () => request<Paginated<Appointment> | Appointment[]>('/appointments/me/'),
  appointment: (id: string) => request<Appointment>(`/appointments/${id}/`),
  cancelAppointment: (id: string, reason: string) =>
    request<Appointment>(`/appointments/${id}/cancel/`, { method: 'POST', body: { reason } }),
  confirmAppointment: (id: string) =>
    request<Appointment>(`/appointments/${id}/confirm/`, { method: 'POST', body: {} }),
  completeAppointment: (id: string) =>
    request<Appointment>(`/appointments/${id}/complete/`, { method: 'POST', body: {} }),
  schedules: () => request<Paginated<DoctorSchedule> | DoctorSchedule[]>('/doctors/me/schedules/'),
  createSchedule: (body: Record<string, unknown>) =>
    request<DoctorSchedule>('/doctors/me/schedules/', { method: 'POST', body }),
  updateSchedule: (id: string, body: Record<string, unknown>) =>
    request<DoctorSchedule>(`/doctors/me/schedules/${id}/`, { method: 'PATCH', body }),
  deleteSchedule: (id: string) =>
    request<void>(`/doctors/me/schedules/${id}/`, { method: 'DELETE' }),
  scheduleExceptions: () => request<Paginated<ScheduleException> | ScheduleException[]>('/doctors/me/schedule-exceptions/'),
  createScheduleException: (body: Record<string, unknown>) =>
    request<ScheduleException>('/doctors/me/schedule-exceptions/', { method: 'POST', body }),
  updateScheduleException: (id: string, body: Record<string, unknown>) =>
    request<ScheduleException>(`/doctors/me/schedule-exceptions/${id}/`, { method: 'PATCH', body }),
  deleteScheduleException: (id: string) =>
    request<void>(`/doctors/me/schedule-exceptions/${id}/`, { method: 'DELETE' }),
  patientMe: () => request<PatientProfile>('/patients/me/'),
  updatePatientMe: (body: Record<string, unknown> | FormData) =>
    request<PatientProfile>('/patients/me/', { method: 'PATCH', body }),
  medicalReports: (patientProfileId: string) =>
    request<Paginated<MedicalReport>>(`/medical-records/patients/${encodeURIComponent(patientProfileId)}/reports/`),
  medicalReport: (patientId: string, reportId: string) =>
    request<MedicalReport>(
      `/medical-records/patients/${encodeURIComponent(patientId)}/reports/${encodeURIComponent(reportId)}/`,
    ),
  createMedicalReport: (patientProfileId: string, body: FormData, onUploadProgress: (progress: number) => void) =>
    request<MedicalReport>(`/medical-records/patients/${encodeURIComponent(patientProfileId)}/reports/`, {
      method: 'POST',
      body,
      timeoutMs: 120_000,
      onUploadProgress,
    }),
  updateMedicalReport: (
    patientProfileId: string,
    reportId: string,
    body: FormData,
    onUploadProgress: (progress: number) => void,
  ) =>
    request<MedicalReport>(
      `/medical-records/patients/${encodeURIComponent(patientProfileId)}/reports/${encodeURIComponent(reportId)}/`,
      { method: 'PATCH', body, timeoutMs: 120_000, onUploadProgress },
    ),
  doctors: (filters: DoctorFilters = {}, signal?: AbortSignal) => {
    const params = new URLSearchParams();
    if (filters.search) params.set('search', filters.search);
    filters.specialties?.forEach((specialtyId) => params.append('specialty', specialtyId));
    if (filters.hospital?.length) params.set('hospital', filters.hospital.join(','));
    if (filters.location) params.set('location', filters.location);
    if (filters.ordering) params.set('ordering', filters.ordering);
    if (filters.experience_years !== undefined) params.set('experience_years', String(filters.experience_years));
    if (filters.consultation_fee !== undefined) params.set('consultation_fee', String(filters.consultation_fee));
    if (filters.page) params.set('page', String(filters.page));
    if (filters.page_size) params.set('page_size', String(filters.page_size));
    const query = params.toString();
    return request<Paginated<Doctor>>(`/doctors/${query ? `?${query}` : ''}`, {
      skipAuth: true,
      signal,
    });
  },
  doctor: (id: string) => request<Doctor>(`/doctors/${id}/`, { skipAuth: true }),
  doctorMe: () => request<Doctor>('/doctors/me/'),
  doctorFilterOptions: () =>
    request<import('@/types/domain').DoctorFilterOptions>('/doctors/filter-options/', { skipAuth: true }),
  doctorSpecialties: () =>
    request<DoctorSpecialtyOption[]>('/doctors/specialties/', { skipAuth: true }),
  doctorHospitals: () =>
    request<DoctorHospitalOption[]>('/doctors/hospitals/', { skipAuth: true }),
  updateDoctorMe: (body: Record<string, unknown> | FormData) =>
    request<import('@/types/domain').DoctorWrite>('/doctors/me/', { method: 'PATCH', body }),
  assistantDoctors: () => request<Paginated<AssistantDoctor> | AssistantDoctor[]>('/assistants/me/doctors/'),
  managedPatients: (params: { doctorId?: string; page?: number } = {}) => {
    const search = new URLSearchParams();
    if (params.doctorId) search.set('doctor_id', params.doctorId);
    if (params.page) search.set('page', String(params.page));
    const query = search.toString();
    return request<Paginated<ManagedPatient>>(`/patients/managed/${query ? `?${query}` : ''}`);
  },
  doctorAssistants: () => request<Paginated<DoctorAssistant>>('/doctors/me/assistants/'),
  authorizeAssistant: (body: DoctorAssistantCreate) =>
    request<DoctorAssistant>('/doctors/me/assistants/', { method: 'POST', body }),
  updateAssistant: (id: string, body: Partial<DoctorAssistantCreate>) =>
    request<DoctorAssistant>(`/doctors/me/assistants/${id}/`, { method: 'PATCH', body }),
  revokeAssistant: (id: string) =>
    request<void>(`/doctors/me/assistants/${id}/`, { method: 'DELETE' }),
  hospitals: (params: Record<string, string | number | undefined> = {}) => {
    const search = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== '') search.set(key, String(value));
    });
    const query = search.toString();
    return request<Paginated<Hospital>>(`/hospitals/${query ? `?${query}` : ''}`);
  },
  hospital: (id: string) => request<Hospital>(`/hospitals/${id}/`),
  chambers: (params: Record<string, string | number | boolean | undefined> = {}) => {
    const search = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== '') search.set(key, String(value));
    });
    const query = search.toString();
    return request<Paginated<Chamber>>(`/chambers/${query ? `?${query}` : ''}`);
  },
  chamber: (id: string) => request<Chamber>(`/chambers/${id}/`),
  createChamber: (body: Record<string, unknown>) =>
    request<Chamber>('/chambers/', { method: 'POST', body }),
  updateChamber: (id: string, body: Record<string, unknown>) =>
    request<Chamber>(`/chambers/${id}/`, { method: 'PATCH', body }),
  deleteChamber: (id: string) =>
    request<void>(`/chambers/${id}/`, { method: 'DELETE' }),
};
