import type { ReactNode } from 'react';
import { Text, View } from 'react-native';

type EmptyStateProps = {
  title: string;
  description?: string;
  icon?: ReactNode;
};

export function EmptyState({ title, description, icon }: EmptyStateProps) {
  return (
    <View className="items-center justify-center py-10">
      {icon ? <View className="mb-3">{icon}</View> : null}
      <Text className="text-[16px] font-semibold text-[#111827] dark:text-white">{title}</Text>
      {description ? (
        <Text className="mt-2 text-[13px] text-[#6B7280] dark:text-[#94A3B8] text-center">
          {description}
        </Text>
      ) : null}
    </View>
  );
}

