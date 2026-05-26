import type { SQLiteDatabase } from 'expo-sqlite';
import type { AttendanceStatus } from '../schema';

export type AttendanceSessionOverview = {
  sessionId: number;
  date: string; // ISO YYYY-MM-DD
  startTime: string;
  endTime: string;
  className: string;
  subjectName: string;
  subjectColor: string;
};

export type AttendanceStudentRecord = {
  studentId: number;
  name: string;
  firstName: string;
  studentNumber: string;
  status: AttendanceStatus;
  note: string | null;
};

export type AttendanceSessionDetails = {
  sessionId: number;
  date: string;
  startTime: string;
  endTime: string;
  className: string;
  subjectName: string;
  subjectColor: string;
  records: AttendanceStudentRecord[];
  presentCount: number;
  totalCount: number;
};

export type ClassSelection = {
  classId: number;
  name: string;
  level: string;
  year: number;
};

export type SubjectSelection = {
  subjectId: number;
  name: string;
  code: string;
  color: string;
};

export async function getClassesForAttendanceSelection(
  db: SQLiteDatabase
): Promise<ClassSelection[]> {
  const rows = await db.getAllAsync<ClassSelection>(
    `
    SELECT id AS classId, name, level, year
    FROM classes
    ORDER BY year DESC, name ASC
    `
  );
  return rows;
}

export async function getSubjectsForClassSelection(
  db: SQLiteDatabase,
  classId: number
): Promise<SubjectSelection[]> {
  const rows = await db.getAllAsync<SubjectSelection>(
    `
    SELECT id AS subjectId, name, code, color
    FROM subjects
    WHERE class_id = ?
    ORDER BY name ASC
    `,
    classId
  );
  return rows;
}

export async function getAttendanceSessions(
  db: SQLiteDatabase,
  filters?: {
    fromDateISO?: string;
    toDateISO?: string;
    classId?: number;
    subjectId?: number;
  }
): Promise<AttendanceSessionOverview[]> {
  const where: string[] = [];
  const params: Array<string | number> = [];

  if (filters?.fromDateISO) {
    where.push('sess.date >= ?');
    params.push(filters.fromDateISO);
  }
  if (filters?.toDateISO) {
    where.push('sess.date <= ?');
    params.push(filters.toDateISO);
  }
  if (filters?.classId) {
    where.push('sess.class_id = ?');
    params.push(filters.classId);
  }
  if (filters?.subjectId) {
    where.push('sess.subject_id = ?');
    params.push(filters.subjectId);
  }

  const whereSQL = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';

  const rows = await db.getAllAsync<AttendanceSessionOverview>(
    `
    SELECT
      sess.id AS sessionId,
      sess.date AS date,
      sess.start_time AS startTime,
      sess.end_time AS endTime,
      c.name AS className,
      subj.name AS subjectName,
      subj.color AS subjectColor
    FROM attendance_sessions sess
    JOIN classes c ON c.id = sess.class_id
    JOIN subjects subj ON subj.id = sess.subject_id
    ${whereSQL}
    ORDER BY sess.date DESC, sess.id DESC
    LIMIT 20
    `,
    ...params
  );

  return rows;
}

export async function getAttendanceSessionDetails(
  db: SQLiteDatabase,
  sessionId: number
): Promise<AttendanceSessionDetails | null> {
  const header = await db.getFirstAsync<{
    sessionId: number;
    date: string;
    startTime: string;
    endTime: string;
    className: string;
    subjectName: string;
    subjectColor: string;
  }>(
    `
    SELECT
      sess.id AS sessionId,
      sess.date AS date,
      sess.start_time AS startTime,
      sess.end_time AS endTime,
      c.name AS className,
      subj.name AS subjectName,
      subj.color AS subjectColor
    FROM attendance_sessions sess
    JOIN classes c ON c.id = sess.class_id
    JOIN subjects subj ON subj.id = sess.subject_id
    WHERE sess.id = ?
    `,
    sessionId
  );

  if (!header) return null;

  const records = await db.getAllAsync<AttendanceStudentRecord>(
    `
    SELECT
      ar.student_id AS studentId,
      st.name AS name,
      st.first_name AS firstName,
      st.student_number AS studentNumber,
      ar.status AS status,
      ar.note AS note
    FROM attendance_records ar
    JOIN students st ON st.id = ar.student_id
    WHERE ar.session_id = ?
    ORDER BY st.name ASC, st.first_name ASC
    `,
    sessionId
  );

  const attendedStatuses: Array<AttendanceStatus> = ['present', 'late', 'excused'];
  let presentCount = 0;
  for (const r of records) {
    if (attendedStatuses.includes(r.status)) presentCount += 1;
  }

  return {
    sessionId: header.sessionId,
    date: header.date,
    startTime: header.startTime,
    endTime: header.endTime,
    className: header.className,
    subjectName: header.subjectName,
    subjectColor: header.subjectColor,
    records,
    presentCount,
    totalCount: records.length,
  };
}

export async function createAttendanceSession(params: {
  db: SQLiteDatabase;
  subjectId: number;
  classId: number;
  dateISO: string;
  startTime: string;
  endTime: string;
  notes: string | null;
}): Promise<number> {
  const { db, subjectId, classId, dateISO, startTime, endTime, notes } = params;
  const createdAt = new Date().toISOString();

  const result = await db.runAsync(
    `
    INSERT INTO attendance_sessions (subject_id, class_id, date, start_time, end_time, notes, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
    `,
    subjectId,
    classId,
    dateISO,
    startTime,
    endTime,
    notes,
    createdAt
  );

  const sessionId = result.lastInsertRowId;

  // Par défaut: tous présents (pour correspondre à l'action "Tous présents" côté UI).
  await db.runAsync(
    `
    INSERT INTO attendance_records (session_id, student_id, status, note, created_at)
    SELECT ?, st.id, 'present', NULL, ?
    FROM students st
    WHERE st.class_id = ?
    `,
    sessionId,
    createdAt,
    classId
  );

  return sessionId;
}

export async function setAttendanceStatus(params: {
  db: SQLiteDatabase;
  sessionId: number;
  studentId: number;
  status: AttendanceStatus;
  note: string | null;
}): Promise<void> {
  const { db, sessionId, studentId, status, note } = params;
  await db.runAsync(
    `
    UPDATE attendance_records
    SET status = ?, note = ?
    WHERE session_id = ? AND student_id = ?
    `,
    status,
    note,
    sessionId,
    studentId
  );
}

export async function bulkSetAttendanceStatus(params: {
  db: SQLiteDatabase;
  sessionId: number;
  status: AttendanceStatus;
}): Promise<void> {
  const { db, sessionId, status } = params;
  await db.runAsync(
    `
    UPDATE attendance_records
    SET status = ?, note = NULL
    WHERE session_id = ?
    `,
    status,
    sessionId
  );
}

