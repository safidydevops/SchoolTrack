import type { SQLiteDatabase } from 'expo-sqlite';
import { toISODateLocal, addDays } from '../../utils/dates';

export type AttendanceDayAggregate = {
  date: string; // YYYY-MM-DD
  attended: number;
  total: number;
  rate: number; // 0..100
};

export type RecentSession = {
  sessionId: number;
  date: string;
  startTime: string;
  endTime: string;
  className: string;
  subjectName: string;
  subjectColor: string;
};

export type DashboardStats = {
  studentsCount: number;
  averageAttendanceRate: number; // 0..100
  averageGeneralGrade: number; // 0..20
  attendanceLast7Days: AttendanceDayAggregate[];
  recentSessions: RecentSession[];
};

function safeDiv(n: number, d: number): number {
  return d === 0 ? 0 : n / d;
}

export async function getDashboardStats(db: SQLiteDatabase): Promise<DashboardStats> {
  const today = new Date();
  const todayISO = toISODateLocal(today);
  const from7 = toISODateLocal(addDays(today, -6));

  const studentsRow = await db.getFirstAsync<{ count: number }>(
    'SELECT COUNT(*) as count FROM students'
  );
  const studentsCount = studentsRow?.count ?? 0;

  const attendanceRows = await db.getAllAsync<{
    date: string;
    attended: number;
    total: number;
  }>(
    `
    SELECT s.date as date,
           SUM(CASE WHEN r.status IN ('present','late','excused') THEN 1 ELSE 0 END) as attended,
           COUNT(*) as total
    FROM attendance_sessions s
    JOIN attendance_records r ON r.session_id = s.id
    WHERE s.date BETWEEN ? AND ?
    GROUP BY s.date
    ORDER BY s.date
    `,
    [from7, todayISO]
  );

  const byDate = new Map<string, { attended: number; total: number }>();
  for (const r of attendanceRows) {
    byDate.set(r.date, { attended: r.attended ?? 0, total: r.total ?? 0 });
  }

  const attendanceLast7Days = [];
  let sumAttended = 0;
  let sumTotal = 0;

  for (let i = 0; i < 7; i += 1) {
    const d = toISODateLocal(addDays(today, i - 6));
    const agg = byDate.get(d);
    const attended = agg?.attended ?? 0;
    const total = agg?.total ?? 0;
    sumAttended += attended;
    sumTotal += total;
    attendanceLast7Days.push({
      date: d,
      attended,
      total,
      rate: total === 0 ? 0 : (attended / total) * 100,
    });
  }

  const averageAttendanceRate = safeDiv(sumAttended, sumTotal) * 100;

  // Moyenne générale pondérée sur la période en cours (toutes classes confondues).
  const gradeRow = await db.getFirstAsync<{
    numerator: number;
    denom: number;
  }>(
    `
    SELECT
      SUM((g.value / g.max_value) * g.coefficient) as numerator,
      SUM(g.coefficient) as denom
    FROM grades g
    JOIN grade_periods gp ON gp.id = g.grade_period_id
    WHERE gp.start_date <= ? AND gp.end_date >= ?
    `,
    [todayISO, todayISO]
  );

  const numerator = gradeRow?.numerator ?? 0;
  const denom = gradeRow?.denom ?? 0;
  const averageGeneralGrade = safeDiv(numerator, denom) * 20;

  const recentSessionsRows = await db.getAllAsync<{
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
      s.id as sessionId,
      s.date as date,
      s.start_time as startTime,
      s.end_time as endTime,
      c.name as className,
      subj.name as subjectName,
      subj.color as subjectColor
    FROM attendance_sessions s
    JOIN classes c ON c.id = s.class_id
    JOIN subjects subj ON subj.id = s.subject_id
    ORDER BY s.date DESC, s.id DESC
    LIMIT 10
    `
  );

  const recentSessions: RecentSession[] = recentSessionsRows.map((r) => ({
    sessionId: r.sessionId,
    date: r.date,
    startTime: r.startTime,
    endTime: r.endTime,
    className: r.className,
    subjectName: r.subjectName,
    subjectColor: r.subjectColor,
  }));

  return {
    studentsCount,
    averageAttendanceRate,
    averageGeneralGrade,
    attendanceLast7Days,
    recentSessions,
  };
}

