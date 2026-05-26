import type { SQLiteDatabase } from 'expo-sqlite';
import type { GradeType } from '../schema';

export type StudentBasic = {
  studentId: number;
  name: string;
  firstName: string;
  studentNumber: string;
  email: string | null;
  classId: number;
  className: string;
  classLevel: string;
  classYear: number;
};

export async function getStudentBasic(db: SQLiteDatabase, studentId: number): Promise<StudentBasic | null> {
  const row = await db.getFirstAsync<StudentBasic>(
    `
    SELECT
      st.id AS studentId,
      st.name,
      st.first_name AS firstName,
      st.student_number AS studentNumber,
      st.email AS email,
      c.id AS classId,
      c.name AS className,
      c.level AS classLevel,
      c.year AS classYear
    FROM students st
    JOIN classes c ON c.id = st.class_id
    WHERE st.id = ?
    `,
    studentId
  );

  return row ?? null;
}

export type StudentGradePoint = {
  date: string; // YYYY-MM-DD
  valueOn20: number; // 0..20 normalized
  coefficient: number;
  type: GradeType;
};

export async function getStudentGradeEvolution(params: {
  db: SQLiteDatabase;
  studentId: number;
  periodId: number;
  subjectId: number;
}): Promise<StudentGradePoint[]> {
  const { db, studentId, periodId, subjectId } = params;

  const rows = await db.getAllAsync<{
    date: string;
    value: number;
    maxValue: number;
    coefficient: number;
    type: GradeType;
  }>(
    `
    SELECT
      g.date AS date,
      g.value AS value,
      g.max_value AS maxValue,
      g.coefficient AS coefficient,
      g.type AS type
    FROM grades g
    WHERE g.student_id = ?
      AND g.grade_period_id = ?
      AND g.subject_id = ?
    ORDER BY g.date ASC, g.id ASC
    `,
    studentId,
    periodId,
    subjectId
  );

  return rows.map((r) => ({
    date: r.date,
    valueOn20: r.maxValue > 0 ? (r.value / r.maxValue) * 20 : 0,
    coefficient: r.coefficient,
    type: r.type,
  }));
}

