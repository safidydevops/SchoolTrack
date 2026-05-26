import { Ionicons } from '@expo/vector-icons';
import { useMemo, useState } from 'react';
import { TextInput, View } from 'react-native';

type SearchBarProps = {
  placeholder?: string;
  value?: string;
  onChangeText: (text: string) => void;
};

export function SearchBar({ placeholder = 'Rechercher...', value, onChangeText }: SearchBarProps) {
  const [internal, setInternal] = useState('');
  const current = useMemo(() => value ?? internal, [internal, value]);

  return (
    <View className="flex-row items-center gap-2 rounded-[12px] border border-[#E5E7EB] bg-white px-3 py-2 dark:border-[#1F2937] dark:bg-[#111827]">
      <Ionicons name="search-outline" size={18} color="#6B7280" />
      <TextInput
        value={current}
        onChangeText={(t) => {
          if (value == null) setInternal(t);
          onChangeText(t);
        }}
        placeholder={placeholder}
        placeholderTextColor="#9CA3AF"
        className="flex-1 text-[14px] text-[#111827] dark:text-white"
      />
    </View>
  );
}

