import { Ionicons } from '@expo/vector-icons';
import { useSQLiteContext } from 'expo-sqlite';
import { useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Alert, FlatList, Pressable, Text, View } from 'react-native';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';

import { Card } from '../../components/ui/Card';
import type { ClassSelection, SubjectSelection } from '../../lib/db/queries/attendance';
import {
  createAttendanceSession,
  getAttendanceSessions,
  getClassesForAttendanceSelection,
  getSubjectsForClassSelection,
  type AttendanceSessionOverview,
} from '../../lib/db/queries/attendance';
import { toISODateLocal } from '../../lib/utils/dates';

const createSessionSchema = z.object({
  classId: z.number().int().positive(),
  subjectId: z.number().int().positive(),
  dateISO: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  startTime: z.string().regex(/^\d{2}:\d{2}$/),
  endTime: z.string().regex(/^\d{2}:\d{2}$/),
  notes: z.string().optional().nullable(),
});

type CreateSessionFormValues = z.infer<typeof createSessionSchema>;

export default function AttendanceScreen() {
  const db = useSQLiteContext();
  const router = useRouter();

  const [classes, setClasses] = useState<ClassSelection[]>([]);
  const [subjects, setSubjects] = useState<SubjectSelection[]>([]);
  const [loading, setLoading] = useState(true);

  const { control, watch, setValue, handleSubmit } = useForm<CreateSessionFormValues>({
    resolver: zodResolver(createSessionSchema),
    defaultValues: {
      classId: 0,
      subjectId: 0,
      dateISO: toISODateLocal(new Date()),
      startTime: '08:00',
      endTime: '09:00',
      notes: '',
    },
  });

  const watchedClassId = watch('classId');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const rows = await getClassesForAttendanceSelection(db);
        if (cancelled) return;
        setClasses(rows);
        if (rows[0]) {
          setValue('classId', rows[0].classId);
        }
      } catch (e) {
        if (!cancelled) Alert.alert('Erreur', e instanceof Error ? e.message : 'Impossible charger les classes.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [db, setValue]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!watchedClassId) {
        setSubjects([]);
        setValue('subjectId', 0);
        return;
      }
      try {
        const rows = await getSubjectsForClassSelection(db, watchedClassId);
        if (cancelled) return;
        setSubjects(rows);
        if (rows[0]) setValue('subjectId', rows[0].subjectId);
      } catch (e) {
        if (!cancelled) Alert.alert('Erreur', e instanceof Error ? e.message : 'Impossible charger les matières.');
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [db, setValue, watchedClassId]);

  const [sessions, setSessions] = useState<AttendanceSessionOverview[]>([]);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const rows = await getAttendanceSessions(db);
        if (!cancelled) setSessions(rows);
      } catch (e) {
        if (!cancelled) Alert.alert('Erreur', e instanceof Error ? e.message : 'Impossible charger les sessions.');
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [db]);

  const classLabel = useMemo(() => classes.find((c) => c.classId === watch('classId'))?.name, [classes, watch]);

  const onCreate = handleSubmit(async (values) => {
    try {
      const sessionId = await createAttendanceSession({
        db,
        subjectId: values.subjectId,
        classId: values.classId,
        dateISO: values.dateISO,
        startTime: values.startTime,
        endTime: values.endTime,
        notes: values.notes ?? null,
      });
      router.push(`/attendance/${sessionId}`);
    } catch (e) {
      Alert.alert('Erreur', e instanceof Error ? e.message : 'Impossible créer la session.');
    }
  });

  return (
    <View className="flex-1 px-5 py-4 gap-4">
      <View className="flex-row items-end justify-between">
        <View>
          <Text className="text-[20px] font-semibold text-[#111827] dark:text-white">Présences</Text>
          <Text className="mt-1 text-[13px] text-[#6B7280] dark:text-[#94A3B8]">
            Créer une session puis cocher les statuts
          </Text>
        </View>
        <View className="h-10 w-10 rounded-full items-center justify-center" style={{ backgroundColor: '#EEF2FF' }}>
          <Ionicons name="time-outline" size={18} color="#4F46E5" />
        </View>
      </View>

      <Card className="p-4">
        <Text className="text-[16px] font-semibold text-[#111827] dark:text-white mb-3">
          Nouvelle session
        </Text>

        <View className="gap-3">
          <Text className="text-[13px] font-semibold text-[#374151] dark:text-[#CBD5E1]">Classe</Text>
          <Controller
            control={control}
            name="classId"
            render={({ field }) => (
              <FlatList
                data={classes}
                horizontal
                showsHorizontalScrollIndicator={false}
                keyExtractor={(item) => String(item.classId)}
                contentContainerStyle={{ gap: 10 }}
                renderItem={({ item }) => (
                  <Pressable
                    onPress={() => field.onChange(item.classId)}
                    className={[
                      'px-4 py-2 rounded-full border',
                      item.classId === field.value
                        ? 'border-[#4F46E5] bg-[#EEF2FF]'
                        : 'border-[#E5E7EB] dark:border-[#1F2937] bg-white dark:bg-[#111827]',
                    ].join(' ')}
                  >
                    <Text className="text-[13px] font-semibold text-[#111827] dark:text-white">
                      {item.name}
                    </Text>
                  </Pressable>
                )}
              />
            )}
          />

          <Text className="text-[13px] font-semibold text-[#374151] dark:text-[#CBD5E1]">Matière</Text>
          <Controller
            control={control}
            name="subjectId"
            render={({ field }) => (
              <FlatList
                data={subjects}
                horizontal
                showsHorizontalScrollIndicator={false}
                keyExtractor={(item) => String(item.subjectId)}
                contentContainerStyle={{ gap: 10 }}
                renderItem={({ item }) => (
                  <Pressable
                    onPress={() => field.onChange(item.subjectId)}
                    className={[
                      'px-4 py-2 rounded-full border flex-row items-center gap-2',
                      item.subjectId === field.value
                        ? 'border-[#4F46E5] bg-[#EEF2FF]'
                        : 'border-[#E5E7EB] dark:border-[#1F2937] bg-white dark:bg-[#111827]',
                    ].join(' ')}
                  >
                    <View className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: item.color }} />
                    <Text className="text-[13px] font-semibold text-[#111827] dark:text-white">
                      {item.name}
                    </Text>
                  </Pressable>
                )}
              />
            )}
          />

          {/* Date/horaires */}
          <View className="flex-row gap-2">
            <View style={{ flex: 1 }}>
              <Text className="text-[13px] font-semibold text-[#374151] dark:text-[#CBD5E1] mb-1">Date (YYYY-MM-DD)</Text>
              <Controller
                control={control}
                name="dateISO"
                render={({ field }) => (
                  <View className="rounded-[12px] border border-[#E5E7EB] dark:border-[#1F2937] bg-white dark:bg-[#111827] px-3 py-2">
                    <Text
                      className="text-[14px] text-[#111827] dark:text-white"
                      onPress={() => {}}
                    >
                      {field.value}
                    </Text>
                  </View>
                )}
              />
            </View>
          </View>

          {/* On simplifie le formulaire de date (démo). */}
          <View className="flex-row gap-2">
            <View style={{ flex: 1 }}>
              <Text className="text-[13px] font-semibold text-[#374151] dark:text-[#CBD5E1] mb-1">Début (HH:MM)</Text>
              <Controller
                control={control}
                name="startTime"
                render={({ field }) => (
                  <View className="rounded-[12px] border border-[#E5E7EB] dark:border-[#1F2937] bg-white dark:bg-[#111827] px-3 py-2">
                    <Text className="text-[14px] text-[#111827] dark:text-white">{field.value}</Text>
                  </View>
                )}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text className="text-[13px] font-semibold text-[#374151] dark:text-[#CBD5E1] mb-1">Fin (HH:MM)</Text>
              <Controller
                control={control}
                name="endTime"
                render={({ field }) => (
                  <View className="rounded-[12px] border border-[#E5E7EB] dark:border-[#1F2937] bg-white dark:bg-[#111827] px-3 py-2">
                    <Text className="text-[14px] text-[#111827] dark:text-white">{field.value}</Text>
                  </View>
                )}
              />
            </View>
          </View>

          <Pressable
            onPress={() => {
              void onCreate();
            }}
            className="mt-2 rounded-[14px] bg-[#4F46E5] py-3 items-center"
          >
            <Text className="text-white font-semibold">Créer & ouvrir la session</Text>
          </Pressable>

          {/* TODO: notes + édition complète via RHF */}
        </View>
      </Card>

      <Card>
        <Text className="text-[16px] font-semibold text-[#111827] dark:text-white mb-3">
          Sessions récentes
        </Text>
        <FlatList
          data={sessions}
          keyExtractor={(item) => String(item.sessionId)}
          ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
          renderItem={({ item }) => (
            <Pressable
              onPress={() => router.push(`/attendance/${item.sessionId}`)}
              className="rounded-[12px] border border-[#E5E7EB] dark:border-[#1F2937] bg-white dark:bg-[#111827] px-4 py-3"
            >
              <View className="flex-row items-start justify-between gap-3">
                <View style={{ flex: 1 }}>
                  <Text className="text-[14px] font-semibold text-[#111827] dark:text-white">
                    {item.subjectName}
                  </Text>
                  <Text className="mt-1 text-[12px] text-[#6B7280] dark:text-[#94A3B8]">
                    {item.className} • {item.date} • {item.startTime}-{item.endTime}
                  </Text>
                </View>
                <View className="h-3 w-3 rounded-full" style={{ backgroundColor: item.subjectColor }} />
              </View>
            </Pressable>
          )}
          ListEmptyComponent={
            <Text className="text-[13px] text-[#6B7280] dark:text-[#94A3B8]">
              Aucune session.
            </Text>
          }
        />
      </Card>
    </View>
  );
}

