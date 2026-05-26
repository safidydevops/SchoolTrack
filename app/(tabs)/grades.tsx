import { Ionicons } from '@expo/vector-icons';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Controller, useFieldArray, useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';

import { Card } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';
import { ProgressBar } from '../../components/ui/ProgressBar';
import type {
  GradeClassSelection,
  GradePeriodSelection,
  GradeRow,
  GradeStudentSelection,
  GradeSubjectSelection,
} from '../../lib/db/queries/grades';
import {
  bulkCreateGrades,
  createGrade,
  deleteGrade,
  getGradeClasses,
  getGradePeriodsByClass,
  getGradeStudentsByClass,
  getGradeSubjectsByClass,
  listGrades,
  updateGrade,
} from '../../lib/db/queries/grades';
import type { GradeType } from '../../lib/db/schema';
import { gradeColor20, normalizeTo20, weightedAverage20 } from '../../lib/utils/grades';
import { toISODateLocal } from '../../lib/utils/dates';

const gradeTypes: Array<{ value: GradeType; label: string; color: string }> = [
  { value: 'exam', label: 'Examen', color: '#4F46E5' },
  { value: 'quiz', label: 'Quiz', color: '#06B6D4' },
  { value: 'homework', label: 'Devoir', color: '#10B981' },
  { value: 'oral', label: 'Oral', color: '#F59E0B' },
];

const singleGradeSchema = z.object({
  studentId: z.number().int().positive(),
  subjectId: z.number().int().positive(),
  periodId: z.number().int().positive(),
  value: z.number().min(0),
  maxValue: z.number().positive(),
  coefficient: z.number().positive(),
  type: z.enum(['exam', 'quiz', 'homework', 'oral']),
  dateISO: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  comment: z.string().optional().nullable(),
});

type SingleGradeForm = z.infer<typeof singleGradeSchema>;

const bulkSchema = z.object({
  classId: z.number().int().positive(),
  subjectId: z.number().int().positive(),
  periodId: z.number().int().positive(),
  dateISO: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  maxValue: z.number().positive(),
  coefficient: z.number().positive(),
  type: z.enum(['exam', 'quiz', 'homework', 'oral']),
  comment: z.string().optional().nullable(),
  values: z.array(
    z.object({
      studentId: z.number().int().positive(),
      value: z.number().min(0).nullable(),
      label: z.string(),
    })
  ),
});

type BulkForm = z.infer<typeof bulkSchema>;

