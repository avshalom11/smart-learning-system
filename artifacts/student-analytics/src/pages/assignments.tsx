import React, { useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { PageHeader } from "@/components/page-header";
import { useStudentId } from "@/contexts/auth-context";
import { useToast } from "@/hooks/use-toast";
import {
  FolderUp,
  UploadCloud,
  FileText,
  Download,
  AlertCircle,
  Inbox,
  Loader2,
} from "lucide-react";

type AssignmentUpload = {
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

const apiBase = `${import.meta.env.BASE_URL}api`;

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

async function fetchUploads(studentId: number): Promise<AssignmentUpload[]> {
  const res = await fetch(`${apiBase}/assignment-uploads/${studentId}`, {
    credentials: "include",
    headers: { Accept: "application/json" },
  });
  if (!res.ok) throw new Error(`Failed to load assignments (${res.status})`);
  return (await res.json()) as AssignmentUpload[];
}

export default function Assignments() {
  const studentId = useStudentId();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const queryKey = ["assignment-uploads", studentId] as const;

  const { data, isLoading, isError } = useQuery({
    queryKey,
    queryFn: () => fetchUploads(studentId),
  });

  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const uploadMutation = useMutation({
    mutationFn: async () => {
      if (!file) throw new Error("Please choose a file to upload.");
      const form = new FormData();
      form.append("file", file);
      if (title.trim()) form.append("title", title.trim());
      if (description.trim()) form.append("description", description.trim());
      const res = await fetch(`${apiBase}/assignment-uploads/${studentId}`, {
        method: "POST",
        credentials: "include",
        body: form,
      });
      if (!res.ok) {
        let message = `Upload failed (${res.status})`;
        try {
          const payload = await res.json();
          if (payload?.error) message = payload.error;
        } catch {
          /* ignore */
        }
        throw new Error(message);
      }
      return (await res.json()) as AssignmentUpload;
    },
    onSuccess: (created) => {
      toast({
        title: "Upload successful",
        description: `"${created.title}" was uploaded.`,
      });
      setFile(null);
      setTitle("");
      setDescription("");
      if (fileInputRef.current) fileInputRef.current.value = "";
      void queryClient.invalidateQueries({ queryKey });
    },
    onError: (err: unknown) => {
      toast({
        title: "Upload failed",
        description: err instanceof Error ? err.message : "Something went wrong.",
        variant: "destructive",
      });
    },
  });

  const uploads = data ?? [];

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500 pb-12">
      <PageHeader
        title="Assignments"
        description="Upload your assignment files and keep a history of everything you've submitted. Files are stored securely against your account."
        icon={FolderUp}
      />

      {/* Upload form */}
      <Card>
        <CardContent className="p-6 space-y-5">
          <div className="flex items-center gap-2 text-foreground font-semibold">
            <UploadCloud className="h-5 w-5 text-primary" />
            Upload an assignment
          </div>

          <form
            className="space-y-5"
            onSubmit={(e) => {
              e.preventDefault();
              uploadMutation.mutate();
            }}
          >
            <div className="grid gap-2">
              <Label htmlFor="assignment-file">File</Label>
              <Input
                id="assignment-file"
                ref={fileInputRef}
                type="file"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              />
              <p className="text-xs text-muted-foreground">
                Max 10 MB. Any file type is accepted.
              </p>
            </div>

            <div className="grid gap-2 sm:grid-cols-2">
              <div className="grid gap-2">
                <Label htmlFor="assignment-title">Title (optional)</Label>
                <Input
                  id="assignment-title"
                  placeholder="Defaults to the file name"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </div>
            </div>

            <div className="grid gap-2">
              <Label htmlFor="assignment-description">Description (optional)</Label>
              <Textarea
                id="assignment-description"
                placeholder="Add any notes about this assignment…"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={3}
              />
            </div>

            <Button type="submit" disabled={!file || uploadMutation.isPending}>
              {uploadMutation.isPending ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Uploading…
                </>
              ) : (
                <>
                  <UploadCloud className="h-4 w-4" />
                  Upload assignment
                </>
              )}
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* History */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <FileText className="h-5 w-5 text-muted-foreground" />
          <h2 className="text-lg font-semibold text-foreground">
            Uploaded assignments
          </h2>
          {!isLoading && !isError && (
            <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-muted text-muted-foreground">
              {uploads.length}
            </span>
          )}
        </div>

        {isLoading ? (
          <div className="space-y-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-20 w-full rounded-xl" />
            ))}
          </div>
        ) : isError ? (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>Error</AlertTitle>
            <AlertDescription>
              Failed to load your assignments. Please try again later.
            </AlertDescription>
          </Alert>
        ) : uploads.length === 0 ? (
          <Card>
            <CardContent className="p-10 flex flex-col items-center text-center gap-2 text-muted-foreground">
              <Inbox className="h-10 w-10" />
              <p className="font-medium text-foreground">No assignments yet</p>
              <p className="text-sm">
                Upload your first assignment using the form above.
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            {uploads.map((a) => (
              <Card key={a.id} className="hover:bg-muted/30 transition-colors">
                <CardContent className="p-4 flex items-center gap-4">
                  <div className="w-10 h-10 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
                    <FileText className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-foreground truncate">{a.title}</p>
                    <p className="text-sm text-muted-foreground truncate">
                      {a.fileName}
                    </p>
                    {a.description && (
                      <p className="text-sm text-muted-foreground mt-1 line-clamp-2">
                        {a.description}
                      </p>
                    )}
                    <p className="text-xs text-muted-foreground mt-1">
                      {formatBytes(a.fileSize)} · {formatDate(a.createdAt)}
                    </p>
                  </div>
                  <Button asChild variant="outline" size="sm">
                    <a
                      href={`${apiBase}/assignment-uploads/${studentId}/${a.id}/file`}
                    >
                      <Download className="h-4 w-4" />
                      Download
                    </a>
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
