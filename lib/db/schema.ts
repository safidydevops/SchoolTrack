export type UserRole = 'professor' | 'admin';

export type AttendanceStatus = 'present' | 'absent' | 'late' | 'excused';

export type GradeType = 'exam' | 'quiz' | 'homework' | 'oral';

export const DB = {
  name: 'schooltrack.db',
} as const;

export const AttendanceStatusSet: ReadonlyArray<AttendanceStatus> = [
  'present',
  'absent',
  'late',
  'excused',
] as const;

export const GradeTypeSet: ReadonlyArray<GradeType> = [
  'exam',
  'quiz',
  'homework',
  'oral',
] as const;

export const migrationsSQL: ReadonlyArray<string> = [
  // Contrainte d'intégrité référentielle (activée par PRAGMA).
  'PRAGMA foreign_keys = ON;',

  // Migrations.
  `CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('professor','admin')),
    avatar_color TEXT NOT NULL,
    created_at TEXT NOT NULL
  );`,

  `CREATE TABLE IF NOT EXISTS classes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    level TEXT NOT NULL,
    year INTEGER NOT NULL,
    teacher_id INTEGER NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (teacher_id) REFERENCES users(id)
  );`,

  `CREATE TABLE IF NOT EXISTS subjects (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    code TEXT NOT NULL,
    color TEXT NOT NULL,
    class_id INTEGER NOT NULL,
    teacher_id INTEGER NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (class_id) REFERENCES classes(id),
    FOREIGN KEY (teacher_id) REFERENCES users(id)
  );`,

  `CREATE TABLE IF NOT EXISTS students (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    first_name TEXT NOT NULL,
    student_number TEXT NOT NULL,
    class_id INTEGER NOT NULL,
    email TEXT,
    created_at TEXT NOT NULL,
    FOREIGN KEY (class_id) REFERENCES classes(id)
  );`,

  `CREATE TABLE IF NOT EXISTS attendance_sessions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    subject_id INTEGER NOT NULL,
    class_id INTEGER NOT NULL,
    date TEXT NOT NULL, -- ISO 8601: YYYY-MM-DD
    start_time TEXT NOT NULL, -- HH:MM
    end_time TEXT NOT NULL, -- HH:MM
    notes TEXT,
    created_at TEXT NOT NULL,
    FOREIGN KEY (subject_id) REFERENCES subjects(id),
    FOREIGN KEY (class_id) REFERENCES classes(id)
  );`,

  `CREATE TABLE IF NOT EXISTS attendance_records (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id INTEGER NOT NULL,
    student_id INTEGER NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('present','absent','late','excused')),
    note TEXT,
    created_at TEXT NOT NULL,
    FOREIGN KEY (session_id) REFERENCES attendance_sessions(id),
    FOREIGN KEY (student_id) REFERENCES students(id)
  );`,

  `CREATE TABLE IF NOT EXISTS grade_periods (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    start_date TEXT NOT NULL,
    end_date TEXT NOT NULL,
    class_id INTEGER NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (class_id) REFERENCES classes(id)
  );`,

  `CREATE TABLE IF NOT EXISTS grades (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    student_id INTEGER NOT NULL,
    subject_id INTEGER NOT NULL,
    value REAL NOT NULL,
    max_value REAL NOT NULL,
    coefficient REAL NOT NULL,
    type TEXT NOT NULL CHECK (type IN ('exam','quiz','homework','oral')),
    date TEXT NOT NULL, -- ISO 8601: YYYY-MM-DD
    comment TEXT,
    grade_period_id INTEGER NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (student_id) REFERENCES students(id),
    FOREIGN KEY (subject_id) REFERENCES subjects(id),
    FOREIGN KEY (grade_period_id) REFERENCES grade_periods(id)
  );`,
];