export default function GradesScreen() {
  const db = useSQLiteContext();

  const [classes, setClasses] = useState<GradeClassSelection[]>([]);
  const [classId, setClassId] = useState<number>(0);
  const [periods, setPeriods] = useState<GradePeriodSelection[]>([]);
  const [subjects, setSubjects] = useState<GradeSubjectSelection[]>([]);
  const [students, setStudents] = useState<GradeStudentSelection[]>([]);

  const [filterSubjectId, setFilterSubjectId] = useState<number>(0);
  const [filterStudentId, setFilterStudentId] = useState<number>(0);
  const [filterPeriodId, setFilterPeriodId] = useState<number>(0);

  const [grades, setGrades] = useState<GradeRow[]>([]);
  const [loading, setLoading] = useState(true);

  // Chargement initial des classes + defaults.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const c = await getGradeClasses(db);
        if (cancelled) return;
        setClasses(c);
        const first = c[0]?.classId ?? 0;
        setClassId(first);
      } catch (e) {
        if (!cancelled) Alert.alert('Erreur', e instanceof Error ? e.message : 'Impossible charger les classes.');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [db]);

  // Quand la classe change, charger périodes/matières/étudiants.
  useEffect(() => {
    if (!classId) return;
    let cancelled = false;
    (async () => {
      try {
        const [p, s, st] = await Promise.all([
          getGradePeriodsByClass(db, classId),
          getGradeSubjectsByClass(db, classId),
          getGradeStudentsByClass(db, classId),
        ]);
        if (cancelled) return;
        setPeriods(p);
        setSubjects(s);
        setStudents(st);

        setFilterPeriodId(p[0]?.periodId ?? 0);
        setFilterSubjectId(0);
        setFilterStudentId(0);
      } catch (e) {
        if (!cancelled) Alert.alert('Erreur', e instanceof Error ? e.message : 'Impossible charger les données.');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [db, classId]);

  const refreshList = async () => {
    try {
      setLoading(true);
      const rows = await listGrades(db, {
        classId: classId || undefined,
        periodId: filterPeriodId || undefined,
        subjectId: filterSubjectId || undefined,
        studentId: filterStudentId || undefined,
        limit: 120,
      });
      setGrades(rows);
    } catch (e) {
      Alert.alert('Erreur', e instanceof Error ? e.message : 'Impossible charger les notes.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!classId) return;
    void refreshList();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [classId, filterPeriodId, filterSubjectId, filterStudentId]);

  const className = useMemo(() => classes.find((c) => c.classId === classId)?.name ?? '—', [classes, classId]);

  const avg20 = useMemo(() => {
    if (grades.length === 0) return 0;
    return weightedAverage20(
      grades.map((g) => ({ value: g.value, maxValue: g.maxValue, coefficient: g.coefficient }))
    );
  }, [grades]);

  // Form: saisie simple
  const singleForm = useForm<SingleGradeForm>({
    resolver: zodResolver(singleGradeSchema),
    defaultValues: {
      studentId: 0,
      subjectId: 0,
      periodId: 0,
      value: 0,
      maxValue: 20,
      coefficient: 1,
      type: 'quiz',
      dateISO: toISODateLocal(new Date()),
      comment: '',
    },
  });

  // Keep defaults aligned with current class selections.
  useEffect(() => {
    if (students[0]) singleForm.setValue('studentId', students[0].studentId);
    if (subjects[0]) singleForm.setValue('subjectId', subjects[0].subjectId);
    if (periods[0]) singleForm.setValue('periodId', periods[0].periodId);
  }, [students, subjects, periods, singleForm]);

  const submitSingle = singleForm.handleSubmit(async (v) => {
    try {
      await createGrade({
        db,
        studentId: v.studentId,
        subjectId: v.subjectId,
        periodId: v.periodId,
        value: v.value,
        maxValue: v.maxValue,
        coefficient: v.coefficient,
        type: v.type,
        dateISO: v.dateISO,
        comment: v.comment ?? null,
      });
      await refreshList();
      Alert.alert('OK', 'Note ajoutée.');
    } catch (e) {
      Alert.alert('Erreur', e instanceof Error ? e.message : 'Impossible ajouter la note.');
    }
  });

  const editSchema = z.object({
    value: z.number().min(0),
    maxValue: z.number().positive(),
    coefficient: z.number().positive(),
    type: z.enum(['exam', 'quiz', 'homework', 'oral']),
    dateISO: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    comment: z.string().optional().nullable(),
  });

  type EditFormValues = z.infer<typeof editSchema>;

  const [editTarget, setEditTarget] = useState<GradeRow | null>(null);
  const editForm = useForm<EditFormValues>({
    resolver: zodResolver(editSchema),
    defaultValues: {
      value: 0,
      maxValue: 20,
      coefficient: 1,
      type: 'quiz',
      dateISO: toISODateLocal(new Date()),
      comment: '',
    },
  });

  useEffect(() => {
    if (!editTarget) return;
    editForm.setValue('value', editTarget.value);
    editForm.setValue('maxValue', editTarget.maxValue);
    editForm.setValue('coefficient', editTarget.coefficient);
    editForm.setValue('type', editTarget.type);
    editForm.setValue('dateISO', editTarget.date);
    editForm.setValue('comment', editTarget.comment ?? '');
  }, [editTarget, editForm]);

  // Form: saisie en lot
  const bulkForm = useForm<BulkForm>({
    resolver: zodResolver(bulkSchema),
    defaultValues: {
      classId: 0,
      subjectId: 0,
      periodId: 0,
      dateISO: toISODateLocal(new Date()),
      maxValue: 20,
      coefficient: 1,
      type: 'exam',
      comment: '',
      values: [],
    },
  });

  const bulkValues = useFieldArray({ control: bulkForm.control, name: 'values' });

  useEffect(() => {
    if (!classId) return;
    bulkForm.setValue('classId', classId);
    if (subjects[0]) bulkForm.setValue('subjectId', subjects[0].subjectId);
    if (periods[0]) bulkForm.setValue('periodId', periods[0].periodId);
    bulkValues.replace(
      students.map((s) => ({
        studentId: s.studentId,
        value: null,
        label: `${s.firstName} ${s.name}`,
      }))
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [classId, students, subjects, periods]);

  const submitBulk = bulkForm.handleSubmit(async (v) => {
    try {
      await bulkCreateGrades({
        db,
        periodId: v.periodId,
        subjectId: v.subjectId,
        dateISO: v.dateISO,
        maxValue: v.maxValue,
        coefficient: v.coefficient,
        type: v.type,
        comment: v.comment ?? null,
        valuesByStudentId: v.values.map((x) => ({ studentId: x.studentId, value: x.value })),
      });
      await refreshList();
      Alert.alert('OK', 'Notes ajoutées.');
      bulkValues.replace(
        v.values.map((x) => ({ ...x, value: null }))
      );
    } catch (e) {
      Alert.alert('Erreur', e instanceof Error ? e.message : 'Impossible ajouter les notes en lot.');
    }
  });

  const removeGrade = async (gradeId: number) => {
    try {
      await deleteGrade(db, gradeId);
      await refreshList();
    } catch (e) {
      Alert.alert('Erreur', e instanceof Error ? e.message : 'Impossible supprimer la note.');
    }
  };

  const confirmDelete = (gradeId: number) => {
    Alert.alert(
      'Supprimer la note ?',
      'Cette action est irréversible.',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Supprimer',
          style: 'destructive',
          onPress: () => void removeGrade(gradeId),
        },
      ]
    );
  };

  return (
    <ScrollView className="flex-1 bg-transparent">
      <View className="flex-1 px-5 py-4 gap-4">
        <View className="flex-row items-end justify-between">
          <View>
            <Text className="text-[20px] font-semibold text-[#111827] dark:text-white">Notes</Text>
            <Text className="mt-1 text-[13px] text-[#6B7280] dark:text-[#94A3B8]">
              {className} • {grades.length} notes
            </Text>
          </View>
          <View className="h-10 w-10 rounded-full items-center justify-center" style={{ backgroundColor: '#EEF2FF' }}>
            <Ionicons name="document-text-outline" size={18} color="#4F46E5" />
          </View>
        </View>

        <Card>
          <View className="flex-row items-center justify-between">
            <Text className="text-[16px] font-semibold text-[#111827] dark:text-white">Moyenne (filtre)</Text>
            <Text className="text-[16px] font-semibold" style={{ color: gradeColor20(avg20) }}>
              {avg20.toFixed(1)}/20
            </Text>
          </View>
          <View className="mt-2">
            <ProgressBar progress={avg20 / 20} barClassName="bg-[#4F46E5]" />
          </View>

          <View className="mt-4 gap-2">
            <Text className="text-[13px] font-semibold text-[#374151] dark:text-[#CBD5E1]">Classe</Text>
            <FlatList
              data={classes}
              horizontal
              showsHorizontalScrollIndicator={false}
              keyExtractor={(c) => String(c.classId)}
              contentContainerStyle={{ gap: 10 }}
              renderItem={({ item }) => (
                <Pressable
                  onPress={() => setClassId(item.classId)}
                  className={[
                    'px-4 py-2 rounded-full border',
                    item.classId === classId
                      ? 'border-[#4F46E5] bg-[#EEF2FF]'
                      : 'border-[#E5E7EB] dark:border-[#1F2937] bg-white dark:bg-[#111827]',
                  ].join(' ')}
                >
                  <Text className="text-[13px] font-semibold text-[#111827] dark:text-white">{item.name}</Text>
                </Pressable>
              )}
            />

            <Text className="text-[13px] font-semibold text-[#374151] dark:text-[#CBD5E1]">Période</Text>
            <FlatList
              data={[{ periodId: 0, name: 'Toutes', classId }, ...periods]}
              horizontal
              showsHorizontalScrollIndicator={false}
              keyExtractor={(p) => String(p.periodId)}
              contentContainerStyle={{ gap: 10 }}
              renderItem={({ item }) => (
                <Pressable
                  onPress={() => setFilterPeriodId(item.periodId)}
                  className={[
                    'px-4 py-2 rounded-full border',
                    item.periodId === filterPeriodId
                      ? 'border-[#4F46E5] bg-[#EEF2FF]'
                      : 'border-[#E5E7EB] dark:border-[#1F2937] bg-white dark:bg-[#111827]',
                  ].join(' ')}
                >
                  <Text className="text-[13px] font-semibold text-[#111827] dark:text-white">{item.name}</Text>
                </Pressable>
              )}
            />

            <Text className="text-[13px] font-semibold text-[#374151] dark:text-[#CBD5E1]">Matière</Text>
            <FlatList
              data={[{ subjectId: 0, name: 'Toutes', color: '#64748B', classId }, ...subjects]}
              horizontal
              showsHorizontalScrollIndicator={false}
              keyExtractor={(s) => String(s.subjectId)}
              contentContainerStyle={{ gap: 10 }}
              renderItem={({ item }) => (
                <Pressable
                  onPress={() => setFilterSubjectId(item.subjectId)}
                  className={[
                    'px-4 py-2 rounded-full border flex-row items-center gap-2',
                    item.subjectId === filterSubjectId
                      ? 'border-[#4F46E5] bg-[#EEF2FF]'
                      : 'border-[#E5E7EB] dark:border-[#1F2937] bg-white dark:bg-[#111827]',
                  ].join(' ')}
                >
                  <View className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: item.color }} />
                  <Text className="text-[13px] font-semibold text-[#111827] dark:text-white">{item.name}</Text>
                </Pressable>
              )}
            />

            <Text className="text-[13px] font-semibold text-[#374151] dark:text-[#CBD5E1]">Étudiant</Text>
            <FlatList
              data={[{ studentId: 0, name: 'Tous', firstName: '', studentNumber: '', classId }, ...students]}
              horizontal
              showsHorizontalScrollIndicator={false}
              keyExtractor={(s) => String(s.studentId)}
              contentContainerStyle={{ gap: 10 }}
              renderItem={({ item }) => (
                <Pressable
                  onPress={() => setFilterStudentId(item.studentId)}
                  className={[
                    'px-4 py-2 rounded-full border',
                    item.studentId === filterStudentId
                      ? 'border-[#4F46E5] bg-[#EEF2FF]'
                      : 'border-[#E5E7EB] dark:border-[#1F2937] bg-white dark:bg-[#111827]',
                  ].join(' ')}
                >
                  <Text className="text-[13px] font-semibold text-[#111827] dark:text-white">
                    {item.studentId === 0 ? 'Tous' : `${item.firstName} ${item.name}`}
                  </Text>
                </Pressable>
              )}
            />
          </View>
        </Card>

        <Card>
          <Text className="text-[16px] font-semibold text-[#111827] dark:text-white mb-3">Saisie simple</Text>

          <View className="gap-3">
            <Text className="text-[13px] font-semibold text-[#374151] dark:text-[#CBD5E1]">Étudiant</Text>
            <Controller
              control={singleForm.control}
              name="studentId"
              render={({ field }) => (
                <FlatList
                  data={students}
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  keyExtractor={(s) => String(s.studentId)}
                  contentContainerStyle={{ gap: 10 }}
                  renderItem={({ item }) => (
                    <Pressable
                      onPress={() => field.onChange(item.studentId)}
                      className={[
                        'px-4 py-2 rounded-full border',
                        item.studentId === field.value
                          ? 'border-[#4F46E5] bg-[#EEF2FF]'
                          : 'border-[#E5E7EB] dark:border-[#1F2937] bg-white dark:bg-[#111827]',
                      ].join(' ')}
                    >
                      <Text className="text-[13px] font-semibold text-[#111827] dark:text-white">
                        {item.firstName} {item.name}
                      </Text>
                    </Pressable>
                  )}
                />
              )}
            />

            <Text className="text-[13px] font-semibold text-[#374151] dark:text-[#CBD5E1]">Matière</Text>
            <Controller
              control={singleForm.control}
              name="subjectId"
              render={({ field }) => (
                <FlatList
                  data={subjects}
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  keyExtractor={(s) => String(s.subjectId)}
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

            <Text className="text-[13px] font-semibold text-[#374151] dark:text-[#CBD5E1]">Type</Text>
            <Controller
              control={singleForm.control}
              name="type"
              render={({ field }) => (
                <FlatList
                  data={gradeTypes}
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  keyExtractor={(t) => t.value}
                  contentContainerStyle={{ gap: 10 }}
                  renderItem={({ item }) => (
                    <Pressable
                      onPress={() => field.onChange(item.value)}
                      className={[
                        'px-4 py-2 rounded-full border',
                        item.value === field.value
                          ? 'border-[#4F46E5] bg-[#EEF2FF]'
                          : 'border-[#E5E7EB] dark:border-[#1F2937] bg-white dark:bg-[#111827]',
                      ].join(' ')}
                    >
                      <Text className="text-[13px] font-semibold text-[#111827] dark:text-white">{item.label}</Text>
                    </Pressable>
                  )}
                />
              )}
            />

            <View className="flex-row gap-2">
              <View style={{ flex: 1 }}>
                <Text className="text-[13px] font-semibold text-[#374151] dark:text-[#CBD5E1] mb-1">Valeur</Text>
                <Controller
                  control={singleForm.control}
                  name="value"
                  render={({ field }) => (
                    <TextInput
                      value={String(field.value)}
                      onChangeText={(t) => field.onChange(Number(t.replace(',', '.')) || 0)}
                      keyboardType="numeric"
                      className="rounded-[12px] border border-[#E5E7EB] dark:border-[#1F2937] bg-white dark:bg-[#111827] px-3 py-2 text-[14px] text-[#111827] dark:text-white"
                    />
                  )}
                />
              </View>
              <View style={{ width: 90 }}>
                <Text className="text-[13px] font-semibold text-[#374151] dark:text-[#CBD5E1] mb-1">Max</Text>
                <Controller
                  control={singleForm.control}
                  name="maxValue"
                  render={({ field }) => (
                    <TextInput
                      value={String(field.value)}
                      onChangeText={(t) => field.onChange(Number(t.replace(',', '.')) || 20)}
                      keyboardType="numeric"
                      className="rounded-[12px] border border-[#E5E7EB] dark:border-[#1F2937] bg-white dark:bg-[#111827] px-3 py-2 text-[14px] text-[#111827] dark:text-white"
                    />
                  )}
                />
              </View>
              <View style={{ width: 90 }}>
                <Text className="text-[13px] font-semibold text-[#374151] dark:text-[#CBD5E1] mb-1">Coeff</Text>
                <Controller
                  control={singleForm.control}
                  name="coefficient"
                  render={({ field }) => (
                    <TextInput
                      value={String(field.value)}
                      onChangeText={(t) => field.onChange(Number(t.replace(',', '.')) || 1)}
                      keyboardType="numeric"
                      className="rounded-[12px] border border-[#E5E7EB] dark:border-[#1F2937] bg-white dark:bg-[#111827] px-3 py-2 text-[14px] text-[#111827] dark:text-white"
                    />
                  )}
                />
              </View>
            </View>

            <Pressable onPress={() => void submitSingle()} className="mt-2 rounded-[14px] bg-[#4F46E5] py-3 items-center">
              <Text className="text-white font-semibold">Ajouter la note</Text>
            </Pressable>
          </View>
        </Card>

        <Card>
          <Text className="text-[16px] font-semibold text-[#111827] dark:text-white mb-3">Saisie en lot (classe)</Text>
          <Text className="text-[13px] text-[#6B7280] dark:text-[#94A3B8] mb-3">
            Laissez vide pour ignorer un étudiant.
          </Text>

          <View className="gap-3">
            <Text className="text-[13px] font-semibold text-[#374151] dark:text-[#CBD5E1]">Matière</Text>
            <Controller
              control={bulkForm.control}
              name="subjectId"
              render={({ field }) => (
                <FlatList
                  data={subjects}
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  keyExtractor={(s) => String(s.subjectId)}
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
                      <Text className="text-[13px] font-semibold text-[#111827] dark:text-white">{item.name}</Text>
                    </Pressable>
                  )}
                />
              )}
            />

            <Text className="text-[13px] font-semibold text-[#374151] dark:text-[#CBD5E1]">Type</Text>
            <Controller
              control={bulkForm.control}
              name="type"
              render={({ field }) => (
                <FlatList
                  data={gradeTypes}
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  keyExtractor={(t) => t.value}
                  contentContainerStyle={{ gap: 10 }}
                  renderItem={({ item }) => (
                    <Pressable
                      onPress={() => field.onChange(item.value)}
                      className={[
                        'px-4 py-2 rounded-full border',
                        item.value === field.value
                          ? 'border-[#4F46E5] bg-[#EEF2FF]'
                          : 'border-[#E5E7EB] dark:border-[#1F2937] bg-white dark:bg-[#111827]',
                      ].join(' ')}
                    >
                      <Text className="text-[13px] font-semibold text-[#111827] dark:text-white">{item.label}</Text>
                    </Pressable>
                  )}
                />
              )}
            />

            <View className="flex-row gap-2">
              <View style={{ width: 90 }}>
                <Text className="text-[13px] font-semibold text-[#374151] dark:text-[#CBD5E1] mb-1">Max</Text>
                <Controller
                  control={bulkForm.control}
                  name="maxValue"
                  render={({ field }) => (
                    <TextInput
                      value={String(field.value)}
                      onChangeText={(t) => field.onChange(Number(t.replace(',', '.')) || 20)}
                      keyboardType="numeric"
                      className="rounded-[12px] border border-[#E5E7EB] dark:border-[#1F2937] bg-white dark:bg-[#111827] px-3 py-2 text-[14px] text-[#111827] dark:text-white"
                    />
                  )}
                />
              </View>
              <View style={{ width: 90 }}>
                <Text className="text-[13px] font-semibold text-[#374151] dark:text-[#CBD5E1] mb-1">Coeff</Text>
                <Controller
                  control={bulkForm.control}
                  name="coefficient"
                  render={({ field }) => (
                    <TextInput
                      value={String(field.value)}
                      onChangeText={(t) => field.onChange(Number(t.replace(',', '.')) || 1)}
                      keyboardType="numeric"
                      className="rounded-[12px] border border-[#E5E7EB] dark:border-[#1F2937] bg-white dark:bg-[#111827] px-3 py-2 text-[14px] text-[#111827] dark:text-white"
                    />
                  )}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text className="text-[13px] font-semibold text-[#374151] dark:text-[#CBD5E1] mb-1">Date</Text>
                <Controller
                  control={bulkForm.control}
                  name="dateISO"
                  render={({ field }) => (
                    <TextInput
                      value={field.value}
                      onChangeText={(t) => field.onChange(t)}
                      className="rounded-[12px] border border-[#E5E7EB] dark:border-[#1F2937] bg-white dark:bg-[#111827] px-3 py-2 text-[14px] text-[#111827] dark:text-white"
                    />
                  )}
                />
              </View>
            </View>

            <View className="mt-2">
              {bulkValues.fields.map((f, idx) => (
                <View key={f.id} className="flex-row items-center justify-between gap-3 mb-2">
                  <Text className="text-[13px] font-semibold text-[#111827] dark:text-white" style={{ flex: 1 }}>
                    {f.label}
                  </Text>
                  <Controller
                    control={bulkForm.control}
                    name={`values.${idx}.value`}
                    render={({ field }) => (
                      <TextInput
                        value={field.value == null ? '' : String(field.value)}
                        onChangeText={(t) => {
                          const cleaned = t.trim();
                          if (!cleaned) field.onChange(null);
                          else field.onChange(Number(cleaned.replace(',', '.')) || 0);
                        }}
                        keyboardType="numeric"
                        placeholder="—"
                        placeholderTextColor="#9CA3AF"
                        className="w-[90px] rounded-[12px] border border-[#E5E7EB] dark:border-[#1F2937] bg-white dark:bg-[#111827] px-3 py-2 text-[14px] text-[#111827] dark:text-white text-right"
                      />
                    )}
                  />
                </View>
              ))}
            </View>

            <Pressable onPress={() => void submitBulk()} className="mt-2 rounded-[14px] bg-[#10B981] py-3 items-center">
              <Text className="text-white font-semibold">Enregistrer les notes (lot)</Text>
            </Pressable>
          </View>
        </Card>

        {editTarget ? (
          <Card>
            <Text className="text-[16px] font-semibold text-[#111827] dark:text-white mb-3">Édition de la note</Text>
            <Text className="text-[13px] text-[#6B7280] dark:text-[#94A3B8] mb-3">
              {editTarget.studentFirstName} {editTarget.studentName} • {editTarget.subjectName} • {editTarget.periodName}
            </Text>

            <View className="gap-3">
              <View className="flex-row gap-2">
                <View style={{ flex: 1 }}>
                  <Text className="text-[13px] font-semibold text-[#374151] dark:text-[#CBD5E1] mb-1">Valeur</Text>
                  <Controller
                    control={editForm.control}
                    name="value"
                    render={({ field }) => (
                      <TextInput
                        value={String(field.value)}
                        onChangeText={(t) => field.onChange(Number(t.replace(',', '.')) || 0)}
                        keyboardType="numeric"
                        className="rounded-[12px] border border-[#E5E7EB] dark:border-[#1F2937] bg-white dark:bg-[#111827] px-3 py-2 text-[14px] text-[#111827] dark:text-white"
                      />
                    )}
                  />
                </View>
                <View style={{ width: 90 }}>
                  <Text className="text-[13px] font-semibold text-[#374151] dark:text-[#CBD5E1] mb-1">Max</Text>
                  <Controller
                    control={editForm.control}
                    name="maxValue"
                    render={({ field }) => (
                      <TextInput
                        value={String(field.value)}
                        onChangeText={(t) => field.onChange(Number(t.replace(',', '.')) || 20)}
                        keyboardType="numeric"
                        className="rounded-[12px] border border-[#E5E7EB] dark:border-[#1F2937] bg-white dark:bg-[#111827] px-3 py-2 text-[14px] text-[#111827] dark:text-white"
                      />
                    )}
                  />
                </View>
              </View>

              <View className="flex-row gap-2">
                <View style={{ width: 90 }}>
                  <Text className="text-[13px] font-semibold text-[#374151] dark:text-[#CBD5E1] mb-1">Coeff</Text>
                  <Controller
                    control={editForm.control}
                    name="coefficient"
                    render={({ field }) => (
                      <TextInput
                        value={String(field.value)}
                        onChangeText={(t) => field.onChange(Number(t.replace(',', '.')) || 1)}
                        keyboardType="numeric"
                        className="rounded-[12px] border border-[#E5E7EB] dark:border-[#1F2937] bg-white dark:bg-[#111827] px-3 py-2 text-[14px] text-[#111827] dark:text-white"
                      />
                    )}
                  />
                </View>

                <View style={{ flex: 1 }}>
                  <Text className="text-[13px] font-semibold text-[#374151] dark:text-[#CBD5E1] mb-1">Date</Text>
                  <Controller
                    control={editForm.control}
                    name="dateISO"
                    render={({ field }) => (
                      <TextInput
                        value={field.value}
                        onChangeText={(t) => field.onChange(t)}
                        className="rounded-[12px] border border-[#E5E7EB] dark:border-[#1F2937] bg-white dark:bg-[#111827] px-3 py-2 text-[14px] text-[#111827] dark:text-white"
                      />
                    )}
                  />
                </View>
              </View>

              <Text className="text-[13px] font-semibold text-[#374151] dark:text-[#CBD5E1] mb-1">Type</Text>
              <Controller
                control={editForm.control}
                name="type"
                render={({ field }) => (
                  <FlatList
                    data={gradeTypes}
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    keyExtractor={(t) => t.value}
                    contentContainerStyle={{ gap: 10 }}
                    renderItem={({ item }) => (
                      <Pressable
                        onPress={() => field.onChange(item.value)}
                        className={[
                          'px-4 py-2 rounded-full border',
                          item.value === field.value
                            ? 'border-[#4F46E5] bg-[#EEF2FF]'
                            : 'border-[#E5E7EB] dark:border-[#1F2937] bg-white dark:bg-[#111827]',
                        ].join(' ')}
                      >
                        <Text className="text-[13px] font-semibold text-[#111827] dark:text-white">{item.label}</Text>
                      </Pressable>
                    )}
                  />
                )}
              />

              <Text className="text-[13px] font-semibold text-[#374151] dark:text-[#CBD5E1] mb-1">Commentaire</Text>
              <Controller
                control={editForm.control}
                name="comment"
                render={({ field }) => (
                  <TextInput
                    value={field.value == null ? '' : String(field.value)}
                    onChangeText={(t) => field.onChange(t)}
                    placeholder="optionnel"
                    placeholderTextColor="#9CA3AF"
                    className="rounded-[12px] border border-[#E5E7EB] dark:border-[#1F2937] bg-white dark:bg-[#111827] px-3 py-2 text-[14px] text-[#111827] dark:text-white"
                  />
                )}
              />

              <View className="flex-row gap-3 mt-2">
                <Pressable
                  onPress={() => {
                    setEditTarget(null);
                  }}
                  className="flex-1 rounded-[14px] border border-[#E5E7EB] dark:border-[#1F2937] bg-white dark:bg-[#111827] py-3 items-center"
                >
                  <Text className="text-[13px] font-semibold text-[#111827] dark:text-white">Annuler</Text>
                </Pressable>
                <Pressable
                  onPress={editForm.handleSubmit(async (v) => {
                    try {
                      if (!editTarget) return;
                      await updateGrade({
                        db,
                        gradeId: editTarget.gradeId,
                        value: v.value,
                        maxValue: v.maxValue,
                        coefficient: v.coefficient,
                        type: v.type,
                        dateISO: v.dateISO,
                        comment: v.comment ?? null,
                      });
                      setEditTarget(null);
                      await refreshList();
                      Alert.alert('OK', 'Note mise à jour.');
                    } catch (e) {
                      Alert.alert('Erreur', e instanceof Error ? e.message : 'Impossible mettre à jour la note.');
                    }
                  })}
                  className="flex-1 rounded-[14px] bg-[#4F46E5] py-3 items-center"
                >
                  <Text className="text-white text-[13px] font-semibold">Enregistrer</Text>
                </Pressable>
              </View>
            </View>
          </Card>
        ) : null}

        <Card>
          <View className="flex-row items-center justify-between mb-3">
            <Text className="text-[16px] font-semibold text-[#111827] dark:text-white">Toutes les notes</Text>
            <Pressable onPress={() => void refreshList()} className="px-3 py-2 rounded-full bg-[#EEF2FF]">
              <Text className="text-[12px] font-semibold text-[#4F46E5]">Rafraîchir</Text>
            </Pressable>
          </View>

          {grades.length === 0 && !loading ? (
            <EmptyState title="Aucune note" description="Ajoutez une note simple ou utilisez la saisie en lot." />
          ) : (
            <FlatList
              data={grades}
              scrollEnabled={false}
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
                          {item.studentFirstName} {item.studentName} • {item.subjectName}
                        </Text>
                        <Text className="mt-1 text-[12px] text-[#6B7280] dark:text-[#94A3B8]">
                          {item.className} • {item.periodName} • {item.date} • coeff {item.coefficient}
                        </Text>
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

                    <View className="mt-3 flex-row items-center justify-between">
                      <View className="flex-row items-center gap-2">
                        <View className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: item.subjectColor }} />
                        <Text className="text-[12px] font-semibold text-[#6B7280] dark:text-[#94A3B8]">
                          {item.type}
                        </Text>
                      </View>
                      <View className="flex-row gap-2 items-center">
                        <Pressable
                          onPress={() => setEditTarget(item)}
                          className="px-3 py-2 rounded-full bg-[#EEF2FF]"
                        >
                          <Text className="text-[12px] font-semibold text-[#4F46E5]">Éditer</Text>
                        </Pressable>
                        <Pressable
                          onPress={() => confirmDelete(item.gradeId)}
                          className="px-3 py-2 rounded-full bg-[#FEE2E2]"
                        >
                          <Text className="text-[12px] font-semibold text-[#B91C1C]">Supprimer</Text>
                        </Pressable>
                      </View>
                    </View>
                  </View>
                );
              }}
            />
          )}
        </Card>
      </View>
    </ScrollView>
  );
}

