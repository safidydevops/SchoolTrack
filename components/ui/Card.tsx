import type { ReactNode } from 'react';
import { View } from 'react-native';

type CardProps = {
  children: ReactNode;
  className?: string;
};

export function Card({ children, className }: CardProps) {
  return (
    <View
      className={[
        'rounded-[12px] border border-[#E5E7EB] bg-white p-4',
        'dark:border-[#1F2937] dark:bg-[#0B1220]',
        className ?? '',
      ].join(' ')}
    >
      {children}
    </View>
  );
}

