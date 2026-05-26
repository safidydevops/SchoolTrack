import { View } from 'react-native';

type ProgressBarProps = {
  progress: number; // 0..1
  className?: string;
  barClassName?: string;
};

export function ProgressBar({ progress, className, barClassName }: ProgressBarProps) {
  const pct = Math.max(0, Math.min(1, progress)) * 100;

  return (
    <View
      className={['h-2 w-full rounded-full bg-[#E5E7EB] dark:bg-[#1F2937]', className ?? ''].join(' ')}
    >
      <View
        className={['h-2 rounded-full bg-[#4F46E5] dark:bg-[#6366F1]', barClassName ?? ''].join(' ')}
        style={{ width: `${pct}%` }}
      />
    </View>
  );
}

