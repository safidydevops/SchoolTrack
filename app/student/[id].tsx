import { useSQLiteContext } from 'expo-sqlite';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Alert, Dimensions, FlatList, Pressable, ScrollView, Text, View } from 'react-native';
import { LineChart } from 'react-native-gifted-charts';

import type { GradePeriodSelection, GradeRow, GradeSubjectSelection } from '../../lib/db/queries/grades';
import { getGradePeriodsByClass, getGradeSubjectsByClass, listGrades } from '../../lib/db/queries/grades';
import type { StudentBasic } from '../../lib/db/queries/students';
import { getStudentBasic, getStudentGradeEvolution } from '../../lib/db/queries/students';
import { gradeColor20, normalizeTo20, weightedAverage20 } from '../../lib/utils/grades';

import { Card } from '../../components/ui/Card';
import { ProgressBar } from '../../components/ui/ProgressBar';
import { AvatarCircle } from '../../components/ui/AvatarCircle';

function computeTodayISO(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function isDateBetween(iso: string, start?: string, end?: string): boolean {
  if (!start || !end) return false;
  return iso >= start && iso <= end;
}

export default function StudentDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const db = useSQLiteContext();

  const studentId = useMemo(() => {
    const n = Number(id);
    return Number.isFinite(n) ? n : null;
  }, [id]);

  const [basic, setBasic] = useState<StudentBasic | null>(null);
  const [loading, setLoading] = useState(true);

  const [periods, setPeriods] = useState<GradePeriodSelection[]>([]);
  const [subjects, setSubjects] = useState<GradeSubjectSelection[]>([]);

  const todayISO = useMemo(() => computeTodayISO(), []);

  const [selectedPeriodId, setSelectedPeriodId] = useState<number>(0);
  const [selectedSubjectId, setSelectedSubjectId] = useState<number>(0); // 0 = Toutes

  const [grades, setGrades] = useState<GradeRow[]>([]);
  const [evolution, setEvolution] = useState<Array<{ date: string; valueOn20: number }>>([]);

  useEffect(() => {
    if (!studentId) return;
    let cancelled = false;
    (async () => {
      try {
        const s = await getStudentBasic(db, studentId);
        if (cancelled) return;
        setBasic(s);
        if (s?.classId) {
          const [p, subj] = await Promise.all([
            getGradePeriodsByClass(db, s.classId),
            getGradeSubjectsByClass(db, s.classId),
          ]);
          if (cancelled) return;
          setPeriods(p);
          setSubjects(subj);

          const inProgress = p.find((x) => isDateBetween(todayISO, x.startDate, x.endDate));
          setSelectedPeriodId(inProgress?.periodId ?? p[0]?.periodId ?? 0);
        }
      } catch (e) {
        if (!cancelled) {
          Alert.alert('Erreur', e instanceof Error ? e.message : 'Impossible charger le profil.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [db, studentId, todayISO]);

  const refreshGrades = async () => {
    if (!studentId) return;
    const subjectId = selectedSubjectId || undefined;
    const periodId = selectedPeriodId || undefined;
    const rows = await listGrades(db, { studentId, periodId, subjectId, limit: 250 });
    setGrades(rows);
  };

  useEffect(() => {
    if (!basic) return;
    void refreshGrades();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [basic, selectedPeriodId, selectedSubjectId]);

  useEffect(() => {
    if (!studentId) return;
    if (!selectedPeriodId) {
      setEvolution([]);
      return;
    }
    if (!selectedSubjectId) {
      setEvolution([]);
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        const points = await getStudentGradeEvolution({
          db,
          studentId,
          periodId: selectedPeriodId,
          subjectId: selectedSubjectId,
        });
        if (cancelled) return;
        setEvolution(points.map((p) => ({ date: p.date, valueOn20: p.valueOn20 })));
      } catch (e) {
        if (!cancelled) {
          // eslint-disable-next-line no-alert
          Alert.alert('Erreur', e instanceof Error ? e.message : 'Impossible charger l’évolution.');
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [db, studentId, selectedPeriodId, selectedSubjectId]);

  const avgSimple20 = useMemo(() => {
    if (grades.length === 0) return 0;
    const sum = grades.reduce((acc, g) => acc + normalizeTo20(g.value, g.maxValue), 0);
    return sum / grades.length;
  }, [grades]);

  const avgWeighted20 = useMemo(() => {
    if (grades.length === 0) return 0;
    return weightedAverage20(grades.map((g) => ({ value: g.value, maxValue: g.maxValue, coefficient: g.coefficient })));
  }, [grades]);

  const subjectForChart = useMemo(() => subjects.find((s) => s.subjectId === selectedSubjectId) ?? null, [subjects, selectedSubjectId]);
  const chartData = useMemo(() => evolution.map((p) => ({ value: p.valueOn20 })), [evolution]);
  const width = Dimensions.get('window').width - 40;
  const graphColor = subjectForChart?.color ?? '#4F46E5';

  if (loading) {
    return (
      <ScrollView className="flex-1 px-5 py-4">
        <View className="items-center justify-center py-10">
          <Text className="text-[14px]">Chargement...</Text>
        </View>
      </ScrollView>
    );
  }

  if (!basic || !studentId) {
    return (
      <ScrollView className="flex-1 px-5 py-4">
        <View className="items-center justify-center py-10">
          <Text className="text-[16px] font-semibold text-[#111827] dark:text-white">Étudiant introuvable</Text>
        </View>
      </ScrollView>
    );
  }

  return (
    <ScrollView className="flex-1 bg-transparent">
      <View className="flex-1 px-5 py-4 gap-4">
        <Card>
          <View className="flex-row items-start justify-between gap-3">
            <View style={{ flex: 1 }}>
              <Text className="text-[20px] font-semibold text-[#111827] dark:text-white">
                {basic.firstName} {basic.name}
              </Text>
              <Text className="mt-1 text-[13px] text-[#6B7280] dark:text-[#94A3B8]">
                #{basic.studentNumber} • {basic.className} ({basic.classLevel} • {basic.classYear})
              </Text>
              {basic.email ? (
                <Text className="mt-2 text-[13px] text-[#6B7280] dark:text-[#94A3B8]">{basic.email}</Text>
              ) : null}
            </View>
            <AvatarCircle name={`${basic.firstName} ${basic.name}`} backgroundColor="#4F46E5" size="md" />
          </View>
        </Card>

        <Card>
          <View className="flex-row items-center justify-between">
            <View>
              <Text className="text-[13px] font-semibold text-[#374151] dark:text-[#CBD5E1]">Moyenne simple</Text>
              <Text className="text-[18px] font-semibold" style={{ color: gradeColor20(avgSimple20) }}>
                {avgSimple20.toFixed(1)}/20
              </Text>
            </View>
            <View className="items-end">
              <Text className="text-[13px] font-semibold text-[#374151] dark:text-[#CBD5E1]">Moyenne pondérée</Text>
              <Text className="text-[18px] font-semibold" style={{ color: gradeColor20(avgWeighted20) }}>
                {avgWeighted20.toFixed(1)}/20
              </Text>
            </View>
          </View>

          <View className="mt-3">
            <ProgressBar progress={avgWeighted20 / 20} />
          </View>

          <Text className="mt-2 text-[12px] text-[#6B7280] dark:text-[#94A3B8]">
            {grades.length} note(s) affichée(s)
          </Text>
        </Card>

        <Card>
          <Text className="text-[16px] font-semibold text-[#111827] dark:text-white mb-3">Période & matière</Text>

          <View className="gap-2">
            <View>
              <Text className="text-[13px] font-semibold text-[#374151] dark:text-[#CBD5E1] mb-2">Période</Text>
              <FlatList
                data={[{ periodId: 0, name: 'Toutes', classId: basic.classId } as GradePeriodSelection, ...periods]}
                horizontal
                showsHorizontalScrollIndicator={false}
                keyExtractor={(p) => String(p.periodId)}
                contentContainerStyle={{ gap: 10 }}
                renderItem={({ item }) => (
                  <Pressable
                    onPress={() => setSelectedPeriodId(item.periodId)}
                    className={[
                      'px-4 py-2 rounded-full border',
                      item.periodId === selectedPeriodId
                        ? 'border-[#4F46E5] bg-[#EEF2FF]'
                        : 'border-[#E5E7EB] dark:border-[#1F2937] bg-white dark:bg-[#111827]',
                    ].join(' ')}
                  >
                    <Text className="text-[13px] font-semibold text-[#111827] dark:text-white">{item.name}</Text>
                  </Pressable>
                )}
              />
            </View>

            <View>
              <Text className="text-[13px] font-semibold text-[#374151] dark:text-[#CBD5E1] mb-2">Matière</Text>
              <FlatList
                data={[{ subjectId: 0, name: 'Toutes', color: '#64748B', classId: basic.classId } as GradeSubjectSelection, ...subjects]}
                horizontal
                showsHorizontalScrollIndicator={false}
                keyExtractor={(s) => String(s.subjectId)}
                contentContainerStyle={{ gap: 10 }}
                renderItem={({ item }) => (
                  <Pressable
                    onPress={() => setSelectedSubjectId(item.subjectId)}
                    className={[
                      'px-4 py-2 rounded-full border flex-row items-center gap-2',
                      item.subjectId === selectedSubjectId
                        ? 'border-[#4F46E5] bg-[#EEF2FF]'
                        : 'border-[#E5E7EB] dark:border-[#1F2937] bg-white dark:bg-[#111827]',
                    ].join(' ')}
                  >
                    <View className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: item.color }} />
                    <Text className="text-[13px] font-semibold text-[#111827] dark:text-white">{item.name}</Text>
                  </Pressable>
                )}
              />
            </View>
          </View>
        </Card>

        <Card>
          <Text className="text-[16px] font-semibold text-[#111827] dark:text-white mb-3">
            Graphique d’évolution
          </Text>
          {selectedSubjectId ? (
            evolution.length > 0 ? (
              <LineChart
                data={chartData}
                height={220}
                width={Math.max(260, width)}
                curved
                color={graphColor}
                thickness={3}
                initialSpacing={0}
                spacing={18}
                hideRules
                hideYAxisText
                yAxisColor="#94A3B8"
              />
            ) : (
              <Text className="text-[13px] text-[#6B7280] dark:text-[#94A3B8]">
                Aucune donnée pour cette matière/période.
              </Text>
            )
          ) : (
            <Text className="text-[13px] text-[#6B7280] dark:text-[#94A3B8]">
              Sélectionnez une matière pour voir l’évolution.
            </Text>
          )}
          {evolution.length > 0 && selectedSubjectId ? (
            <View className="mt-2">
              {evolution.slice(-5).map((p) => (
                <View key={p.date + String(p.valueOn20)} className="flex-row justify-between mb-2">
                  <Text className="text-[12px] font-medium text-[#6B7280] dark:text-[#94A3B8]">
                    {p.date.slice(5)}
                  </Text>
                  <Text className="text-[12px] font-semibold" style={{ color: gradeColor20(p.valueOn20) }}>
                    {p.valueOn20.toFixed(1)}/20
                  </Text>
                </View>
              ))}
            </View>
          ) : null}
        </Card>

        <Card>
          <Text className="text-[16px] font-semibold text-[#111827] dark:text-white mb-3">
            Toutes les notes
          </Text>
          {grades.length === 0 ? (
            <View className="py-6">
              <Text className="text-[14px] font-semibold text-[#111827] dark:text-white">Aucune note</Text>
              <Text className="mt-1 text-[13px] text-[#6B7280] dark:text-[#94A3B8]">
                Essayez une autre période ou matière.
              </Text>
            </View>
          ) : (
            <FlatList
              data={grades}
              keyExtractor={(g) => String(g.gradeId)}
              ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
              renderItem={({ item }) => {
                const v20 = normalizeTo20(item.value, item.maxValue);
                const color = gradeColor20(v20);
                return (
                  <View className="rounded-[12px] border border-[#E5E7EB] dark:border-[#1F2937] bg-white dark:bg-[#111827] px-4 py-3">
                    <View className="flex-row items-start justify-between gap-3">
                      <View style={{ flex: 1 }}>
                        <Text className="text-[14px] font-semibold text-[#111827] dark:text-white">
                          {item.subjectName} • {item.type}
                        </Text>
                        <Text className="mt-1 text-[12px] text-[#6B7280] dark:text-[#94A3B8]">
                          {item.date} • coeff {item.coefficient} • {item.periodName}
                        </Text>
                        {item.comment ? (
                          <Text className="mt-2 text-[12px] text-[#6B7280] dark:text-[#94A3B8]">{item.comment}</Text>
                        ) : null}
                      </View>
                      <View className="items-end">
                        <Text className="text-[16px] font-semibold" style={{ color }}>
                          {v20.toFixed(1)}/20
                        </Text>
                        <Text className="mt-1 text-[12px] text-[#6B7280] dark:text-[#94A3B8]">
                          {item.value}/{item.maxValue}
                        </Text>
                      </View>
                    </View>
                  </View>
                );
              }}
            />
          )}
        </Card>

        <View className="items-center pb-10">
          <Pressable
            onPress={() => router.back()}
            className="mt-2 rounded-[12px] border border-[#E5E7EB] dark:border-[#1F2937] bg-white dark:bg-[#111827] px-4 py-2"
          >
            <Text className="text-[13px] font-semibold text-[#111827] dark:text-white">Retour</Text>
          </Pressable>
        </View>
      </View>
    </ScrollView>
  );
}

