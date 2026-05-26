import type { SQLiteDatabase } from 'expo-sqlite';

export type ClassOverview = {
  classId: number;
  name: string;
  level: string;
  year: number;
  teacherName: string;
  studentsCount: number;
  subjectsCount: number;
};

export type SubjectOverview = {
  subjectId: number;
  name: string;
  code: string;
  color: string;
};

export type StudentOverview = {
  studentId: number;
  name: string; // nom
  firstName: string; // prénom
  studentNumber: string;
  email: string | null;
};

export type ClassDetail = {
  classId: number;
  name: string;
  level: string;
  year: number;
  teacherName: string;
  subjects: SubjectOverview[];
  students: StudentOverview[];
};

export async function getClassesOverview(db: SQLiteDatabase): Promise<ClassOverview[]> {
  const rows = await db.getAllAsync<{
    classId: number;
    name: string;
    level: string;
    year: number;
    teacherName: string;
    studentsCount: number;
    subjectsCount: number;
  }>(
    `
    SELECT
      c.id AS classId,
      c.name,
      c.level,
      c.year,
      u.name AS teacherName,
      (SELECT COUNT(*) FROM students s WHERE s.class_id = c.id) AS studentsCount,
      (SELECT COUNT(*) FROM subjects subj WHERE subj.class_id = c.id) AS subjectsCount
    FROM classes c
    JOIN users u ON u.id = c.teacher_id
    ORDER BY c.year DESC, c.name ASC
    `
  );

  return rows.map((r) => ({
    classId: r.classId,
    name: r.name,
    level: r.level,
    year: r.year,
    teacherName: r.teacherName,
    studentsCount: r.studentsCount ?? 0,
    subjectsCount: r.subjectsCount ?? 0,
  }));
}

export async function getClassDetail(db: SQLiteDatabase, classId: number): Promise<ClassDetail | null> {
  const classRow = await db.getFirstAsync<{
    classId: number;
    name: string;
    level: string;
    year: number;
    teacherName: string;
  }>(
    `
    SELECT
      c.id AS classId,
      c.name,
      c.level,
      c.year,
      u.name AS teacherName
    FROM classes c
    JOIN users u ON u.id = c.teacher_id
    WHERE c.id = ?
    `,
    classId
  );

  if (!classRow) return null;

  const subjectsRows = await db.getAllAsync<SubjectOverview>(
    `
    SELECT
      id AS subjectId,
      name,
      code,
      color
    FROM subjects
    WHERE class_id = ?
    ORDER BY name ASC
    `,
    classId
  );

  const studentsRows = await db.getAllAsync<{
    studentId: number;
    name: string;
    firstName: string;
    studentNumber: string;
    email: string | null;
  }>(
    `
    SELECT
      id AS studentId,
      name,
      first_name AS firstName,
      student_number AS studentNumber,
      email
    FROM students
    WHERE class_id = ?
    ORDER BY name ASC
    `,
    classId
  );

  return {
    classId: classRow.classId,
    name: classRow.name,
    level: classRow.level,
    year: classRow.year,
    teacherName: classRow.teacherName,
    subjects: subjectsRows,
    students: studentsRows.map((s) => ({
      studentId: s.studentId,
      name: s.name,
      firstName: s.firstName,
      studentNumber: s.studentNumber,
      email: s.email,
    })),
  };
}

