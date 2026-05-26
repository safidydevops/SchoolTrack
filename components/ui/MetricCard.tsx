import type { ReactNode } from 'react';
import { Text, View } from 'react-native';

type MetricCardProps = {
  icon?: ReactNode;
  value: string;
  label: string;
  className?: string;
};

export function MetricCard({ icon, value, label, className }: MetricCardProps) {
  return (
    <View
      className={[
        'rounded-[12px] border border-[#E5E7EB] bg-white p-4',
        'dark:border-[#1F2937] dark:bg-[#0B1220]',
        className ?? '',
      ].join(' ')}
    >
      <View className="flex-row items-center gap-3">
        {icon ? <View className="h-10 w-10 items-center justify-center">{icon}</View> : null}
        <View style={{ flex: 1 }}>
          <Text className="text-[22px] font-semibold text-[#111827] dark:text-white">
            {value}
          </Text>
          <Text className="mt-1 text-[13px] font-medium text-[#6B7280] dark:text-[#94A3B8]">
            {label}
          </Text>
        </View>
      </View>
    </View>
  );
}

