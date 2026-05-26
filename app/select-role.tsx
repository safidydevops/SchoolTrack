import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, Text, View } from 'react-native';

import { useRoleStore } from '../lib/store/roleStore';

export default function SelectRoleScreen() {
  const router = useRouter();
  const setRole = useRoleStore((s) => s.setRole);

  const cards = useMemo(
    () =>
      [
        {
          role: 'professor' as const,
          title: 'Professeur',
          subtitle: 'Classes, matières, présences, notes',
          icon: 'school-outline' as const,
          color: '#4F46E5',
        },
        {
          role: 'admin' as const,
          title: 'Administrateur',
          subtitle: 'Vue globale & statistiques',
          icon: 'settings-outline' as const,
          color: '#10B981',
        },
      ] as const,
    []
  );

  return (
    <View className="flex-1 bg-[#F9FAFB] dark:bg-[#0F172A] px-6 items-center justify-center">
      <View className="w-full max-w-[420px]">
        <Text className="text-[28px] font-semibold text-[#111827] dark:text-white mb-3">
          SchoolTrack
        </Text>
        <Text className="text-[14px] text-[#6B7280] dark:text-[#94A3B8] mb-6">
          Sélectionnez votre rôle (données locales, pas d’auth réseau).
        </Text>

        <View className="gap-4">
          {cards.map((c) => (
            <Pressable
              key={c.role}
              onPress={() => {
                setRole(c.role);
                router.replace('/');
              }}
              className="rounded-[14px] border border-[#E5E7EB] dark:border-[#1F2937] bg-white dark:bg-[#111827] p-4"
            >
              <View className="flex-row items-center gap-3">
                <View
                  className="h-12 w-12 items-center justify-center rounded-full"
                  style={{ backgroundColor: c.color }}
                >
                  <Ionicons name={c.icon} size={22} color="#fff" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text className="text-[18px] font-semibold text-[#111827] dark:text-white">
                    {c.title}
                  </Text>
                  <Text className="text-[13px] mt-1 text-[#6B7280] dark:text-[#94A3B8]">
                    {c.subtitle}
                  </Text>
                </View>
              </View>
            </Pressable>
          ))}
        </View>
      </View>
    </View>
  );
}

