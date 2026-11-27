import { eq } from "drizzle-orm";
import {
  db,
  pool,
  coursesTable,
  assignmentsTable,
  classAveragesTable,
  gradesTable,
  submissionsTable,
} from "@workspace/db";
import { seedSampleAcademicData } from "../routes/auth";
import { logger } from "./logger";

/**
 * Bootstrap for a fresh database (used by the Vercel deployment).
 * On Replit the catalog (courses, assignments, class averages) lived only in
 * the hosted database; this recreates equivalent demo data so a brand-new
 * Neon database works out of the box. Every step is idempotent.
 */

const SESSION_DDL = `
CREATE TABLE IF NOT EXISTS "session" (
  "sid" varchar NOT NULL COLLATE "default",
  "sess" json NOT NULL,
  "expire" timestamp(6) NOT NULL,
  CONSTRAINT "session_pkey" PRIMARY KEY ("sid")
);
CREATE INDEX IF NOT EXISTS "IDX_session_expire" ON "session" ("expire");
`;

const COURSES: Array<{ courseName: string; courseCode: string; semester: string; classAvg: number; classSubmission: number }> = [
  // current term
  { courseName: "Calculus II", courseCode: "MATH-201", semester: "Winter Semester 2026", classAvg: 79, classSubmission: 86 },
  { courseName: "Software Engineering", courseCode: "SE-301", semester: "Winter Semester 2026", classAvg: 84, classSubmission: 91 },
  { courseName: "Physics", courseCode: "PHYS-110", semester: "Winter Semester 2026", classAvg: 76, classSubmission: 83 },
  { courseName: "English", courseCode: "ENG-102", semester: "Winter Semester 2026", classAvg: 87, classSubmission: 93 },
  { courseName: "Data Structures", courseCode: "CS-220", semester: "Winter Semester 2026", classAvg: 81, classSubmission: 88 },
  // past terms
  { courseName: "Calculus I", courseCode: "MATH-101", semester: "Winter Semester 2024", classAvg: 78, classSubmission: 85 },
  { courseName: "Intro to Computer Science", courseCode: "CS-101", semester: "Winter Semester 2024", classAvg: 83, classSubmission: 90 },
  { courseName: "Linear Algebra", courseCode: "MATH-120", semester: "Summer Semester 2024", classAvg: 77, classSubmission: 84 },
  { courseName: "Object-Oriented Programming", courseCode: "CS-150", semester: "Winter Semester 2025", classAvg: 82, classSubmission: 89 },
  { courseName: "Databases", courseCode: "CS-240", semester: "Summer Semester 2025", classAvg: 80, classSubmission: 87 },
];

export async function ensureSessionTable(): Promise<void> {
  await pool.query(SESSION_DDL);
}

export async function ensureCatalog(): Promise<void> {
  const existing = await db.select().from(coursesTable);
  if (existing.length > 0) return;

  const inserted = await db
    .insert(coursesTable)
    .values(COURSES.map(({ courseName, courseCode, semester }) => ({ courseName, courseCode, semester })))
    .returning();

  const today = new Date().toISOString().slice(0, 10);
  await db.insert(classAveragesTable).values(
    inserted.map((c) => {
      const src = COURSES.find((x) => x.courseCode === c.courseCode)!;
      return {
        courseId: c.id,
        averageGrade: src.classAvg,
        averageSubmissionRate: src.classSubmission,
        calculationDate: today,
      };
    }),
  );

  // Assignments for current-term courses: overdue, due today, due this week, later.
  const now = Date.now();
  const day = 24 * 60 * 60 * 1000;
  const offsets: Array<[number, string]> = [
    [-21, "Problem Set 1"],
    [-10, "Lab Report"],
    [-3, "Problem Set 2"],
    [0, "Quiz Prep Worksheet"],
    [3, "Mid-term Project Milestone"],
    [6, "Reading Summary"],
    [14, "Final Project Proposal"],
  ];
  const current = inserted.filter((c) => c.semester === "Winter Semester 2026");
  const rows = current.flatMap((c, ci) =>
    offsets
      .filter((_, i) => (i + ci) % 2 === 0 || i < 2)
      .map(([d, title]) => {
        const due = new Date(now + d * day);
        due.setHours(23, 59, 0, 0);
        return {
          courseId: c.id,
          title: `${c.courseName} – ${title}`,
          description: `${title} for ${c.courseName} (${c.courseCode}).`,
          dueDate: due,
          status: "pending",
        };
      }),
  );
  if (rows.length) await db.insert(assignmentsTable).values(rows);
  logger.info({ courses: inserted.length, assignments: rows.length }, "Seeded course catalog");
}

/**
 * Give the demo student academic data (same generator new sign-ups use),
 * then add a couple of realistic weak spots so the Risk Alerts engine has
 * something to show: one low Physics grade and one missing submission.
 */
export async function ensureDemoAcademicData(studentId: number): Promise<void> {
  const grades = await db.select().from(gradesTable).where(eq(gradesTable.studentId, studentId));
  if (grades.length > 0) return;

  await seedSampleAcademicData(studentId);

  const courses = await db.select().from(coursesTable);
  const physics = courses.find((c) => c.courseCode === "PHYS-110");
  if (physics) {
    const d = new Date(Date.now() - 4 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    await db.insert(gradesTable).values({
      studentId,
      courseId: physics.id,
      grade: 52,
      weight: 30,
      gradeType: "Quiz",
      gradeDate: d,
    });
  }

  const subs = await db.select().from(submissionsTable).where(eq(submissionsTable.studentId, studentId));
  const latest = subs.sort((a, b) => (b.submittedAt?.getTime() ?? 0) - (a.submittedAt?.getTime() ?? 0))[0];
  if (latest) await db.delete(submissionsTable).where(eq(submissionsTable.id, latest.id));
  logger.info({ studentId }, "Seeded demo academic data");
}
