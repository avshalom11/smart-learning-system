import { db, assignmentUploadsTable } from "@workspace/db";
import { and, desc, eq } from "drizzle-orm";

// Data-access boundary for the Assignments module.
//
// This is the ONLY place that reads or writes the `assignment_uploads` table.
// Routes (and, in future, any other module that needs assignment data) go
// through these helpers rather than touching the table directly, keeping the
// module loosely coupled from the rest of the system. The binary payload is
// kept out of list/metadata results and only loaded on explicit download.

export type AssignmentUploadMeta = {
  id: number;
  studentId: number;
  courseId: number | null;
  title: string;
  description: string;
  fileName: string;
  contentType: string;
  fileSize: number;
  status: string;
  createdAt: string;
};

export type CreateAssignmentUploadInput = {
  studentId: number;
  courseId?: number | null;
  title: string;
  description?: string;
  fileName: string;
  contentType: string;
  fileBuffer: Buffer;
};

// Metadata column projection — deliberately EXCLUDES `fileData` so list/create
// responses never load the base64 blob from the database.
const metaColumns = {
  id: assignmentUploadsTable.id,
  studentId: assignmentUploadsTable.studentId,
  courseId: assignmentUploadsTable.courseId,
  title: assignmentUploadsTable.title,
  description: assignmentUploadsTable.description,
  fileName: assignmentUploadsTable.fileName,
  contentType: assignmentUploadsTable.contentType,
  fileSize: assignmentUploadsTable.fileSize,
  status: assignmentUploadsTable.status,
  createdAt: assignmentUploadsTable.createdAt,
} as const;

function toMeta(row: {
  id: number;
  studentId: number;
  courseId: number | null;
  title: string;
  description: string;
  fileName: string;
  contentType: string;
  fileSize: number;
  status: string;
  createdAt: Date;
}): AssignmentUploadMeta {
  return {
    id: row.id,
    studentId: row.studentId,
    courseId: row.courseId,
    title: row.title,
    description: row.description,
    fileName: row.fileName,
    contentType: row.contentType,
    fileSize: row.fileSize,
    status: row.status,
    createdAt: row.createdAt.toISOString(),
  };
}

/** Persist an uploaded file (stored base64) plus its metadata. */
export async function createAssignmentUpload(
  input: CreateAssignmentUploadInput,
): Promise<AssignmentUploadMeta> {
  const [row] = await db
    .insert(assignmentUploadsTable)
    .values({
      studentId: input.studentId,
      courseId: input.courseId ?? null,
      title: input.title,
      description: input.description ?? "",
      fileName: input.fileName,
      contentType: input.contentType,
      fileSize: input.fileBuffer.length,
      fileData: input.fileBuffer.toString("base64"),
    })
    .returning(metaColumns);
  return toMeta(row);
}

/** List a student's uploaded assignments (metadata only, newest first). */
export async function listAssignmentUploads(
  studentId: number,
): Promise<AssignmentUploadMeta[]> {
  const rows = await db
    .select(metaColumns)
    .from(assignmentUploadsTable)
    .where(eq(assignmentUploadsTable.studentId, studentId))
    .orderBy(desc(assignmentUploadsTable.createdAt));
  return rows.map(toMeta);
}

/** Load a single upload's binary content (ownership-scoped). */
export async function getAssignmentUploadFile(
  studentId: number,
  id: number,
): Promise<{ fileName: string; contentType: string; buffer: Buffer } | null> {
  const [row] = await db
    .select({
      fileName: assignmentUploadsTable.fileName,
      contentType: assignmentUploadsTable.contentType,
      fileData: assignmentUploadsTable.fileData,
    })
    .from(assignmentUploadsTable)
    .where(
      and(
        eq(assignmentUploadsTable.id, id),
        eq(assignmentUploadsTable.studentId, studentId),
      ),
    );
  if (!row) return null;
  return {
    fileName: row.fileName,
    contentType: row.contentType,
    buffer: Buffer.from(row.fileData, "base64"),
  };
}
