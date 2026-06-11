import { Router, type IRouter } from "express";
import multer from "multer";
import {
  createAssignmentUpload,
  listAssignmentUploads,
  getAssignmentUploadFile,
} from "../lib/assignment-uploads";

// Assignments module — independent vertical slice.
//
// Deliberately NOT wired through the shared OpenAPI/Orval codegen: the module
// owns file upload (multipart) and binary download, which don't fit the
// JSON/Zod codegen pattern, and keeping it out of the shared contract means
// zero changes to the generated client/schemas the existing features depend on.
// All DB access goes through ../lib/assignment-uploads so the table stays
// encapsulated behind this module.

const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 MB

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_BYTES, files: 1 },
});

const router: IRouter = Router();

function parseId(value: string): number | null {
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : null;
}

// Upload an assignment file (multipart/form-data, field name "file").
router.post(
  "/assignment-uploads/:studentId",
  (req, res, next) => {
    upload.single("file")(req, res, (err: unknown) => {
      if (err) {
        const message =
          err instanceof multer.MulterError && err.code === "LIMIT_FILE_SIZE"
            ? "File is too large (max 10 MB)."
            : "Failed to read the uploaded file.";
        res.status(400).json({ error: message });
        return;
      }
      next();
    });
  },
  async (req, res) => {
    const studentId = parseId(req.params.studentId);
    if (studentId == null) {
      res.status(400).json({ error: "Invalid student id" });
      return;
    }

    const file = req.file;
    if (!file) {
      res.status(400).json({ error: "No file was uploaded." });
      return;
    }

    const rawTitle = typeof req.body.title === "string" ? req.body.title.trim() : "";
    const title = rawTitle || file.originalname;
    const description =
      typeof req.body.description === "string" ? req.body.description.trim() : "";
    const courseIdRaw =
      typeof req.body.courseId === "string" ? req.body.courseId.trim() : "";
    const courseId = courseIdRaw ? parseId(courseIdRaw) : null;

    const created = await createAssignmentUpload({
      studentId,
      courseId,
      title,
      description,
      fileName: file.originalname,
      contentType: file.mimetype || "application/octet-stream",
      fileBuffer: file.buffer,
    });

    req.log.info({ studentId, uploadId: created.id }, "assignment uploaded");
    res.status(201).json(created);
  },
);

// List a student's uploaded assignments (metadata only).
router.get("/assignment-uploads/:studentId", async (req, res) => {
  const studentId = parseId(req.params.studentId);
  if (studentId == null) {
    res.status(400).json({ error: "Invalid student id" });
    return;
  }
  const items = await listAssignmentUploads(studentId);
  res.json(items);
});

// Download a single uploaded assignment file (ownership-scoped).
router.get("/assignment-uploads/:studentId/:id/file", async (req, res) => {
  const studentId = parseId(req.params.studentId);
  const id = parseId(req.params.id);
  if (studentId == null || id == null) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }
  const file = await getAssignmentUploadFile(studentId, id);
  if (!file) {
    res.status(404).json({ error: "Assignment not found" });
    return;
  }
  res.setHeader("Content-Type", file.contentType);
  res.setHeader(
    "Content-Disposition",
    `attachment; filename="${encodeURIComponent(file.fileName)}"`,
  );
  res.send(file.buffer);
});

export default router;
