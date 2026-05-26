import type { SQLiteDatabase } from 'expo-sqlite';
import type { GradeType } from '../schema';

export type GradeRow = {
  gradeId: number;
  studentId: number;
  studentName: string;
  studentFirstName: string;
  studentNumber: string;
  subjectId: number;
  subjectName: string;
  subjectColor: string;
  value: number;
  maxValue: number;
  coefficient: number;
  type: GradeType;
  date: string; // YYYY-MM-DD
  comment: string | null;
  periodId: number;
  periodName: string;
  classId: number;
  className: string;
};

export type GradePeriodSelection = {
  periodId: number;
  name: string;
  classId: number;
  startDate?: string;
  endDate?: string;
};

export type GradeClassSelection = {
  classId: number;
  name: string;
  level: string;
  year: number;
};

export type GradeSubjectSelection = {
  subjectId: number;
  name: string;
  color: string;
  classId: number;
};

export type GradeStudentSelection = {
  studentId: number;
  name: string;
  firstName: string;
  studentNumber: string;
  classId: number;
};

export async function getGradeClasses(db: SQLiteDatabase): Promise<GradeClassSelection[]> {
  return await db.getAllAsync<GradeClassSelection>(
    `
    SELECT id AS classId, name, level, year
    FROM classes
    ORDER BY year DESC, name ASC
    `
  );
}

export async function getGradePeriodsByClass(
  db: SQLiteDatabase,
  classId: number
): Promise<GradePeriodSelection[]> {
  return await db.getAllAsync<GradePeriodSelection>(
    `
    SELECT id AS periodId, name, class_id AS classId, start_date AS startDate, end_date AS endDate
    FROM grade_periods
    WHERE class_id = ?
    ORDER BY start_date DESC
    `,
    classId
  );
}

export async function getGradeSubjectsByClass(
  db: SQLiteDatabase,
  classId: number
): Promise<GradeSubjectSelection[]> {
  return await db.getAllAsync<GradeSubjectSelection>(
    `
    SELECT id AS subjectId, name, color, class_id AS classId
    FROM subjects
    WHERE class_id = ?
    ORDER BY name ASC
    `,
    classId
  );
}

export async function getGradeStudentsByClass(
  db: SQLiteDatabase,
  classId: number
): Promise<GradeStudentSelection[]> {
  return await db.getAllAsync<GradeStudentSelection>(
    `
    SELECT id AS studentId,
           name,
           first_name AS firstName,
           student_number AS studentNumber,
           class_id AS classId
    FROM students
    WHERE class_id = ?
    ORDER BY name ASC, first_name ASC
    `,
    classId
  );
}

export async function listGrades(db: SQLiteDatabase, filters?: {
  classId?: number;
  subjectId?: number;
  studentId?: number;
  periodId?: number;
  fromDateISO?: string;
  toDateISO?: string;
  limit?: number;
}): Promise<GradeRow[]> {
  const where: string[] = [];
  const params: Array<number | string> = [];
  if (filters?.classId) {
    where.push('c.id = ?');
    params.push(filters.classId);
  }
  if (filters?.subjectId) {
    where.push('subj.id = ?');
    params.push(filters.subjectId);
  }
  if (filters?.studentId) {
    where.push('st.id = ?');
    params.push(filters.studentId);
  }
  if (filters?.periodId) {
    where.push('gp.id = ?');
    params.push(filters.periodId);
  }
  if (filters?.fromDateISO) {
    where.push('g.date >= ?');
    params.push(filters.fromDateISO);
  }
  if (filters?.toDateISO) {
    where.push('g.date <= ?');
    params.push(filters.toDateISO);
  }
  const whereSQL = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const limit = Math.max(1, Math.min(filters?.limit ?? 80, 200));

  return await db.getAllAsync<GradeRow>(
    `
    SELECT
      g.id AS gradeId,
      st.id AS studentId,
      st.name AS studentName,
      st.first_name AS studentFirstName,
      st.student_number AS studentNumber,
      subj.id AS subjectId,
      subj.name AS subjectName,
      subj.color AS subjectColor,
      g.value AS value,
      g.max_value AS maxValue,
      g.coefficient AS coefficient,
      g.type AS type,
      g.date AS date,
      g.comment AS comment,
      gp.id AS periodId,
      gp.name AS periodName,
      c.id AS classId,
      c.name AS className
    FROM grades g
    JOIN students st ON st.id = g.student_id
    JOIN subjects subj ON subj.id = g.subject_id
    JOIN grade_periods gp ON gp.id = g.grade_period_id
    JOIN classes c ON c.id = st.class_id
    ${whereSQL}
    ORDER BY g.date DESC, g.id DESC
    LIMIT ${limit}
    `,
    ...params
  );
}

