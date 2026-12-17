import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useId, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import {
  AlertCircle,
  CheckCircle2,
  ClipboardPaste,
  ImagePlus,
  Loader2,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { extractJob, tailorCv } from "@/lib/cv.functions";
import {
  emptyJob,
  cvFormatOptions,
  cvLanguageOptions,
  type CvFormat,
  type CvLanguage,
  type JobData,
  type TailorResult,
  type TailoredCv,
} from "@/lib/cv-types";
import { downloadCvPdf } from "@/lib/cv-pdf";
import { downloadCvDocx } from "@/lib/cv-docx";
import { HarvardCvEditor, HarvardPreviewCanvas } from "@/components/harvard-cv-view";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/generate")({
  head: () => ({
    meta: [
      { title: "Generate CV Tailored | TailorCV" },
      {
        name: "description",
        content:
          "Tempel teks lowongan, link, atau unggah poster untuk menghasilkan CV ATS yang disesuaikan.",
      },
      { property: "og:title", content: "Generate CV Tailored | TailorCV" },
      {
        property: "og:description",
        content: "Dari deskripsi lowongan menjadi CV ATS dalam hitungan menit.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: GeneratePage,
});

type Step = "input" | "confirm" | "result";
type BusyAction = "extract-text" | "extract-url" | "extract-image" | "tailor" | null;

// Border with >= 3:1 contrast against card (oklch(0.215)) and background (oklch(0.17))
const BORDER_CONTRAST = "border-[oklch(0.52_0.021_265)]";
const FIELD_CONTRAST = `${BORDER_CONTRAST} bg-background/40 focus-visible:ring-2 focus-visible:ring-ring`;
const OUTLINE_BTN_CONTRAST = `${BORDER_CONTRAST} bg-background/60 hover:border-accent`;
const MOBILE_TAP_BTN = "min-h-11 sm:min-h-9";

const STEP_META: Record<Step, { index: number; label: string }> = {
  input: { index: 1, label: "Masukkan lowongan" },
  confirm: { index: 2, label: "Konfirmasi kualifikasi" },
  result: { index: 3, label: "Pratinjau dan unduh" },
};

const LOADING_COPY: Record<Exclude<BusyAction, null>, { title: string; detail: string }> = {
  "extract-text": {
    title: "AI sedang membaca teks lowongan…",
    detail: "Mengekstrak posisi, tanggung jawab, kualifikasi, dan skill utama.",
  },
  "extract-url": {
    title: "AI sedang mengambil dan membaca halaman lowongan…",
    detail: "Membuka URL lowongan dan merapikan kualifikasinya.",
  },
  "extract-image": {
    title: "AI sedang membaca gambar poster lowongan…",
    detail: "Mengenali teks dan kualifikasi dari poster. Mohon tunggu sebentar.",
  },
  tailor: {
    title: "AI sedang menyusun CV tailored Anda…",
    detail: "Mencocokkan Brankas Data dengan kualifikasi lowongan tanpa mengarang fakta.",
  },
};

function GeneratePage() {
  const extract = useServerFn(extractJob);
  const tailor = useServerFn(tailorCv);

  const [step, setStep] = useState<Step>("input");
  const [busyAction, setBusyAction] = useState<BusyAction>(null);
  const [downloadingDocx, setDownloadingDocx] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [text, setText] = useState("");
  const [url, setUrl] = useState("");
  const [image, setImage] = useState<string | null>(null);
  const [job, setJob] = useState<JobData>(emptyJob);
  const [result, setResult] = useState<TailorResult | null>(null);
  const [cv, setCv] = useState<TailoredCv | null>(null);
  const [tab, setTab] = useState("text");
  const [language, setLanguage] = useState<CvLanguage>("id");
  const [format, setFormat] = useState<CvFormat>("bullet");
  const [resultView, setResultView] = useState<"preview" | "edit">("preview");
  const [styleNotes, setStyleNotes] = useState("");
  const [refs, setRefs] = useState<{ name: string; mime: string; dataUrl: string }[]>([]);

  const busy = busyAction !== null;

  const posterInputRef = useRef<HTMLInputElement>(null);
  const jobTextId = useId();
  const jobUrlId = useId();
  const refFilesId = useId();
  const styleNotesId = useId();

  const readAsDataUrl = (file: File) =>
    new Promise<string>((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(r.result as string);
      r.onerror = () => reject(new Error("Gagal membaca berkas"));
      r.readAsDataURL(file);
    });

  const addRefs = async (list: FileList | null) => {
    if (!list) return;
    const incoming = Array.from(list);
    const room = 6 - refs.length;
    if (incoming.length > room) toast.error("Maksimal 6 contoh CV");
    const next: typeof refs = [];
    for (const f of incoming.slice(0, Math.max(0, room))) {
      if (!/^(application\/pdf|image\/(png|jpe?g|webp))$/.test(f.type)) {
        toast.error(`${f.name}: hanya PDF atau JPG/PNG`);
        continue;
      }
      if (f.size > 8 * 1024 * 1024) {
        toast.error(`${f.name}: maksimal 8 MB`);
        continue;
      }
      next.push({ name: f.name, mime: f.type, dataUrl: await readAsDataUrl(f) });
    }
    setRefs((r) => [...r, ...next].slice(0, 6));
  };

  // Paste poster langsung (Ctrl+V) saat tab Poster aktif
  useEffect(() => {
    if (step !== "input" || tab !== "image") return;
    const onPaste = (e: ClipboardEvent) => {
      const item = Array.from(e.clipboardData?.items ?? []).find((i) =>
        i.type.startsWith("image/"),
      );
      const file = item?.getAsFile();
      if (file) {
        e.preventDefault();
        onFile(file);
        toast.success("Poster ditempel");
      }
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  });

  const pasteFromClipboard = async () => {
    setErrorMsg(null);
    try {
      const items = await navigator.clipboard.read();
      for (const it of items) {
        const type = it.types.find((t) => t.startsWith("image/"));
        if (type) {
          const blob = await it.getType(type);
          onFile(new File([blob], "poster.png", { type }));
          toast.success("Poster ditempel dari clipboard");
          return;
        }
      }
      const msg = "Tidak ada gambar di clipboard. Salin gambar posternya dulu.";
      setErrorMsg(msg);
      toast.error(msg);
    } catch {
      const msg = "Browser menolak akses clipboard. Klik area poster di atas lalu tekan Ctrl+V.";
      setErrorMsg(msg);
      toast.error(msg);
    }
  };

  const runExtract = async (mode: "text" | "url" | "image") => {
    setErrorMsg(null);
    setBusyAction(`extract-${mode}`);
    try {
      const data = await extract({
        data: { mode, text, url, image: image ?? undefined },
      });
      setJob(data);
      setStep("confirm");
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Gagal membaca lowongan";
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setBusyAction(null);
    }
  };

  const runTailor = async () => {
    setErrorMsg(null);
    setBusyAction("tailor");
    try {
      const res = await tailor({
        data: { job, language, format, style_notes: styleNotes, references: refs },
      });
      setResult(res);
      setCv(res.cv);
      setResultView("preview");
      setStep("result");
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Gagal membuat CV";
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setBusyAction(null);
    }
  };

  const onFile = (file: File) => {
    setErrorMsg(null);
    if (!/^image\/(png|jpe?g|webp)$/i.test(file.type)) {
      const msg = "Format poster harus berupa PNG, JPG, atau WEBP.";
      setErrorMsg(msg);
      toast.error(msg);
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      const msg = "Ukuran gambar maksimal 8 MB.";
      setErrorMsg(msg);
      toast.error(msg);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setImage(reader.result as string);
    reader.onerror = () => {
      const msg = "Gagal membaca file gambar poster.";
      setErrorMsg(msg);
      toast.error(msg);
    };
    reader.readAsDataURL(file);
  };

  const stepMeta = STEP_META[step];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold sm:text-3xl">Generate CV</h1>
          <p className="mt-1 text-sm text-muted-foreground sm:text-base">
            Tiga cara memasukkan lowongan: salin teks, tempel link, atau unggah poster.
          </p>
        </div>
        <p className="font-display text-xs font-medium text-primary sm:text-sm">
          Langkah {stepMeta.index} dari 3: {stepMeta.label}
        </p>
      </div>

      {step === "input" && (
        <Card className={BORDER_CONTRAST}>
          <CardContent className="p-4 sm:p-6">
            <Tabs
              value={tab}
              onValueChange={(next) => {
                if (busy) return;
                setTab(next);
                setErrorMsg(null);
              }}
            >
              <TabsList
                className={cn(
                  "grid h-auto w-full grid-cols-3 border p-1 sm:inline-flex sm:w-auto",
                  BORDER_CONTRAST,
                )}
              >
                <TabsTrigger
                  value="text"
                  disabled={busy}
                  className="min-h-10 py-2 sm:min-h-8 sm:py-1"
                >
                  Teks
                </TabsTrigger>
                <TabsTrigger
                  value="url"
                  disabled={busy}
                  className="min-h-10 py-2 sm:min-h-8 sm:py-1"
                >
                  Link
                </TabsTrigger>
                <TabsTrigger
                  value="image"
                  disabled={busy}
                  className="min-h-10 py-2 sm:min-h-8 sm:py-1"
                >
                  Poster
                </TabsTrigger>
              </TabsList>

              <TabsContent value="text" className="mt-5 space-y-4">
                <div className="space-y-2">
                  <Label htmlFor={jobTextId}>Deskripsi lowongan</Label>
                  <Textarea
                    id={jobTextId}
                    rows={10}
                    disabled={busy}
                    className={FIELD_CONTRAST}
                    placeholder="Tempel deskripsi lowongan lengkap di sini…"
                    value={text}
                    onChange={(e) => {
                      setText(e.target.value);
                      if (errorMsg) setErrorMsg(null);
                    }}
                  />
                </div>
                {errorMsg && (
                  <AiErrorBanner
                    message={errorMsg}
                    hint="Pastikan teks lowongan berisi minimal 30 karakter lalu coba lagi."
                    onDismiss={() => setErrorMsg(null)}
                  />
                )}
                {busyAction === "extract-text" && <AiLoadingBanner action="extract-text" />}
                <Button
                  onClick={() => runExtract("text")}
                  disabled={busy}
                  aria-busy={busyAction === "extract-text"}
                  className={cn(MOBILE_TAP_BTN, "w-full sm:w-auto")}
                >
                  {busyAction === "extract-text" && (
                    <Loader2 className="motion-safe:animate-spin" aria-hidden="true" />
                  )}
                  {busyAction === "extract-text" ? "Membaca teks lowongan…" : "Baca lowongan"}
                </Button>
              </TabsContent>

              <TabsContent value="url" className="mt-5 space-y-4">
                <div className="space-y-2">
                  <Label htmlFor={jobUrlId}>Link halaman lowongan</Label>
                  <Input
                    id={jobUrlId}
                    type="url"
                    disabled={busy}
                    className={cn(FIELD_CONTRAST, "min-h-11 sm:min-h-9")}
                    placeholder="https://…"
                    value={url}
                    onChange={(e) => {
                      setUrl(e.target.value);
                      if (errorMsg) setErrorMsg(null);
                    }}
                  />
                  <p className="text-xs text-muted-foreground">
                    Sebagian situs loker memblokir pembacaan otomatis. Jika gagal, salin-tempel
                    teksnya di tab Teks.
                  </p>
                </div>
                {errorMsg && (
                  <AiErrorBanner
                    message={errorMsg}
                    hint="Anda bisa beralih ke tab Teks dan menempelkan isi lowongannya secara langsung."
                    onDismiss={() => setErrorMsg(null)}
                  />
                )}
                {busyAction === "extract-url" && <AiLoadingBanner action="extract-url" />}
                <Button
                  onClick={() => runExtract("url")}
                  disabled={busy}
                  aria-busy={busyAction === "extract-url"}
                  className={cn(MOBILE_TAP_BTN, "w-full sm:w-auto")}
                >
                  {busyAction === "extract-url" && (
                    <Loader2 className="motion-safe:animate-spin" aria-hidden="true" />
                  )}
                  {busyAction === "extract-url" ? "Membaca halaman…" : "Baca dari link"}
                </Button>
              </TabsContent>

              <TabsContent value="image" className="mt-5 space-y-4">
                <div
                  tabIndex={0}
                  aria-label="Area tempel atau seret gambar poster lowongan"
                  className={cn(
                    "flex min-h-44 flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed p-5 text-center transition-colors focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:p-6",
                    dragging
                      ? "border-primary bg-primary/10"
                      : `${BORDER_CONTRAST} bg-background/50 hover:border-muted-foreground`,
                  )}
                  onDragOver={(e) => {
                    e.preventDefault();
                    if (!busy) setDragging(true);
                  }}
                  onDragLeave={() => setDragging(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragging(false);
                    if (busy) return;
                    const f = e.dataTransfer.files?.[0];
                    if (f) onFile(f);
                  }}
                >
                  {image ? (
                    <div className="space-y-3">
                      <img
                        src={image}
                        alt="Pratinjau poster lowongan"
                        width={600}
                        height={400}
                        className={cn(
                          "mx-auto h-auto max-h-72 w-auto max-w-full rounded-lg border object-contain",
                          BORDER_CONTRAST,
                        )}
                      />
                      <p className="inline-flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
                        <CheckCircle2
                          className="h-3.5 w-3.5 shrink-0 text-primary"
                          aria-hidden="true"
                        />
                        Poster siap dibaca. Tekan tombol "Baca poster" di bawah untuk mengekstrak
                        kualifikasi.
                      </p>
                    </div>
                  ) : (
                    <>
                      <ImagePlus className="h-6 w-6 text-muted-foreground" aria-hidden="true" />
                      <p className="text-sm font-medium sm:text-base">
                        Tempel poster di sini (Ctrl+V / Cmd+V)
                      </p>
                      <p className="max-w-md text-xs text-muted-foreground">
                        Salin gambar poster dari WhatsApp, Instagram, atau situs loker, lalu tempel.
                        Bisa juga seret gambar atau pilih file dari perangkat.
                      </p>
                    </>
                  )}
                </div>

                <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={busy}
                    className={cn(OUTLINE_BTN_CONTRAST, MOBILE_TAP_BTN, "w-full sm:w-auto")}
                    onClick={pasteFromClipboard}
                  >
                    <ClipboardPaste aria-hidden="true" />
                    Tempel dari clipboard
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={busy}
                    className={cn(OUTLINE_BTN_CONTRAST, MOBILE_TAP_BTN, "w-full sm:w-auto")}
                    onClick={() => posterInputRef.current?.click()}
                  >
                    <Upload aria-hidden="true" />
                    Pilih file
                  </Button>
                  <input
                    ref={posterInputRef}
                    type="file"
                    hidden
                    disabled={busy}
                    accept="image/png,image/jpeg,image/jpg,image/webp"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) onFile(file);
                      e.target.value = "";
                    }}
                  />
                  {image && (
                    <Button
                      type="button"
                      variant="ghost"
                      disabled={busy}
                      className={cn(MOBILE_TAP_BTN, "w-full sm:w-auto")}
                      onClick={() => {
                        setImage(null);
                        setErrorMsg(null);
                      }}
                    >
                      <Trash2 aria-hidden="true" />
                      Hapus poster
                    </Button>
                  )}
                </div>

                {!image && !errorMsg && (
                  <p className="text-xs text-muted-foreground">
                    Unggah atau tempel satu gambar poster (PNG, JPG, atau WEBP, maks. 8 MB) untuk
                    memulai pembacaan AI.
                  </p>
                )}

                {errorMsg && (
                  <AiErrorBanner
                    message={errorMsg}
                    hint="Coba gunakan gambar poster yang lebih jelas, atau salin teks lowongan ke tab Teks."
                    onDismiss={() => setErrorMsg(null)}
                  />
                )}
                {busyAction === "extract-image" && <AiLoadingBanner action="extract-image" />}

                <Button
                  onClick={() => runExtract("image")}
                  disabled={busy || !image}
                  aria-busy={busyAction === "extract-image"}
                  className={cn(MOBILE_TAP_BTN, "w-full sm:w-auto")}
                >
                  {busyAction === "extract-image" && (
                    <Loader2 className="motion-safe:animate-spin" aria-hidden="true" />
                  )}
                  {busyAction === "extract-image" ? "Membaca poster…" : "Baca poster"}
                </Button>
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      )}

      {step === "confirm" && (
        <Card className={BORDER_CONTRAST}>
          <CardHeader className="p-4 pb-2 sm:p-6 sm:pb-4">
            <CardTitle className="text-lg">Konfirmasi kualifikasi</CardTitle>
            <CardDescription>
              Periksa dan perbaiki hasil pembacaan sebelum CV dibuat.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 p-4 pt-2 sm:p-6 sm:pt-0">
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField
                label="Posisi"
                disabled={busy}
                value={job.title}
                onChange={(v) => setJob({ ...job, title: v })}
              />
              <TextField
                label="Perusahaan"
                disabled={busy}
                value={job.company}
                onChange={(v) => setJob({ ...job, company: v })}
              />
              <TextField
                label="Lokasi"
                disabled={busy}
                value={job.location}
                onChange={(v) => setJob({ ...job, location: v })}
              />
              <TextField
                label="Tipe pekerjaan"
                disabled={busy}
                value={job.employment_type}
                onChange={(v) => setJob({ ...job, employment_type: v })}
              />
            </div>
            <ListField
              label="Tanggung jawab"
              disabled={busy}
              value={job.responsibilities}
              onChange={(v) => setJob({ ...job, responsibilities: v })}
            />
            <ListField
              label="Kualifikasi"
              disabled={busy}
              value={job.requirements}
              onChange={(v) => setJob({ ...job, requirements: v })}
            />
            <ListField
              label="Skill yang diminta"
              disabled={busy}
              value={job.skills}
              onChange={(v) => setJob({ ...job, skills: v })}
            />
            <div
              className={cn("space-y-4 rounded-lg border bg-background/30 p-4", BORDER_CONTRAST)}
            >
              <p className="font-medium">Preferensi CV</p>
              <div className="space-y-2">
                <Label>Bahasa CV</Label>
                <div
                  className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap"
                  role="group"
                  aria-label="Bahasa CV"
                >
                  {cvLanguageOptions.map((option) => (
                    <Button
                      key={option.value}
                      type="button"
                      disabled={busy}
                      aria-pressed={language === option.value}
                      variant={language === option.value ? "default" : "outline"}
                      className={cn(
                        MOBILE_TAP_BTN,
                        language !== option.value && OUTLINE_BTN_CONTRAST,
                      )}
                      onClick={() => setLanguage(option.value)}
                    >
                      {option.label}
                    </Button>
                  ))}
                </div>
              </div>
              <div className="space-y-2">
                <Label>Format Pengalaman (Standar Harvard MCS)</Label>
                <div
                  className="grid grid-cols-1 gap-2 sm:flex sm:flex-wrap"
                  role="group"
                  aria-label="Format Pengalaman"
                >
                  {cvFormatOptions.map((option) => (
                    <Button
                      key={option.value}
                      type="button"
                      disabled={busy}
                      aria-pressed={format === option.value}
                      variant={format === option.value ? "default" : "outline"}
                      className={cn(
                        MOBILE_TAP_BTN,
                        format !== option.value && OUTLINE_BTN_CONTRAST,
                      )}
                      onClick={() => setFormat(option.value)}
                    >
                      {option.label}
                    </Button>
                  ))}
                </div>
                <p className="text-xs text-muted-foreground">
                  {cvFormatOptions.find((o) => o.value === format)?.description} Anda tetap bisa
                  beralih antar mode di pratinjau hasil.
                </p>
              </div>
              <div className="space-y-2">
                <Label htmlFor={refFilesId}>Contoh CV referensi (opsional, PDF/JPG, maks. 6)</Label>
                <Input
                  id={refFilesId}
                  type="file"
                  multiple
                  disabled={busy || refs.length >= 6}
                  className={cn(FIELD_CONTRAST, "min-h-11 py-2 sm:min-h-9 sm:py-1")}
                  accept="application/pdf,image/png,image/jpeg,image/webp"
                  onChange={(e) => {
                    void addRefs(e.target.files);
                    e.target.value = "";
                  }}
                />
                <p className="text-xs text-muted-foreground">
                  Sistem hanya meniru gaya penulisan dan strukturnya. Isi CV tetap dari Brankas Data
                  Anda.
                </p>
                {refs.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {refs.map((r, i) => (
                      <Badge
                        key={`${r.name}-${i}`}
                        variant="secondary"
                        className={cn("max-w-full gap-1.5 py-1 pl-2.5 pr-1", BORDER_CONTRAST)}
                      >
                        <span className="max-w-[200px] truncate sm:max-w-[260px]">{r.name}</span>
                        <button
                          type="button"
                          disabled={busy}
                          aria-label={`Hapus ${r.name}`}
                          className="inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded hover:bg-background/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 sm:h-7 sm:w-7"
                          onClick={() => setRefs(refs.filter((_, j) => j !== i))}
                        >
                          <X className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </Badge>
                    ))}
                  </div>
                )}
              </div>
              <div className="space-y-2">
                <Label htmlFor={styleNotesId}>Karakteristik CV yang diinginkan (opsional)</Label>
                <Textarea
                  id={styleNotesId}
                  rows={4}
                  disabled={busy}
                  className={FIELD_CONTRAST}
                  placeholder="Contoh: ringkas 1 halaman, nada formal, tonjolkan pengalaman organisasi, bullet pendek dengan kata kerja aktif…"
                  value={styleNotes}
                  onChange={(e) => setStyleNotes(e.target.value)}
                />
              </div>
            </div>

            {errorMsg && (
              <AiErrorBanner
                message={errorMsg}
                hint="Periksa kembali data lowongan atau pastikan Brankas Data Anda sudah terisi, lalu coba lagi."
                onDismiss={() => setErrorMsg(null)}
              />
            )}
            {busyAction === "tailor" && <AiLoadingBanner action="tailor" />}

            <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center">
              <Button
                variant="ghost"
                disabled={busy}
                className={cn(MOBILE_TAP_BTN, "w-full sm:w-auto")}
                onClick={() => {
                  setErrorMsg(null);
                  setStep("input");
                }}
              >
                Kembali
              </Button>
              <Button
                onClick={runTailor}
                disabled={busy}
                aria-busy={busyAction === "tailor"}
                className={cn(MOBILE_TAP_BTN, "w-full shadow-glow sm:w-auto")}
              >
                {busyAction === "tailor" && (
                  <Loader2 className="motion-safe:animate-spin" aria-hidden="true" />
                )}
                {busyAction === "tailor" ? "Menyusun CV…" : "Buat CV tailored"}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {step === "result" && result && cv && (
        <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
          <div className="min-w-0 space-y-4">
            <Card className={BORDER_CONTRAST}>
              <CardHeader className="p-4 pb-2 sm:p-6 sm:pb-3">
                <CardTitle className="text-lg">Match Score</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 p-4 pt-1 sm:p-6 sm:pt-0">
                <p className="font-display text-4xl text-ember">{result.match_score}%</p>
                <Progress
                  value={result.match_score}
                  aria-label={`Skor kecocokan ${result.match_score} persen`}
                />
                {result.missing_skills.length > 0 && (
                  <div>
                    <p className="mb-2 text-sm font-medium">Belum terpenuhi</p>
                    <div className="flex flex-wrap gap-2">
                      {result.missing_skills.map((s) => (
                        <Badge key={s} variant="outline" className={BORDER_CONTRAST}>
                          {s}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}
                {result.highlights.length > 0 && (
                  <div>
                    <p className="mb-2 mt-4 text-sm font-medium">Yang ditonjolkan</p>
                    <ul className="list-disc space-y-1 pl-4 text-sm text-muted-foreground">
                      {result.highlights.map((h) => (
                        <li key={h}>{h}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </CardContent>
            </Card>
            <Card className={BORDER_CONTRAST}>
              <CardHeader className="p-4 pb-2 sm:p-5 sm:pb-2.5">
                <CardTitle className="text-base">Format Pengalaman</CardTitle>
                <CardDescription>
                  Ubah tampilan pratinjau, PDF, dan Word secara langsung.
                </CardDescription>
              </CardHeader>
              <CardContent className="p-4 pt-1 sm:p-5 sm:pt-0">
                <div
                  className="grid grid-cols-2 gap-2"
                  role="group"
                  aria-label="Ubah format pengalaman"
                >
                  {cvFormatOptions.map((option) => {
                    const active = (cv.format ?? "bullet") === option.value;
                    return (
                      <Button
                        key={option.value}
                        type="button"
                        aria-pressed={active}
                        variant={active ? "default" : "outline"}
                        className={cn(MOBILE_TAP_BTN, "w-full", !active && OUTLINE_BTN_CONTRAST)}
                        onClick={() => {
                          setFormat(option.value);
                          setCv((prev) => (prev ? { ...prev, format: option.value } : prev));
                        }}
                      >
                        {option.value === "bullet" ? "Bullet" : "Paragraph"}
                      </Button>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <Button
                className={cn(MOBILE_TAP_BTN, "w-full shadow-glow")}
                onClick={() => {
                  try {
                    downloadCvPdf(cv);
                  } catch (e) {
                    toast.error(e instanceof Error ? e.message : "Gagal mengunduh");
                  }
                }}
              >
                Unduh PDF
              </Button>
              <Button
                variant="outline"
                disabled={downloadingDocx}
                aria-busy={downloadingDocx}
                className={cn(OUTLINE_BTN_CONTRAST, MOBILE_TAP_BTN, "w-full")}
                onClick={() => {
                  setDownloadingDocx(true);
                  downloadCvDocx(cv)
                    .catch((e) => toast.error(e instanceof Error ? e.message : "Gagal mengunduh"))
                    .finally(() => setDownloadingDocx(false));
                }}
              >
                {downloadingDocx && (
                  <Loader2 className="motion-safe:animate-spin" aria-hidden="true" />
                )}
                {downloadingDocx ? "Menyiapkan…" : "Unduh Word"}
              </Button>
            </div>
            <Button
              variant="ghost"
              className={cn(MOBILE_TAP_BTN, "w-full")}
              onClick={() => {
                setErrorMsg(null);
                setStep("input");
              }}
            >
              Buat untuk loker lain
            </Button>
          </div>

          <Card className={cn("min-w-0", BORDER_CONTRAST)}>
            <Tabs
              value={resultView}
              onValueChange={(next) => setResultView(next === "edit" ? "edit" : "preview")}
            >
              <CardHeader className="flex flex-col gap-3 p-4 pb-3 sm:flex-row sm:items-center sm:justify-between sm:p-6 sm:pb-4">
                <div>
                  <CardTitle className="text-lg">Pratinjau CV Harvard</CardTitle>
                  <CardDescription>
                    Tata letak satu kolom siap cetak. Pilih Edit Isi untuk mengubah teks sebelum
                    diunduh.
                  </CardDescription>
                </div>
                <TabsList
                  className={cn(
                    "grid h-auto w-full grid-cols-2 border p-1 sm:inline-flex sm:w-auto",
                    BORDER_CONTRAST,
                  )}
                >
                  <TabsTrigger value="preview" className="min-h-10 py-2 sm:min-h-8 sm:py-1">
                    Pratinjau
                  </TabsTrigger>
                  <TabsTrigger value="edit" className="min-h-10 py-2 sm:min-h-8 sm:py-1">
                    Edit Isi
                  </TabsTrigger>
                </TabsList>
              </CardHeader>
              <CardContent className="p-4 pt-0 sm:p-6 sm:pt-0">
                <TabsContent value="preview" className="mt-0">
                  <HarvardPreviewCanvas cv={cv} />
                </TabsContent>
                <TabsContent value="edit" className="mt-0">
                  <HarvardCvEditor cv={cv} onChange={setCv} />
                </TabsContent>
              </CardContent>
            </Tabs>
          </Card>
        </div>
      )}
    </div>
  );
}

function AiLoadingBanner({ action }: { action: Exclude<BusyAction, null> }) {
  const copy = LOADING_COPY[action];
  return (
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
        <p className="font-medium text-foreground">{copy.title}</p>
        <p className="text-xs text-muted-foreground">{copy.detail}</p>
      </div>
    </div>
  );
}

function AiErrorBanner({
  message,
  hint,
  onDismiss,
}: {
  message: string;
  hint: string;
  onDismiss: () => void;
}) {
  return (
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
          <p className="font-semibold text-[oklch(0.96_0.02_25)]">Proses AI gagal</p>
          <p className="break-words">{message}</p>
          <p className="text-xs text-[oklch(0.86_0.05_25)]">{hint}</p>
        </div>
      </div>
      <button
        type="button"
        aria-label="Tutup pesan galat"
        onClick={onDismiss}
        className="inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-md text-[oklch(0.90_0.04_25)] hover:bg-black/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:h-8 sm:w-8"
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}

function TextField({
  label,
  value,
  disabled,
  onChange,
}: {
  label: string;
  value: string;
  disabled?: boolean;
  onChange: (v: string) => void;
}) {
  const id = useId();
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        disabled={disabled}
        className={cn(FIELD_CONTRAST, "min-h-11 sm:min-h-9")}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}

function ListField({
  label,
  value,
  disabled,
  onChange,
}: {
  label: string;
  value: string[];
  disabled?: boolean;
  onChange: (v: string[]) => void;
}) {
  const id = useId();
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label} (satu per baris)</Label>
      <Textarea
        id={id}
        disabled={disabled}
        className={FIELD_CONTRAST}
        rows={Math.min(10, Math.max(3, value.length + 1))}
        value={value.join("\n")}
        onChange={(e) => onChange(e.target.value.split("\n").filter(Boolean))}
      />
    </div>
  );
}
