import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { Brand, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { DoctorSpecialtyOption } from '@/types/domain';

export type SpecialtyChoice = DoctorSpecialtyOption & { current?: boolean };

type Props = {
  options: SpecialtyChoice[];
  selectedIds: string[];
  onChange: (ids: string[]) => void;
  disabled?: boolean;
};

export function SpecialtyMultiSelect({ options, selectedIds, onChange, disabled = false }: Props) {
  const theme = useTheme();
  const [query, setQuery] = useState('');
  const [expanded, setExpanded] = useState(false);
  const filteredOptions = useMemo(() => {
    const search = query.trim().toLocaleLowerCase();
    return options.filter((option) => option.name.toLocaleLowerCase().includes(search));
  }, [options, query]);
  const selectedOptions = selectedIds.map((id) =>
    options.find((option) => option.id === id) ?? { id, name: id, current: true },
  );

  const toggle = (id: string) => {
    onChange(selectedIds.includes(id)
      ? selectedIds.filter((selectedId) => selectedId !== id)
      : [...selectedIds, id]);
  };

  return (
    <View style={styles.container}>
      <TextInput
        value={query}
        onChangeText={(value) => {
          setQuery(value);
          setExpanded(true);
        }}
        onFocus={() => setExpanded(true)}
        editable={!disabled}
        placeholder="Search specialties"
        placeholderTextColor={theme.textSecondary}
        returnKeyType="search"
        accessibilityLabel="Search specialties"
        style={[
          styles.search,
          {
            color: theme.text,
            backgroundColor: theme.backgroundElement,
            borderColor: theme.backgroundSelected,
          },
        ]}
      />
      {expanded ? (
        <View style={[styles.dropdown, { backgroundColor: theme.backgroundElement, borderColor: theme.backgroundSelected }]}>
          <ScrollView
            style={styles.results}
            keyboardShouldPersistTaps="handled"
            nestedScrollEnabled>
            {filteredOptions.length ? filteredOptions.map((option) => {
              const selected = selectedIds.includes(option.id);
              return (
                <Pressable
                  key={option.id}
                  onPress={() => {
                    toggle(option.id);
                    setQuery('');
                    setExpanded(false);
                  }}
                  disabled={disabled}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: selected }}
                  style={[styles.result, { borderBottomColor: theme.backgroundSelected }]}>
                  <Text style={{ color: theme.text }}>
                    {option.name}{option.current ? ' (current)' : ''}
                  </Text>
                  {selected ? <Text style={styles.selectedMark}>Selected</Text> : null}
                </Pressable>
              );
            }) : (
              <Text style={[styles.empty, { color: theme.textSecondary }]}>
                {options.length ? 'No matching specialties.' : 'No specialties available.'}
              </Text>
            )}
          </ScrollView>
        </View>
      ) : null}
      {selectedOptions.length ? (
        <View style={styles.selectedList}>
          {selectedOptions.map((option) => (
            <Pressable
              key={option.id}
              onPress={() => toggle(option.id)}
              disabled={disabled}
              accessibilityRole="button"
              accessibilityLabel={`Remove ${option.name} specialty`}
              style={styles.selectedChip}>
              <Text style={styles.selectedChipText}>
                {option.name}{option.current ? ' (current)' : ''} ×
              </Text>
            </Pressable>
          ))}
        </View>
      ) : (
        <Text style={{ color: theme.textSecondary }}>No specialties selected.</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: Spacing.two },
  search: { borderWidth: 1, borderRadius: 12, minHeight: 48, paddingHorizontal: 12 },
  dropdown: { borderWidth: 1, borderRadius: 12, overflow: 'hidden' },
  results: { maxHeight: 220 },
  result: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  selectedMark: { color: Brand.primary, fontWeight: '700' },
  empty: { padding: 12 },
  selectedList: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  selectedChip: { borderRadius: 18, backgroundColor: Brand.softMint, paddingHorizontal: 12, paddingVertical: 8 },
  selectedChipText: { color: Brand.primaryDark, fontWeight: '600' },
});
