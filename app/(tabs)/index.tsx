import { Ionicons } from '@expo/vector-icons';
import { LineChart } from 'react-native-gifted-charts';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useMemo, useState } from 'react';
import { Alert, FlatList, Text, View } from 'react-native';

import type { DashboardStats } from '../../lib/db/queries/dashboard';
import { getDashboardStats } from '../../lib/db/queries/dashboard';
import { Card } from '../../components/ui/Card';
import { MetricCard } from '../../components/ui/MetricCard';
import { ProgressBar } from '../../components/ui/ProgressBar';

export default function DashboardScreen() {
  const db = useSQLiteContext();
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<DashboardStats | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const s = await getDashboardStats(db);
        if (!cancelled) setStats(s);
      } catch (e) {
        if (!cancelled) Alert.alert('Erreur', e instanceof Error ? e.message : 'Impossible charger le dashboard.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [db]);

  const chartData = useMemo(() => {
    if (!stats) return [];
    return stats.attendanceLast7Days.map((d) => ({ value: d.rate }));
  }, [stats]);

  return (
    <View className="flex-1 px-5 py-4 gap-4">
      <View className="flex-row items-end justify-between">
        <View>
          <Text className="text-[20px] font-semibold text-[#111827] dark:text-white">Dashboard</Text>
          <Text className="mt-1 text-[13px] text-[#6B7280] dark:text-[#94A3B8]">
            Synthèse globale (données locales)
          </Text>
        </View>
        <View className="flex-row items-center gap-2">
          <Ionicons name="bulb-outline" size={18} color="#4F46E5" />
          <Text className="text-[13px] font-semibold text-[#111827] dark:text-white">
            {loading ? 'Chargement...' : 'OK'}
          </Text>
        </View>
      </View>

      <View className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <MetricCard
          value={stats ? String(stats.studentsCount) : '—'}
          label="Étudiants"
          icon={<Ionicons name="people-outline" size={20} color="#4F46E5" />}
        />
        <MetricCard
          value={stats ? `${Math.round(stats.averageAttendanceRate)}%` : '—'}
          label="Présence moyenne"
          icon={<Ionicons name="time-outline" size={20} color="#10B981" />}
        />
        <MetricCard
          value={stats ? stats.averageGeneralGrade.toFixed(1) : '—'}
          label="Moyenne générale (/20)"
          icon={<Ionicons name="school-outline" size={20} color="#4F46E5" />}
        />
      </View>

      <Card>
        <View className="flex-row items-center justify-between">
          <Text className="text-[16px] font-semibold text-[#111827] dark:text-white">Présences (7 jours)</Text>
          <Text className="text-[13px] text-[#6B7280] dark:text-[#94A3B8]">
            Taux moyen: {stats ? `${Math.round(stats.averageAttendanceRate)}%` : '—'}
          </Text>
        </View>

        <View className="mt-3">
          {stats ? (
            <>
              <LineChart
                data={chartData}
                height={220}
                width={300}
                curved
                color="#4F46E5"
                thickness={3}
                initialSpacing={0}
                spacing={20}
                hideRules
                hideYAxisText
                yAxisColor="#94A3B8"
              />
              <View className="mt-2">
                {stats.attendanceLast7Days.map((d) => (
                  <View key={d.date} className="mb-2">
                    <View className="flex-row justify-between mb-1">
                      <Text className="text-[12px] font-medium text-[#6B7280] dark:text-[#94A3B8]">{d.date.slice(5)}</Text>
                      <Text className="text-[12px] font-semibold text-[#111827] dark:text-white">{Math.round(d.rate)}%</Text>
                    </View>
                    <ProgressBar progress={d.total === 0 ? 0 : d.rate / 100} />
                  </View>
                ))}
              </View>
            </>
          ) : null}
        </View>
      </Card>

      <Card>
        <Text className="text-[16px] font-semibold text-[#111827] dark:text-white mb-3">Sessions récentes</Text>
        {stats ? (
          <FlatList
            data={stats.recentSessions}
            keyExtractor={(item) => String(item.sessionId)}
            ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
            renderItem={({ item }) => (
              <View className="flex-row items-center justify-between">
                <View style={{ flex: 1 }}>
                  <Text className="text-[14px] font-semibold text-[#111827] dark:text-white">
                    {item.subjectName} — {item.className}
                  </Text>
                  <Text className="mt-1 text-[12px] text-[#6B7280] dark:text-[#94A3B8]">
                    {item.date} • {item.startTime}-{item.endTime}
                  </Text>
                </View>
                <View
                  className="h-3 w-3 rounded-full ml-3"
                  style={{ backgroundColor: item.subjectColor }}
                />
              </View>
            )}
          />
        ) : null}
      </Card>
    </View>
  );
}

