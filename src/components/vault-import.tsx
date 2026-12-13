import { useId, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { AlertCircle, CheckCircle2, FileText, Loader2, Upload, X } from "lucide-react";
import { importDocuments } from "@/lib/vault-import.functions";
import type { VaultImportData } from "@/lib/cv-types";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

type Row = Record<string, string>;
type Item = { id: string; picked: boolean; values: Row; source: string };
type Groups = {
  work_experiences: Item[];
  educations: Item[];
  skills: Item[];
  credentials: Item[];
};

const MAX_FILES = 10;
const MAX_SIZE = 10 * 1024 * 1024;
const ACCEPT = "application/pdf,image/png,image/jpeg,image/webp";

const BORDER_CONTRAST = "border-[oklch(0.52_0.021_265)]";
const FIELD_CONTRAST = `${BORDER_CONTRAST} bg-background/40 focus-visible:ring-2 focus-visible:ring-ring`;
const MOBILE_TAP_BTN = "min-h-11 sm:min-h-9";

const PROFILE_LABELS: Record<string, string> = {
  full_name: "Nama lengkap",
  email: "Email",
  phone: "Nomor telepon",
  location: "Lokasi",
  linkedin_url: "LinkedIn",
  portfolio_url: "Portofolio",
};

const FIELDS: Record<keyof Groups, { key: string; label: string; area?: boolean }[]> = {
  work_experiences: [
    { key: "company", label: "Perusahaan" },
    { key: "position", label: "Posisi" },
    { key: "start_date", label: "Mulai" },
    { key: "end_date", label: "Selesai" },
    { key: "description", label: "Deskripsi", area: true },
    { key: "achievements", label: "Pencapaian", area: true },
  ],
  educations: [
    { key: "institution", label: "Institusi" },
    { key: "degree", label: "Jenjang" },
    { key: "field", label: "Jurusan" },
    { key: "start_year", label: "Tahun mulai" },
    { key: "end_year", label: "Tahun selesai" },
    { key: "gpa", label: "IPK" },
    { key: "activities", label: "Kegiatan", area: true },
  ],
  skills: [
    { key: "name", label: "Nama skill" },
    { key: "category", label: "Kategori" },
    { key: "level", label: "Level" },
  ],
  credentials: [
    { key: "kind", label: "Jenis" },
    { key: "name", label: "Nama" },
    { key: "description", label: "Deskripsi", area: true },
    { key: "year", label: "Tahun" },
    { key: "link", label: "Tautan" },
  ],
};

const GROUP_TITLES: Record<keyof Groups, string> = {
  work_experiences: "Pengalaman kerja",
  educations: "Pendidikan",
  skills: "Skills",
  credentials: "Sertifikasi & Proyek",
};

const readFile = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error(`Gagal membaca ${file.name}`));
    reader.readAsDataURL(file);
  });

let seq = 0;
const nextId = () => `imp-${++seq}`;

