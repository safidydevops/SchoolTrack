import { useMemo } from 'react';
import type { ReactNode } from 'react';
import { Text, View } from 'react-native';

type AvatarSize = 'sm' | 'md' | 'lg';

type AvatarCircleProps = {
  name: string;
  backgroundColor: string;
  size?: AvatarSize;
  renderFallback?: ReactNode;
};

function getInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/g)
    .filter(Boolean);
  const first = parts[0]?.[0] ?? '';
  const second = parts.length > 1 ? parts[parts.length - 1]?.[0] ?? '' : '';
  const initials = (first + second).toUpperCase();
  return initials || 'S';
}

export function AvatarCircle({
  name,
  backgroundColor,
  size = 'md',
  renderFallback,
}: AvatarCircleProps) {
  const initials = useMemo(() => getInitials(name), [name]);

  const dim =
    size === 'sm' ? 'h-9 w-9 text-[13px]' : size === 'lg' ? 'h-14 w-14 text-[17px]' : 'h-11 w-11 text-[14px]';

  return (
    <View
      className={[
        'items-center justify-center rounded-full',
        dim,
      ].join(' ')}
      style={{ backgroundColor }}
    >
      <Text className="font-semibold text-white">{initials}</Text>
    </View>
  );
}

