import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AlertCircle, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useSession } from "@/hooks/use-session";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { downloadCvPdf } from "@/lib/cv-pdf";
import { downloadCvDocx } from "@/lib/cv-docx";
import { cvLanguageOptions, normalizeHarvardCv, type TailoredCv } from "@/lib/cv-types";
import { cn } from "@/lib/utils";

const BORDER_CONTRAST = "border-[oklch(0.52_0.021_265)]";
const OUTLINE_BTN_CONTRAST = `${BORDER_CONTRAST} bg-background/60 hover:border-accent`;
const MOBILE_TAP_BTN = "min-h-11 sm:min-h-9";

export const Route = createFileRoute("/_authenticated/history")({
  head: () => ({
    meta: [
      { title: "Riwayat CV | TailorCV" },
      { name: "description", content: "Lihat dan unduh ulang semua CV yang pernah Anda hasilkan." },
      { property: "og:title", content: "Riwayat CV | TailorCV" },
      { property: "og:description", content: "Semua CV yang pernah dibuat, siap diunduh ulang." },
    ],
  }),
  component: HistoryPage,
});

function HistoryPage() {
  const { user } = useSession();
  const [downloadingDocxId, setDownloadingDocxId] = useState<string | null>(null);

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["cvs", user?.id],
    enabled: !!user?.id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("generated_cvs")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold sm:text-3xl">Riwayat CV</h1>
        <p className="mt-1 text-sm text-muted-foreground sm:text-base">
          Unduh ulang CV dalam format PDF maupun Word sesuai bahasa dan tata letak yang tersimpan.
        </p>
      </div>

      {isLoading ? (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center gap-3 rounded-lg border border-primary bg-background/80 px-4 py-3 text-sm"
        >
          <Loader2
            className="h-4 w-4 shrink-0 text-primary motion-safe:animate-spin"
            aria-hidden="true"
          />
          <span>Memuat riwayat CV Anda…</span>
        </div>
      ) : isError ? (
        <div
          role="alert"
          aria-live="assertive"
          className="flex items-start gap-3 rounded-lg border border-[oklch(0.63_0.20_25)] bg-[oklch(0.26_0.06_25)] px-4 py-3 text-sm text-[oklch(0.92_0.04_25)]"
        >
          <AlertCircle
            className="mt-0.5 h-4 w-4 shrink-0 text-[oklch(0.84_0.11_25)]"
            aria-hidden="true"
          />
          <div className="min-w-0 space-y-0.5">
            <p className="font-semibold text-[oklch(0.96_0.02_25)]">Gagal memuat riwayat CV</p>
            <p className="break-words">{(error as Error).message}</p>
          </div>
        </div>
      ) : !data?.length ? (
        <Card className={BORDER_CONTRAST}>
          <CardContent className="flex flex-col items-start gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-muted-foreground">
              Belum ada CV yang dibuat. Mulai dengan memasukkan deskripsi lowongan di halaman
              Generate CV.
            </p>
            <Button asChild className={cn(MOBILE_TAP_BTN, "w-full sm:w-auto")}>
              <Link to="/generate">Buat CV pertama</Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {data.map((row) => {
            const rawCv = row.cv as unknown as TailoredCv;
            const norm = normalizeHarvardCv(rawCv);
            const langLabel =
              cvLanguageOptions.find((o) => o.value === norm.language)?.label ??
              norm.language.toUpperCase();
            const formatLabel = norm.format === "paragraph" ? "Paragraph" : "Bullet";
            const slug = (row.job_title || "loker").toLowerCase().replace(/\s+/g, "-");
            const isDocxBusy = downloadingDocxId === row.id;

            return (
              <Card key={row.id} className={BORDER_CONTRAST}>
                <CardContent className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
                  <div className="min-w-0 space-y-1.5">
                    <p className="font-medium break-words">
                      {row.job_title || "Tanpa judul"}
                      {row.job_company ? ` · ${row.job_company}` : ""}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      Match {row.match_score}% · {new Date(row.created_at).toLocaleString("id-ID")}
                    </p>
                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                      <Badge variant="outline" className={BORDER_CONTRAST}>
                        {langLabel}
                      </Badge>
                      <Badge variant="secondary" className={BORDER_CONTRAST}>
                        {formatLabel}
                      </Badge>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2 sm:flex sm:shrink-0">
                    <Button
                      variant="default"
                      className={MOBILE_TAP_BTN}
                      onClick={() => {
                        try {
                          downloadCvPdf(rawCv, `cv-${slug}.pdf`);
                        } catch (e) {
                          toast.error(e instanceof Error ? e.message : "Gagal mengunduh PDF");
                        }
                      }}
                    >
                      Unduh PDF
                    </Button>
                    <Button
                      variant="outline"
                      disabled={isDocxBusy}
                      aria-busy={isDocxBusy}
                      className={cn(OUTLINE_BTN_CONTRAST, MOBILE_TAP_BTN)}
                      onClick={() => {
                        setDownloadingDocxId(row.id);
                        downloadCvDocx(rawCv, `cv-${slug}.docx`)
                          .catch((e) =>
                            toast.error(e instanceof Error ? e.message : "Gagal mengunduh Word"),
                          )
                          .finally(() => setDownloadingDocxId(null));
                      }}
                    >
                      {isDocxBusy && (
                        <Loader2 className="motion-safe:animate-spin" aria-hidden="true" />
                      )}
                      {isDocxBusy ? "Menyiapkan…" : "Unduh Word"}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