export function VaultImport({ userId }: { userId: string }) {
  const qc = useQueryClient();
  const inputRef = useRef<HTMLInputElement>(null);
  const runImport = useServerFn(importDocuments);
  const profileCheckId = useId();
  const overwriteCheckId = useId();

  const [files, setFiles] = useState<File[]>([]);
  const [dragging, setDragging] = useState(false);
  const [groups, setGroups] = useState<Groups | null>(null);
  const [profile, setProfile] = useState<Row | null>(null);
  const [profilePicked, setProfilePicked] = useState(true);
  const [overwriteProfile, setOverwriteProfile] = useState(false);
  const [readError, setReadError] = useState<string | null>(null);
  const [fileErrors, setFileErrors] = useState<string[]>([]);
  const [readSummary, setReadSummary] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  const addFiles = (incoming: FileList | null) => {
    if (!incoming) return;
    setReadError(null);
    setFileErrors([]);
    const accepted: File[] = [];
    const rejected: string[] = [];
    for (const f of Array.from(incoming)) {
      if (f.size > MAX_SIZE) {
        const msg = `${f.name} lebih dari 10 MB.`;
        rejected.push(msg);
        toast.error(msg);
        continue;
      }
      if (!/^(application\/pdf|image\/)/.test(f.type)) {
        const msg = `${f.name} bukan PDF atau gambar.`;
        rejected.push(msg);
        toast.error(msg);
        continue;
      }
      accepted.push(f);
    }
    if (rejected.length) setFileErrors(rejected);
    setFiles((prev) => {
      const merged = [...prev, ...accepted];
      if (merged.length > MAX_FILES) {
        toast.error(`Maksimal ${MAX_FILES} berkas per proses impor.`);
      }
      return merged.slice(0, MAX_FILES);
    });
  };

  const read = useMutation({
    onMutate: () => {
      setReadError(null);
      setFileErrors([]);
      setReadSummary(null);
      setSaveError(null);
    },
    mutationFn: async () => {
      const payload = await Promise.all(
        files.map(async (f) => ({
          name: f.name,
          mime: f.type,
          dataUrl: await readFile(f),
        })),
      );
      return runImport({ data: { files: payload } });
    },
    onSuccess: (results) => {
      const next: Groups = { work_experiences: [], educations: [], skills: [], credentials: [] };
      let prof: Row | null = null;
      const failed: string[] = [];

      for (const r of results) {
        if (!r.ok) {
          const msg = `${r.file}: ${r.error}`;
          failed.push(msg);
          toast.error(msg);
          continue;
        }
        const d = r.data as VaultImportData;
        if (!prof && d.profile && Object.values(d.profile).some(Boolean)) {
          prof = { ...d.profile } as Row;
        }
        (Object.keys(next) as (keyof Groups)[]).forEach((key) => {
          for (const row of d[key] as unknown as Row[]) {
            const hasContent = Object.values(row).some((v) => v && v.trim());
            if (!hasContent) continue;
            next[key].push({ id: nextId(), picked: true, values: { ...row }, source: r.file });
          }
        });
      }

      const total = Object.values(next).reduce((a, g) => a + g.length, 0);
      setFileErrors(failed);
      setGroups(next);
      setProfile(prof);
      setProfilePicked(!!prof);
      if (!total && !prof) {
        const msg = "Tidak ada data karier yang terbaca dari berkas tersebut.";
        setReadError(msg);
        toast.error(msg);
      } else {
        const summary = `${total + (prof ? 1 : 0)} usulan data berhasil diekstrak dan siap diperiksa di bawah.`;
        setReadSummary(summary);
        toast.success(`${total} usulan data siap diperiksa.`);
      }
    },
    onError: (e: Error) => {
      setReadError(e.message);
      toast.error(e.message);
    },
  });

  const save = useMutation({
    onMutate: () => {
      setSaveError(null);
    },
    mutationFn: async () => {
      if (!groups) return;
      const tables: (keyof Groups)[] = ["work_experiences", "educations", "skills", "credentials"];
      let saved = 0;

      if (profile && profilePicked) {
        const { data: existing } = await supabase
          .from("profiles")
          .select("*")
          .eq("id", userId)
          .maybeSingle();
        const current = (existing ?? {}) as Row;
        const merged: Row = {};
        for (const key of Object.keys(profile)) {
          const incoming = profile[key] ?? "";
          const old = current[key] ?? "";
          merged[key] = overwriteProfile ? incoming || old : old || incoming;
        }
        const { error } = await supabase
          .from("profiles")
          .upsert({ id: userId, ...merged } as never);
        if (error) throw error;
        saved += 1;
      }

      for (const table of tables) {
        const rows = groups[table]
          .filter((i) => i.picked)
          .map((i) => ({ ...i.values, user_id: userId }));
        if (!rows.length) continue;
        const { error } = await supabase.from(table as "work_experiences").insert(rows as never);
        if (error) throw error;
        saved += rows.length;
      }
      return saved;
    },
    onSuccess: (saved) => {
      ["profile", "work_experiences", "educations", "skills", "credentials"].forEach((k) =>
        qc.invalidateQueries({ queryKey: [k, userId] }),
      );
      toast.success(`${saved ?? 0} data tersimpan ke brankas.`);
      setGroups(null);
      setProfile(null);
      setFiles([]);
      setReadSummary(null);
      setFileErrors([]);
    },
    onError: (e: Error) => {
      setSaveError(e.message);
      toast.error(e.message);
    },
  });

  const updateItem = (group: keyof Groups, id: string, patch: Partial<Item>) =>
    setGroups((g) =>
      g ? { ...g, [group]: g[group].map((i) => (i.id === id ? { ...i, ...patch } : i)) } : g,
    );

  const totalPicked =
    (groups ? Object.values(groups).reduce((a, g) => a + g.filter((i) => i.picked).length, 0) : 0) +
    (profile && profilePicked ? 1 : 0);

  const busy = read.isPending || save.isPending;

  return (
    <div className="space-y-6">
      <Card className={BORDER_CONTRAST}>
        <CardHeader className="p-4 pb-2 sm:p-6 sm:pb-4">
          <CardTitle className="text-lg">Impor otomatis dari berkas</CardTitle>
          <CardDescription>
            Unggah CV lama, ijazah, sertifikat, atau fotonya. Sistem membaca isinya dan hanya
            menyalin yang benar-benar tertulis, lalu Anda periksa dulu sebelum disimpan.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 p-4 pt-2 sm:p-6 sm:pt-0">
          <div>
            <button
              type="button"
              disabled={busy}
              onDragOver={(e) => {
                e.preventDefault();
                if (!busy) setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragging(false);
                if (!busy) addFiles(e.dataTransfer.files);
              }}
              onClick={() => inputRef.current?.click()}
              className={cn(
                "flex min-h-40 w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed p-6 text-center transition-colors focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 sm:p-8",
                dragging
                  ? "border-primary bg-primary/10"
                  : `${BORDER_CONTRAST} bg-background/50 hover:border-muted-foreground`,
              )}
            >
              <Upload className="h-6 w-6 text-muted-foreground" aria-hidden="true" />
              <span className="text-sm font-medium sm:text-base">
                Seret berkas ke sini atau pilih file
              </span>
              <span className="text-xs text-muted-foreground">
                PDF, JPG, PNG, atau WEBP · maks. 10 MB per berkas · maks. 10 berkas
              </span>
            </button>
            <input
              ref={inputRef}
              type="file"
              multiple
              disabled={busy}
              accept={ACCEPT}
              className="hidden"
              onChange={(e) => {
                addFiles(e.target.files);
                e.target.value = "";
              }}
            />
          </div>

          {files.length > 0 && (
            <ul className="space-y-2" aria-label="Daftar berkas yang dipilih">
              {files.map((f, idx) => (
                <li
                  key={`${f.name}-${idx}`}
                  className={cn(
                    "flex items-center justify-between gap-3 rounded-md border bg-background/40 px-3 py-1.5 text-sm",
                    BORDER_CONTRAST,
                  )}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <FileText
                      className="h-4 w-4 shrink-0 text-muted-foreground"
                      aria-hidden="true"
                    />
                    <span className="truncate">{f.name}</span>
                  </span>
                  <button
                    type="button"
                    disabled={busy}
                    aria-label={`Hapus ${f.name}`}
                    onClick={() => setFiles((prev) => prev.filter((_, i) => i !== idx))}
                    className="inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 sm:h-8 sm:w-8"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}

          {read.isPending && (
            <div
              role="status"
              aria-live="polite"
              className="flex items-start gap-3 rounded-lg border border-primary bg-background/80 px-4 py-3 text-sm"
            >
              <Loader2
                className="mt-0.5 h-4 w-4 shrink-0 text-primary motion-safe:animate-spin"
                aria-hidden="true"
              />
              <div className="min-w-0 space-y-0.5">
                <p className="font-medium text-foreground">
                  AI sedang membaca {files.length} berkas Anda…
                </p>
                <p className="text-xs text-muted-foreground">
                  Mengekstrak profil, pengalaman kerja, pendidikan, skill, serta sertifikasi tanpa
                  mengarang data.
                </p>
              </div>
            </div>
          )}

          {(readError || fileErrors.length > 0) && (
            <div
              role="alert"
              aria-live="assertive"
              className="flex items-start justify-between gap-3 rounded-lg border border-[oklch(0.63_0.20_25)] bg-[oklch(0.26_0.06_25)] px-4 py-3 text-sm text-[oklch(0.92_0.04_25)]"
            >
              <div className="flex min-w-0 items-start gap-3">
                <AlertCircle
                  className="mt-0.5 h-4 w-4 shrink-0 text-[oklch(0.84_0.11_25)]"
                  aria-hidden="true"
                />
                <div className="min-w-0 space-y-1">
                  <p className="font-semibold text-[oklch(0.96_0.02_25)]">
                    {readError ? "Impor AI gagal" : "Sebagian berkas gagal diproses"}
                  </p>
                  {readError && <p className="break-words">{readError}</p>}
                  {fileErrors.length > 0 && (
                    <ul className="list-disc space-y-0.5 pl-4 text-xs text-[oklch(0.90_0.04_25)]">
                      {fileErrors.map((err, i) => (
                        <li key={i} className="break-words">
                          {err}
                        </li>
                      ))}
                    </ul>
                  )}
                  <p className="text-xs text-[oklch(0.86_0.05_25)]">
                    Pastikan berkas berformat PDF atau gambar yang terbaca jelas, lalu coba lagi.
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Tutup pesan galat impor"
                onClick={() => {
                  setReadError(null);
                  setFileErrors([]);
                }}
                className="inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-md text-[oklch(0.90_0.04_25)] hover:bg-black/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:h-8 sm:w-8"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          )}

          {readSummary && !read.isPending && (
            <div
              role="status"
              aria-live="polite"
              className={cn(
                "flex items-start gap-3 rounded-lg border bg-background/60 px-4 py-3 text-sm",
                BORDER_CONTRAST,
              )}
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              <p className="text-foreground">{readSummary}</p>
            </div>
          )}

          <Button
            onClick={() => read.mutate()}
            disabled={!files.length || busy}
            aria-busy={read.isPending}
            className={cn(MOBILE_TAP_BTN, "w-full sm:w-auto")}
          >
            {read.isPending && <Loader2 className="motion-safe:animate-spin" aria-hidden="true" />}
            {read.isPending ? "Membaca berkas…" : "Baca semua berkas"}
          </Button>
        </CardContent>
      </Card>

      {profile && (
        <Card className={BORDER_CONTRAST}>
          <CardHeader className="flex-row items-start gap-3 space-y-0 p-4 pb-2 sm:p-6 sm:pb-4">
            <Checkbox
              id={profileCheckId}
              checked={profilePicked}
              disabled={busy}
              onCheckedChange={(v) => setProfilePicked(v === true)}
              className="mt-0.5"
            />
            <div className="space-y-1">
              <Label
                htmlFor={profileCheckId}
                className="cursor-pointer text-lg font-semibold leading-none"
              >
                Data pribadi
              </Label>
              <CardDescription>
                Kolom yang sudah terisi di brankas tidak ditimpa, kecuali Anda memilih timpa.
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent className="space-y-4 p-4 pt-2 sm:p-6 sm:pt-0">
            <div className="grid gap-4 sm:grid-cols-2">
              {Object.keys(profile)
                .filter((k) => k !== "summary")
                .map((k) => (
                  <div key={k} className="space-y-2">
                    <Label htmlFor={`imp-${k}`}>{PROFILE_LABELS[k] ?? k.replace(/_/g, " ")}</Label>
                    <Input
                      id={`imp-${k}`}
                      disabled={busy}
                      className={cn(FIELD_CONTRAST, "min-h-11 sm:min-h-9")}
                      value={profile[k] ?? ""}
                      onChange={(e) => setProfile({ ...profile, [k]: e.target.value })}
                    />
                  </div>
                ))}
            </div>
            <div className="space-y-2">
              <Label htmlFor="imp-summary">Ringkasan</Label>
              <Textarea
                id="imp-summary"
                rows={3}
                disabled={busy}
                className={FIELD_CONTRAST}
                value={profile["summary"] ?? ""}
                onChange={(e) => setProfile({ ...profile, summary: e.target.value })}
              />
            </div>
            <label
              htmlFor={overwriteCheckId}
              className="flex min-h-11 cursor-pointer items-center gap-2.5 text-sm sm:min-h-8"
            >
              <Checkbox
                id={overwriteCheckId}
                checked={overwriteProfile}
                disabled={busy}
                onCheckedChange={(v) => setOverwriteProfile(v === true)}
              />
              Timpa data pribadi yang sudah ada
            </label>
          </CardContent>
        </Card>
      )}

      {groups &&
        (Object.keys(groups) as (keyof Groups)[]).map((group) =>
          groups[group].length ? (
            <div key={group} className="space-y-3">
              <h3 className="text-lg font-medium">{GROUP_TITLES[group]}</h3>
              {groups[group].map((item) => {
                const checkId = `${item.id}-pick`;
                return (
                  <Card key={item.id} className={BORDER_CONTRAST}>
                    <CardContent className="space-y-4 p-4 sm:p-5">
                      <label
                        htmlFor={checkId}
                        className="flex min-h-11 cursor-pointer items-center gap-3 sm:min-h-7"
                      >
                        <Checkbox
                          id={checkId}
                          checked={item.picked}
                          disabled={busy}
                          onCheckedChange={(v) =>
                            updateItem(group, item.id, { picked: v === true })
                          }
                        />
                        <span className="truncate text-xs text-muted-foreground">
                          Sertakan data dari {item.source}
                        </span>
                      </label>
                      <div className="grid gap-4 sm:grid-cols-2">
                        {FIELDS[group].map((f) => (
                          <div
                            key={f.key}
                            className={f.area ? "space-y-2 sm:col-span-2" : "space-y-2"}
                          >
                            <Label htmlFor={`${item.id}-${f.key}`}>{f.label}</Label>
                            {f.area ? (
                              <Textarea
                                id={`${item.id}-${f.key}`}
                                rows={3}
                                disabled={busy}
                                className={FIELD_CONTRAST}
                                value={item.values[f.key] ?? ""}
                                onChange={(e) =>
                                  updateItem(group, item.id, {
                                    values: { ...item.values, [f.key]: e.target.value },
                                  })
                                }
                              />
                            ) : (
                              <Input
                                id={`${item.id}-${f.key}`}
                                disabled={busy}
                                className={cn(FIELD_CONTRAST, "min-h-11 sm:min-h-9")}
                                value={item.values[f.key] ?? ""}
                                onChange={(e) =>
                                  updateItem(group, item.id, {
                                    values: { ...item.values, [f.key]: e.target.value },
                                  })
                                }
                              />
                            )}
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          ) : null,
        )}

      {(groups || profile) && (
        <div
          className={cn(
            "sticky bottom-4 space-y-3 rounded-lg border bg-card p-4 shadow-panel",
            BORDER_CONTRAST,
          )}
        >
          {saveError && (
            <div
              role="alert"
              aria-live="assertive"
              className="flex items-start justify-between gap-3 rounded-md border border-[oklch(0.63_0.20_25)] bg-[oklch(0.26_0.06_25)] px-3 py-2.5 text-sm text-[oklch(0.92_0.04_25)]"
            >
              <p className="min-w-0 break-words">Gagal menyimpan ke brankas: {saveError}</p>
              <button
                type="button"
                aria-label="Tutup galat simpan"
                onClick={() => setSaveError(null)}
                className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded hover:bg-black/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          )}
          <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:items-center">
            <Button
              variant="ghost"
              disabled={busy}
              className={cn(MOBILE_TAP_BTN, "w-full sm:w-auto")}
              onClick={() => {
                setGroups(null);
                setProfile(null);
                setReadSummary(null);
                setSaveError(null);
              }}
            >
              Batalkan
            </Button>
            <Button
              onClick={() => save.mutate()}
              disabled={!totalPicked || busy}
              aria-busy={save.isPending}
              className={cn(MOBILE_TAP_BTN, "w-full shadow-glow sm:w-auto")}
            >
              {save.isPending && (
                <Loader2 className="motion-safe:animate-spin" aria-hidden="true" />
              )}
              {save.isPending ? "Menyimpan…" : `Simpan ${totalPicked} data ke brankas`}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
