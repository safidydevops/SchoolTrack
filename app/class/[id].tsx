import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Pressable, Text, View } from 'react-native';

import type { ClassDetail } from '../../lib/db/queries/classes';
import { getClassDetail } from '../../lib/db/queries/classes';
import { useSQLiteContext } from 'expo-sqlite';
import { AvatarCircle } from '../../components/ui/AvatarCircle';
import { Card } from '../../components/ui/Card';

export default function ClassDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const db = useSQLiteContext();

  const classId = useMemo(() => {
    const n = Number(id);
    return Number.isFinite(n) ? n : null;
  }, [id]);

  const [loading, setLoading] = useState(true);
  const [detail, setDetail] = useState<ClassDetail | null>(null);

  useEffect(() => {
    if (!classId) return;
    let cancelled = false;
    (async () => {
      try {
        const d = await getClassDetail(db, classId);
        if (!cancelled) setDetail(d);
      } catch (e) {
        if (!cancelled) Alert.alert('Erreur', e instanceof Error ? e.message : 'Impossible charger la classe.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [classId, db]);

  if (loading) {
    return (
      <View className="flex-1 items-center justify-center">
        <ActivityIndicator />
      </View>
    );
  }

  if (!detail) {
    return (
      <View className="flex-1 px-5 py-4 items-center justify-center">
        <Text className="text-[16px] font-semibold text-[#111827] dark:text-white">Classe introuvable</Text>
      </View>
    );
  }

  return (
    <View className="flex-1 px-5 py-4 gap-4">
      <Card>
        <View className="flex-row items-start justify-between gap-3">
          <View style={{ flex: 1 }}>
            <Text className="text-[20px] font-semibold text-[#111827] dark:text-white">{detail.name}</Text>
            <Text className="mt-1 text-[13px] text-[#6B7280] dark:text-[#94A3B8]">
              {detail.level} • Année {detail.year}
            </Text>
            <Text className="mt-2 text-[13px] font-medium text-[#6B7280] dark:text-[#94A3B8]">
              Professeur: {detail.teacherName}
            </Text>
            <View className="mt-3 flex-row gap-2">
              <View className="rounded-full bg-[#EEF2FF] px-3 py-1">
                <Text className="text-[12px] font-semibold text-[#4F46E5]"> {detail.students.length} étudiants </Text>
              </View>
              <View className="rounded-full bg-[#ECFDF5] px-3 py-1">
                <Text className="text-[12px] font-semibold text-[#059669]"> {detail.subjects.length} matières </Text>
              </View>
            </View>
          </View>
          <View className="h-12 w-12 rounded-full items-center justify-center" style={{ backgroundColor: '#4F46E5' }}>
            <Text className="text-white font-semibold text-[16px]">{detail.name.slice(0, 1)}</Text>
          </View>
        </View>

        <View className="mt-4">
          <Text className="text-[14px] font-semibold text-[#111827] dark:text-white">Matières</Text>
          <View className="mt-2 flex-row flex-wrap gap-2">
            {detail.subjects.map((s) => (
              <View
                key={s.subjectId}
                className="flex-row items-center rounded-full px-3 py-1"
                style={{ backgroundColor: `${s.color}22` }}
              >
                <View className="h-2.5 w-2.5 rounded-full mr-2" style={{ backgroundColor: s.color }} />
                <Text className="text-[12px] font-semibold" style={{ color: s.color }}>{s.name}</Text>
              </View>
            ))}
          </View>
        </View>
      </Card>

      <Card>
        <View className="flex-row items-center justify-between mb-3">
          <Text className="text-[16px] font-semibold text-[#111827] dark:text-white">Étudiants</Text>
          <Text className="text-[13px] text-[#6B7280] dark:text-[#94A3B8]">{detail.students.length}</Text>
        </View>

        <FlatList
          data={detail.students}
          keyExtractor={(item) => String(item.studentId)}
          ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
          renderItem={({ item }) => (
            <Pressable
              onPress={() => router.push(`/student/${item.studentId}`)}
              className="rounded-[12px] border border-[#E5E7EB] bg-white dark:border-[#1F2937] dark:bg-[#111827] p-3"
            >
              <View className="flex-row items-center gap-3">
                <AvatarCircle
                  name={`${item.firstName} ${item.name}`}
                  backgroundColor="#4F46E5"
                  size="sm"
                />
                <View style={{ flex: 1 }}>
                  <Text className="text-[14px] font-semibold text-[#111827] dark:text-white">
                    {item.firstName} {item.name}
                  </Text>
                  <Text className="mt-1 text-[12px] text-[#6B7280] dark:text-[#94A3B8]">
                    #{item.studentNumber}
                  </Text>
                  {item.email ? (
                    <Text className="mt-1 text-[12px] text-[#6B7280] dark:text-[#94A3B8]">
                      {item.email}
                    </Text>
                  ) : null}
                </View>
                <View className="h-3 w-3 rounded-full" style={{ backgroundColor: '#10B981' }} />
              </View>
            </Pressable>
          )}
        />
      </Card>
    </View>
  );
}

