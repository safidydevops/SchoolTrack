import type { AttendanceStatus } from '../../lib/db/schema';
import { Text, View } from 'react-native';

type StatusBadgeProps = {
  status: AttendanceStatus;
};

const map = {
  present: { label: 'Présent', className: 'bg-[#10B981] dark:bg-[#059669]' },
  absent: { label: 'Absent', className: 'bg-[#EF4444] dark:bg-[#DC2626]' },
  late: { label: 'Retard', className: 'bg-[#F59E0B] dark:bg-[#D97706]' },
  excused: { label: 'Excusé', className: 'bg-[#3B82F6] dark:bg-[#2563EB]' },
} as const;

export function StatusBadge({ status }: StatusBadgeProps) {
  const m = map[status];
  return (
    <View className={['rounded-full px-3 py-1', m.className].join(' ')}>
      <Text className="text-[12px] font-semibold text-white">{m.label}</Text>
    </View>
  );
}

