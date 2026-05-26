import type { SQLiteDatabase } from 'expo-sqlite';
import { migrationsSQL, type GradeType, type AttendanceStatus } from './schema';

function toISODateLocal(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function addDays(d: Date, days: number): Date {
  const copy = new Date(d.getTime());
  copy.setDate(copy.getDate() + days);
  return copy;
}

function fnv1a32(input: string): number {
  // FNV-1a 32-bit. Stable across devices.
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = (hash * 0x01000193) >>> 0;
  }
  return hash >>> 0;
}

function pickAttendanceStatus(seed: string): AttendanceStatus {
  const r = fnv1a32(seed) % 100;
  if (r < 70) return 'present';
  if (r < 85) return 'absent';
  if (r < 95) return 'late';
  return 'excused';
}

function pickGradeType(seed: string): GradeType {
  const r = fnv1a32(seed) % 100;
  if (r < 35) return 'exam';
  if (r < 55) return 'quiz';
  if (r < 80) return 'homework';
  return 'oral';
}

function pickAvatarColor(seed: string): string {
  // Palette simple (stable).
  const colors = ['#4F46E5', '#10B981', '#EF4444', '#F59E0B', '#06B6D4', '#8B5CF6'];
  return colors[fnv1a32(seed) % colors.length] ?? '#4F46E5';
}

async function runInsert(
  db: SQLiteDatabase,
  sql: string,
  params: Array<string | number | null>
): Promise<number> {
  const result = await db.runAsync(sql, ...params);
  return result.lastInsertRowId;
}

async function getCount(db: SQLiteDatabase, table: string): Promise<number> {
  const row = await db.getFirstAsync<{ count: number }>(`SELECT COUNT(*) as count FROM ${table}`);
  return row?.count ?? 0;
}

function statusNote(status: AttendanceStatus, seed: string): string | null {
  const r = fnv1a32(seed) % 100;
  if (status === 'present') return null;
  if (status === 'late') return r < 50 ? 'Arrivé en retard' : 'Retard (transport)';
  if (status === 'absent') return r < 50 ? 'Non excusé' : 'Raison familiale';
  if (status === 'excused') return r < 50 ? 'Excusé (justificatif)' : 'Excusé';
  return null;
}

