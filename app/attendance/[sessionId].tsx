import { Ionicons } from '@expo/vector-icons';
import { useSQLiteContext } from 'expo-sqlite';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, Text, View } from 'react-native';

import type { AttendanceSessionDetails } from '../../lib/db/queries/attendance';
import {
  bulkSetAttendanceStatus,
  getAttendanceSessionDetails,
  setAttendanceStatus,
} from '../../lib/db/queries/attendance';
import type { AttendanceStatus } from '../../lib/db/schema';
import { AvatarCircle } from '../../components/ui/AvatarCircle';
import { Card } from '../../components/ui/Card';
import { StatusBadge } from '../../components/ui/StatusBadge';

export default function AttendanceSessionDetailScreen() {
  const { sessionId } = useLocalSearchParams<{ sessionId: string }>();
  const router = useRouter();
  const db = useSQLiteContext();

  const parsedId = useMemo(() => {
    const n = Number(sessionId);
    return Number.isFinite(n) ? n : null;
  }, [sessionId]);

  const [loading, setLoading] = useState(true);
  const [details, setDetails] = useState<AttendanceSessionDetails | null>(null);

  useEffect(() => {
    if (!parsedId) return;
    let cancelled = false;
    (async () => {
      try {
        const d = await getAttendanceSessionDetails(db, parsedId);
        if (!cancelled) setDetails(d);
      } catch (e) {
        if (!cancelled) Alert.alert('Erreur', e instanceof Error ? e.message : 'Impossible charger la session.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [db, parsedId]);

  const statuses: AttendanceStatus[] = ['present', 'absent', 'late', 'excused'];

  const setAllPresent = async () => {
    if (!details) return;
    try {
      await bulkSetAttendanceStatus({ db, sessionId: details.sessionId, status: 'present' });
      setDetails((prev) =>
        prev
          ? {
              ...prev,
              records: prev.records.map((r) => ({ ...r, status: 'present', note: null })),
              presentCount: prev.records.length,
            }
          : prev
      );
    } catch (e) {
      Alert.alert('Erreur', e instanceof Error ? e.message : 'Impossible mettre tous présents.');
    }
  };

  const updateStatus = async (studentId: number, status: AttendanceStatus) => {
    if (!details) return;
    try {
      await setAttendanceStatus({
        db,
        sessionId: details.sessionId,
        studentId,
        status,
        note: null,
      });

      setDetails((prev) => {
        if (!prev) return prev;
        const updated = prev.records.map((r) =>
          r.studentId === studentId ? { ...r, status, note: null } : r
        );
        const attendedStatuses: AttendanceStatus[] = ['present', 'late', 'excused'];
        const presentCount = updated.reduce(
          (acc, r) => (attendedStatuses.includes(r.status) ? acc + 1 : acc),
          0
        );
        return { ...prev, records: updated, presentCount };
      });
    } catch (e) {
      Alert.alert('Erreur', e instanceof Error ? e.message : 'Impossible mettre à jour le statut.');
    }
  };

  if (loading) {
    return (
      <View className="flex-1 items-center justify-center">
        <Text className="text-[14px]">Chargement...</Text>
      </View>
    );
  }

  if (!details) {
    return (
      <View className="flex-1 px-5 items-center justify-center">
        <Text className="text-[16px] font-semibold text-[#111827] dark:text-white">
          Session introuvable
        </Text>
      </View>
    );
  }

  return (
    <ScrollView className="flex-1 bg-transparent">
      <View className="flex-1 px-5 py-4 gap-4">
        <Card>
          <View className="flex-row items-start justify-between gap-3">
            <View style={{ flex: 1 }}>
              <Text className="text-[18px] font-semibold text-[#111827] dark:text-white">
                {details.subjectName}
              </Text>
              <Text className="mt-1 text-[13px] text-[#6B7280] dark:text-[#94A3B8]">
                {details.className} • {details.date} • {details.startTime}-{details.endTime}
              </Text>
              <View className="mt-3 flex-row items-center gap-2">
                <Ionicons name="checkmark-done" size={18} color="#10B981" />
                <Text className="text-[13px] font-semibold text-[#111827] dark:text-white">
                  {details.presentCount}/{details.totalCount} présents
                </Text>
              </View>
            </View>
            <View
              className="h-10 w-10 rounded-full items-center justify-center"
              style={{ backgroundColor: details.subjectColor }}
            >
              <Text className="text-white font-semibold">{details.subjectName.slice(0, 1).toUpperCase()}</Text>
            </View>
          </View>

          <Pressable onPress={setAllPresent} className="mt-4 rounded-[14px] bg-[#10B981] py-3 items-center">
            <Text className="text-white font-semibold">Tous présents</Text>
          </Pressable>
        </Card>

        <Card>
          <Text className="text-[16px] font-semibold text-[#111827] dark:text-white mb-3">
            Étudiants
          </Text>

          <View className="gap-3">
            {details.records.map((r) => (
              <View
                key={r.studentId}
                className="rounded-[12px] border border-[#E5E7EB] dark:border-[#1F2937] bg-white dark:bg-[#111827] p-3"
              >
                <View className="flex-row items-center justify-between gap-3">
                  <View className="flex-row items-center gap-3" style={{ flex: 1 }}>
                    <AvatarCircle
                      name={`${r.firstName} ${r.name}`}
                      backgroundColor="#4F46E5"
                      size="sm"
                    />
                    <View style={{ flex: 1 }}>
                      <Text className="text-[14px] font-semibold text-[#111827] dark:text-white">
                        {r.firstName} {r.name}
                      </Text>
                      <Text className="mt-1 text-[12px] text-[#6B7280] dark:text-[#94A3B8]">
                        #{r.studentNumber}
                      </Text>
                    </View>
                  </View>

                  <View className="flex-row items-center gap-2">
                    <StatusBadge status={r.status} />
                  </View>
                </View>

                <View className="mt-3 flex-row flex-wrap gap-2">
                  {statuses.map((s) => {
                    const active = r.status === s;
                    const bg =
                      s === 'present'
                        ? '#10B981'
                        : s === 'absent'
                          ? '#EF4444'
                          : s === 'late'
                            ? '#F59E0B'
                            : '#3B82F6';
                    return (
                      <Pressable
                        key={s}
                        onPress={() => updateStatus(r.studentId, s)}
                        className="px-3 py-2 rounded-full"
                        style={{ backgroundColor: bg, opacity: active ? 1 : 0.9 }}
                      >
                        <Text className="text-white text-[12px] font-semibold">
                          {s === 'present' ? 'Présent' : s === 'absent' ? 'Absent' : s === 'late' ? 'Retard' : 'Excusé'}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ))}
          </View>
        </Card>

        <View className="items-center pb-10">
          <Pressable
            onPress={() => router.back()}
            className="mt-2 rounded-[12px] border border-[#E5E7EB] dark:border-[#1F2937] bg-white dark:bg-[#111827] px-4 py-2"
          >
            <Text className="text-[13px] font-semibold text-[#111827] dark:text-white">
              Retour
            </Text>
          </Pressable>
        </View>
      </View>
    </ScrollView>
  );
}

