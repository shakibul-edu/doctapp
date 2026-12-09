export type Paginated<T> = {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
};

export type PatientProfile = {
  id: string;
  email: string;
  date_of_birth: string | null;
  gender: string;
  address: string;
  profile_picture: string | null;
  emergency_contact_name: string;
  emergency_contact_phone: string;
  created_at: string;
  updated_at: string;
};

export type MedicalReportImage = {
  id: string;
  url: string;
  created_at: string;
};

export type MedicalReport = {
  id: string;
  patient_id: string;
  label: string;
  images: MedicalReportImage[];
  uploaded_by: string;
  uploaded_by_name: string;
  created_at: string;
  updated_at: string;
};

export type ManagedPatient = {
  id: string;
  patient_profile_id: string | null;
  full_name: string;
  email: string;
  phone_number: string | null;
  date_of_birth: string | null;
  gender: string | null;
  profile_picture: string | null;
};

export type Doctor = {
  id: string;
  professional_name?: string | null;
  profile_picture?: string | null;
  bio?: string | null;
  specialty?: string | null;
  specialization?: DoctorSpecialization | string | null;
  specialties?: DoctorSpecialtyValue[] | null;
  qualifications?: string | null;
  experience_years?: number | null;
  medical_registration_number?: string | null;
  consultation_fee?: string | number | null;
  languages?: unknown;
  hospital_ids?: string[] | string | null;
  hospitals?: DoctorHospitalOption[] | null;
  chambers?: Chamber[] | null;
  verification_status?: 'APPROVED' | 'PENDING' | 'REJECTED' | string | null;
  created_at?: string | null;
  updated_at?: string | null;
};

export type AssistantDoctor = Doctor & {
  active?: boolean;
  can_view_patient_profiles?: boolean;
};

export type DoctorWrite = {
  professional_name: string;
  profile_picture?: string | null;
  bio?: string;
  specialties: string[];
  qualifications?: string;
  experience_years?: number;
  medical_registration_number: string;
  consultation_fee?: string;
  languages?: unknown;
};

export type DoctorAssistant = {
  id: string;
  assistant_id: string;
  assistant_email: string;
  assistant_name: string;
  active: boolean;
  can_view_patient_profiles: boolean;
  can_manage_chambers: boolean;
  created_at: string;
  updated_at: string;
};

export type DoctorAssistantCreate = {
  assistant_id: string;
  active: boolean;
  can_view_patient_profiles: boolean;
  can_manage_chambers: boolean;
};

export type Hospital = {
  id: string;
  name: string;
  description: string;
  address: string;
  contact_number: string;
  latitude: string | null;
  longitude: string | null;
  active: boolean;
  created_at: string;
  updated_at: string;
};

export type Chamber = {
  id: string;
  doctor_id?: string;
  hospital?: DoctorHospitalOption | string | null;
  hospital_id?: string | null;
  chamber_name?: string | null;
  address?: string | null;
  consultation_fee_override?: string | number | null;
  active?: boolean;
  created_at?: string | null;
  updated_at?: string | null;
};

export type DoctorSpecialization = {
  id: string;
  name: string;
};

export type DoctorSpecialtyOption = DoctorSpecialization;
export type DoctorSpecialtyValue = DoctorSpecialtyOption | string;

export type DoctorHospitalOption = {
  id: string;
  name: string;
  address?: string | null;
  latitude?: string | null;
  longitude?: string | null;
};

export type DoctorFilterOptions = {
  specialties: DoctorSpecialtyOption[];
  specializations?: DoctorSpecialtyOption[];
  hospitals: DoctorHospitalOption[];
};

export type AvailabilitySlot = {
  chamber: string;
  start_at: string;
  end_at: string;
  duration_minutes: number;
};

export type AvailabilityResponse = {
  doctor: string;
  chamber: string;
  slots: AvailabilitySlot[];
};

export type AppointmentStatus =
  | 'PENDING'
  | 'CONFIRMED'
  | 'CANCELLED'
  | 'COMPLETED'
  | 'NO_SHOW'
  | string;

export type Appointment = {
  id: string;
  doctor: string | Doctor;
  chamber: string | Chamber;
  patient?: string | { id: string | number; first_name?: string; last_name?: string; email?: string };
  start_at: string;
  end_at?: string | null;
  duration_minutes?: number | null;
  patient_notes?: string | null;
  status: AppointmentStatus;
  consultation_fee?: string | number | null;
  fee_snapshot?: string | number | null;
  cancellation_reason?: string | null;
  can_cancel?: boolean;
  can_confirm?: boolean;
  can_complete?: boolean;
  created_at?: string;
};

export type DoctorSchedule = {
  id: string;
  chamber: string | Chamber;
  weekday: number | string;
  start_time: string;
  end_time: string;
  appointment_duration: number;
  break_start?: string | null;
  break_end?: string | null;
  active: boolean;
};

export type ScheduleException = {
  id: string;
  chamber: string | Chamber;
  date: string;
  exception_type: 'LEAVE' | 'HOLIDAY' | 'TEMPORARY_UNAVAILABLE' | 'MODIFIED_WORKING_HOURS' | 'ONE_TIME_CHANGE' | string;
  start_time?: string | null;
  end_time?: string | null;
  appointment_duration?: number | null;
  reason?: string | null;
  active: boolean;
};
