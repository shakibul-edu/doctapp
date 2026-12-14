import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';

import DoctorsScreen from '@/app/explore';
import { useDoctorList } from '@/hooks/use-doctor-list';

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), setParams: jest.fn() },
  useLocalSearchParams: () => ({
    specialtyId: 'specialty-1',
    specialtyTitle: 'Endocrinology, diabetes, and metabolism',
    autoApplyFilter: 'true',
  }),
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));
jest.mock('@/constants/theme', () => ({
  Brand: { primary: '#0E7C72', softMint: '#E3F2EF', primaryDark: '#0A5F57' },
  BottomTabInset: 0,
  Spacing: { one: 4, two: 8, three: 16, four: 24 },
}));
jest.mock('@/hooks/use-doctor-list', () => ({
  useDoctorList: jest.fn(),
}));
jest.mock('@/hooks/use-filter-options', () => ({
  useFilterOptions: () => ({
    options: { specialties: [], hospitals: [] },
    loading: false,
    error: '',
    reload: jest.fn(),
  }),
}));
jest.mock('@/components/doctor-filter-sheet', () => {
  const React = jest.requireActual('react') as typeof import('react');
  const { Pressable, Text, View } = jest.requireActual('react-native') as typeof import('react-native');
  return {
    DoctorFilterSheet: ({
      visible,
      specialties,
      selectedSpecialties,
      onReset,
    }: {
      visible: boolean;
      specialties: { id: string; name: string }[];
      selectedSpecialties: string[];
      onReset: () => void;
    }) => visible
      ? React.createElement(
        View,
        null,
        React.createElement(
          Text,
          null,
          selectedSpecialties.map((id) => specialties.find((specialty) => specialty.id === id)?.name ?? id).join(', '),
        ),
        React.createElement(
          Pressable,
          { onPress: onReset, accessibilityRole: 'button' },
          React.createElement(Text, null, 'Reset all'),
        ),
      )
      : null,
  };
});
jest.mock('@/hooks/use-theme', () => ({
  useTheme: () => ({
    background: '#FFFFFF',
    backgroundElement: '#FFFFFF',
    backgroundSelected: '#E1EAE8',
    text: '#10201E',
    textSecondary: '#51625F',
  }),
}));

const mockedUseDoctorList = jest.mocked(useDoctorList);

describe('DoctorsScreen specialty route filters', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockedUseDoctorList.mockReturnValue({
      doctors: [],
      count: 0,
      next: null,
      loading: false,
      loadingMore: false,
      refreshing: false,
      error: '',
      loadNext: jest.fn(),
      refresh: jest.fn(),
      retry: jest.fn(),
    });
  });

  it('applies the route specialty immediately and preselects its title in filters', async () => {
    render(<DoctorsScreen />);

    await waitFor(() => {
      expect(mockedUseDoctorList).toHaveBeenLastCalledWith({
        search: undefined,
        specialties: ['specialty-1'],
        hospital: [],
        ordering: undefined,
      });
    });
    await fireEvent.press(screen.getByLabelText('Open filters, 1 active'));
    expect(screen.getByText('Endocrinology, diabetes, and metabolism')).toBeTruthy();

    await fireEvent.press(screen.getByText('Reset all'));
    expect(router.setParams).toHaveBeenCalledWith({
      search: undefined,
      specialty: undefined,
      specialtyId: undefined,
      specialtyTitle: undefined,
      autoApplyFilter: undefined,
      hospital: undefined,
    });
    await waitFor(() => {
      expect(mockedUseDoctorList).toHaveBeenLastCalledWith({
        search: undefined,
        specialties: [],
        hospital: [],
        ordering: undefined,
      });
    });
  });
});
