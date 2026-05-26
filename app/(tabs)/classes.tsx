import { useSQLiteContext } from 'expo-sqlite';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, FlatList, Pressable, Text, View } from 'react-native';

import type { ClassOverview } from '../../lib/db/queries/classes';
import { getClassesOverview } from '../../lib/db/queries/classes';
import { Card } from '../../components/ui/Card';

export default function ClassesScreen() {
  const db = useSQLiteContext();
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [classes, setClasses] = useState<ClassOverview[]>([]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const rows = await getClassesOverview(db);
        if (!cancelled) setClasses(rows);
      } catch (e) {
        if (!cancelled) Alert.alert('Erreur', e instanceof Error ? e.message : 'Impossible charger les classes.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [db]);

  return (
    <View className="flex-1 px-5 py-4 gap-4">
      <View className="flex-row items-end justify-between">
        <View>
          <Text className="text-[20px] font-semibold text-[#111827] dark:text-white">Classes</Text>
          <Text className="mt-1 text-[13px] text-[#6B7280] dark:text-[#94A3B8]">
            {loading ? 'Chargement...' : `Total: ${classes.length}`}
          </Text>
        </View>
        <View className="h-10 w-10 rounded-full items-center justify-center" style={{ backgroundColor: '#E5E7EB' }}>
          <Text className="text-[14px] font-semibold" style={{ color: '#111827' }}>
            {classes.length}
          </Text>
        </View>
      </View>

      <FlatList
        data={classes}
        keyExtractor={(item) => String(item.classId)}
        ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
        renderItem={({ item }) => (
          <Pressable
            onPress={() => {
              router.push(`/class/${item.classId}`);
            }}
          >
            <Card>
              <View className="flex-row items-start justify-between gap-3">
                <View style={{ flex: 1 }}>
                  <Text className="text-[16px] font-semibold text-[#111827] dark:text-white">
                    {item.name}
                  </Text>
                  <Text className="mt-1 text-[13px] text-[#6B7280] dark:text-[#94A3B8]">
                    {item.level} • Année {item.year} • {item.teacherName}
                  </Text>
                  <View className="mt-3 flex-row gap-2">
                    <View className="rounded-full bg-[#EEF2FF] dark:bg-[#1F2937] px-3 py-1">
                      <Text className="text-[12px] font-semibold text-[#4F46E5] dark:text-[#C7D2FE]">
                        {item.studentsCount} étudiants
                      </Text>
                    </View>
                    <View className="rounded-full bg-[#ECFDF5] dark:bg-[#1F2937] px-3 py-1">
                      <Text className="text-[12px] font-semibold text-[#059669] dark:text-[#A7F3D0]">
                        {item.subjectsCount} matières
                      </Text>
                    </View>
                  </View>
                </View>
                <View className="h-10 w-10 rounded-full items-center justify-center" style={{ backgroundColor: '#4F46E5' }}>
                  <Text className="text-white font-semibold">→</Text>
                </View>
              </View>
            </Card>
          </Pressable>
        )}
        ListEmptyComponent={
          !loading ? (
            <View className="py-10 items-center">
              <Text className="text-[14px] font-semibold text-[#111827] dark:text-white">
                Aucune classe
              </Text>
              <Text className="mt-2 text-[13px] text-[#6B7280] dark:text-[#94A3B8] text-center">
                Les données de démonstration n’ont peut-être pas été initialisées.
              </Text>
            </View>
          ) : null
        }
      />
    </View>
  );
}