async function seedDemoIfEmpty(db: SQLiteDatabase): Promise<void> {
  const usersCount = await getCount(db, 'users');
  if (usersCount > 0) return;

  const now = new Date();
  const createdAt = now.toISOString();

  // NOTE: pour rester déterministe et éviter d'avoir des "différences" à chaque lancement,
  // on génère des statuts/notes à partir de seeds basés sur les IDs + date.
  await db.execAsync('BEGIN TRANSACTION;');

  try {
    const professorName = 'Prof. Dupont';
    const adminName = 'Admin';

    const teacherId = await runInsert(
      db,
      `INSERT INTO users (name, role, avatar_color, created_at) VALUES (?, ?, ?, ?)`,
      [professorName, 'professor', pickAvatarColor('teacher'), createdAt]
    );

    const adminId = await runInsert(
      db,
      `INSERT INTO users (name, role, avatar_color, created_at) VALUES (?, ?, ?, ?)`,
      [adminName, 'admin', pickAvatarColor('admin'), createdAt]
    );

    const classes = [
      { name: 'Terminale A', level: 'Terminale', year: now.getFullYear(), seed: 'TA' },
      { name: 'Première B', level: 'Première', year: now.getFullYear() - 1, seed: 'PB' },
    ];

    const classIds: number[] = [];
    for (const c of classes) {
      const classId = await runInsert(
        db,
        `INSERT INTO classes (name, level, year, teacher_id, created_at) VALUES (?, ?, ?, ?, ?)`,
        [c.name, c.level, c.year, teacherId, createdAt]
      );
      classIds.push(classId);
    }

    // Matières: 4 par classe.
    const subjectTemplates = [
      { name: 'Mathématiques', code: 'MATH', color: '#4F46E5', seed: 'math' },
      { name: 'Français', code: 'FR', color: '#10B981', seed: 'fr' },
      { name: 'Physique', code: 'PHY', color: '#EF4444', seed: 'phy' },
      { name: 'Histoire-Géo', code: 'HG', color: '#F59E0B', seed: 'hg' },
    ];

    const subjects: Array<{ classId: number; subjectId: number; code: string; color: string }> = [];
    for (const classId of classIds) {
      for (const t of subjectTemplates) {
        const subjectId = await runInsert(
          db,
          `INSERT INTO subjects (name, code, color, class_id, teacher_id, created_at) VALUES (?, ?, ?, ?, ?, ?)`,
          [t.name, t.code + '-' + String(classId), t.color, classId, teacherId, createdAt]
        );
        subjects.push({ classId, subjectId, code: t.code, color: t.color });
      }
    }

    // Étudiants: 8 par classe.
    const firstNames = ['Amina', 'Bilal', 'Chloé', 'Diego', 'Emma', 'Faty', 'Grace', 'Hugo'];
    const lastNames = ['Ndiaye', 'Konaté', 'Martin', 'Rakoto', 'Camara', 'Rami', 'Jean', 'Sow'];

    const students: Array<{ classId: number; studentId: number; fullName: string }> = [];
    for (let ci = 0; ci < classIds.length; ci += 1) {
      const classId = classIds[ci];
      for (let i = 0; i < 8; i += 1) {
        const last = lastNames[(ci * 3 + i) % lastNames.length] ?? 'Student';
        const first = firstNames[(ci * 5 + i) % firstNames.length] ?? 'First';
        const studentNumber = `${String(ci + 1)}${String(i + 1).padStart(2, '0')}${String(now.getFullYear()).slice(-2)}`;
        const email = `student.${studentNumber.toLowerCase()}@schooltrack.local`;
        const fullName = `${last} ${first}`;

        const studentId = await runInsert(
          db,
          `INSERT INTO students (name, first_name, student_number, class_id, email, created_at) VALUES (?, ?, ?, ?, ?, ?)`,
          [last, first, studentNumber, classId, email, createdAt]
        );
        students.push({ classId, studentId, fullName });
      }
    }

    // Période: une seule période en cours par classe.
    const gradePeriodIdsByClass = new Map<number, number>();
    for (const classId of classIds) {
      const startDate = toISODateLocal(addDays(now, -60));
      const endDate = toISODateLocal(addDays(now, 30));
      const periodId = await runInsert(
        db,
        `INSERT INTO grade_periods (name, start_date, end_date, class_id, created_at) VALUES (?, ?, ?, ?, ?)`,
        [`Période en cours (${now.getFullYear()})`, startDate, endDate, classId, createdAt]
      );
      gradePeriodIdsByClass.set(classId, periodId);
    }

    const startAttendanceDate = toISODateLocal(addDays(now, -29));
    const endAttendanceDate = toISODateLocal(now);

    // Sessions de présence: 1 session par jour et par matière et par classe.
    // (Démo: assez dense pour remplir les graphiques.)
    const isoToDate = (iso: string): Date => {
      const [y, m, d] = iso.split('-').map((x) => Number(x));
      return new Date(y, m - 1, d);
    };
    const startD = isoToDate(startAttendanceDate);
    const endD = isoToDate(endAttendanceDate);
    const daysCount = Math.round((endD.getTime() - startD.getTime()) / (24 * 60 * 60 * 1000));

    for (let dayIndex = 0; dayIndex <= daysCount; dayIndex += 1) {
      const day = toISODateLocal(addDays(startD, dayIndex));
      for (const subject of subjects) {
        const startTime = '08:00';
        const endTime = '09:00';

        const sessionId = await runInsert(
          db,
          `INSERT INTO attendance_sessions (subject_id, class_id, date, start_time, end_time, notes, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [
            subject.subjectId,
            subject.classId,
            day,
            startTime,
            endTime,
            null,
            createdAt,
          ]
        );

        // Records: un statut par étudiant de la classe
        for (const s of students) {
          if (s.classId !== subject.classId) continue;
          const seed = `${day}-${subject.subjectId}-${s.studentId}`;
          const status = pickAttendanceStatus(seed);
          const note = statusNote(status, seed);
          await runInsert(
            db,
            `INSERT INTO attendance_records (session_id, student_id, status, note, created_at)
             VALUES (?, ?, ?, ?, ?)`,
            [sessionId, s.studentId, status, note, createdAt]
          );
        }
      }
    }

    // Notes: 3 notes par matière et par étudiant (sur la période de la classe).
    for (const student of students) {
      const classId = student.classId;
      const gradePeriodId = gradePeriodIdsByClass.get(classId);
      if (!gradePeriodId) continue;

      for (const subject of subjects) {
        if (subject.classId !== classId) continue;

        for (let gi = 0; gi < 3; gi += 1) {
          const seed = `${student.studentId}-${subject.subjectId}-${gi}`;
          const type = pickGradeType(seed);

          const coefficient = (fnv1a32(seed + '-coef') % 3) + 1; // 1..3
          const base = 6 + (fnv1a32(seed + '-base') % 13); // 6..18
          // Variance selon type.
          const typeOffset = type === 'exam' ? 0 : type === 'quiz' ? -1 : type === 'homework' ? -2 : -3;
          const rawValue = base + typeOffset + (fnv1a32(seed + '-var') % 5) - 2;
          const value = Math.max(0, Math.min(20, rawValue));

          // On force la date de note dans la période (-60 .. +30) pour que les rapports "période actuelle"
          // aient toujours des données cohérentes.
          const dayOffset = (fnv1a32(seed + '-date') % 91) - 60; // entre -60 et +30
          const date = toISODateLocal(addDays(now, dayOffset));

          const comment = value >= 12 ? 'Bon travail.' : value >= 10 ? 'À consolider.' : 'Nécessite un effort.';

          await runInsert(
            db,
            `INSERT INTO grades (
              student_id, subject_id, value, max_value, coefficient, type, date, comment, grade_period_id, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              student.studentId,
              subject.subjectId,
              value,
              20,
              coefficient,
              type,
              date,
              comment,
              gradePeriodId,
              createdAt,
            ]
          );
        }
      }
    }

    // Petit "vrai" usage de admin/user pour éviter warnings eslint sur variables non utilisées.
    void adminId;

    await db.execAsync('COMMIT;');
  } catch (e) {
    await db.execAsync('ROLLBACK;');
    throw e;
  }
}

export async function migrateAndSeed(db: SQLiteDatabase): Promise<void> {
  // WAL améliore la perf en lecture.
  await db.execAsync(`
    PRAGMA journal_mode = WAL;
  `);

  for (const sql of migrationsSQL) {
    await db.execAsync(sql);
  }

  await seedDemoIfEmpty(db);
}

