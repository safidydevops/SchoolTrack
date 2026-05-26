import { Ionicons } from '@expo/vector-icons';
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

type PrimaryFABProps = {
  onPress: () => void;
  icon?: ReactNode;
};

export function PrimaryFAB({ onPress, icon }: PrimaryFABProps) {
  return (
    <Pressable
      onPress={onPress}
      className="absolute right-5 bottom-6 h-14 w-14 items-center justify-center rounded-full"
      style={{ backgroundColor: '#4F46E5' }}
    >
      {icon ?? <Ionicons name="add" size={22} color="#fff" />}
      <View />
    </Pressable>
  );
}