export async function createGrade(params: {
  db: SQLiteDatabase;
  studentId: number;
  subjectId: number;
  periodId: number;
  value: number;
  maxValue: number;
  coefficient: number;
  type: GradeType;
  dateISO: string;
  comment: string | null;
}): Promise<number> {
  const { db, studentId, subjectId, periodId, value, maxValue, coefficient, type, dateISO, comment } = params;
  const createdAt = new Date().toISOString();
  const result = await db.runAsync(
    `
    INSERT INTO grades (student_id, subject_id, value, max_value, coefficient, type, date, comment, grade_period_id, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `,
    studentId,
    subjectId,
    value,
    maxValue,
    coefficient,
    type,
    dateISO,
    comment,
    periodId,
    createdAt
  );
  return result.lastInsertRowId;
}

export async function updateGrade(params: {
  db: SQLiteDatabase;
  gradeId: number;
  value: number;
  maxValue: number;
  coefficient: number;
  type: GradeType;
  dateISO: string;
  comment: string | null;
}): Promise<void> {
  const { db, gradeId, value, maxValue, coefficient, type, dateISO, comment } = params;
  await db.runAsync(
    `
    UPDATE grades
    SET value = ?,
        max_value = ?,
        coefficient = ?,
        type = ?,
        date = ?,
        comment = ?
    WHERE id = ?
    `,
    value,
    maxValue,
    coefficient,
    type,
    dateISO,
    comment,
    gradeId
  );
}

export async function getGradeById(db: SQLiteDatabase, gradeId: number): Promise<GradeRow | null> {
  const row = await db.getFirstAsync<GradeRow>(
    `
    SELECT
      g.id AS gradeId,
      st.id AS studentId,
      st.name AS studentName,
      st.first_name AS studentFirstName,
      st.student_number AS studentNumber,
      subj.id AS subjectId,
      subj.name AS subjectName,
      subj.color AS subjectColor,
      g.value AS value,
      g.max_value AS maxValue,
      g.coefficient AS coefficient,
      g.type AS type,
      g.date AS date,
      g.comment AS comment,
      gp.id AS periodId,
      gp.name AS periodName,
      c.id AS classId,
      c.name AS className
    FROM grades g
    JOIN students st ON st.id = g.student_id
    JOIN subjects subj ON subj.id = g.subject_id
    JOIN grade_periods gp ON gp.id = g.grade_period_id
    JOIN classes c ON c.id = st.class_id
    WHERE g.id = ?
    `,
    gradeId
  );

  return row ?? null;
}

export async function deleteGrade(db: SQLiteDatabase, gradeId: number): Promise<void> {
  await db.runAsync('DELETE FROM grades WHERE id = ?', gradeId);
}

export async function bulkCreateGrades(params: {
  db: SQLiteDatabase;
  periodId: number;
  subjectId: number;
  dateISO: string;
  maxValue: number;
  coefficient: number;
  type: GradeType;
  comment: string | null;
  valuesByStudentId: Array<{ studentId: number; value: number | null }>;
}): Promise<void> {
  const { db, periodId, subjectId, dateISO, maxValue, coefficient, type, comment, valuesByStudentId } = params;
  const createdAt = new Date().toISOString();
  await db.execAsync('BEGIN TRANSACTION;');
  try {
    for (const v of valuesByStudentId) {
      if (v.value == null) continue;
      await db.runAsync(
        `
        INSERT INTO grades (student_id, subject_id, value, max_value, coefficient, type, date, comment, grade_period_id, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `,
        v.studentId,
        subjectId,
        v.value,
        maxValue,
        coefficient,
        type,
        dateISO,
        comment,
        periodId,
        createdAt
      );
    }
    await db.execAsync('COMMIT;');
  } catch (e) {
    await db.execAsync('ROLLBACK;');
    throw e;
  }
}

