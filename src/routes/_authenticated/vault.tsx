import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useId, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { AlertCircle, Loader2, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useSession } from "@/hooks/use-session";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { VaultImport } from "@/components/vault-import";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/vault")({
  head: () => ({
    meta: [
      { title: "Brankas Data Karier | TailorCV" },
      {
        name: "description",
        content:
          "Simpan profil, pengalaman kerja, pendidikan, skill, sertifikasi, dan proyek Anda di satu tempat.",
      },
      { property: "og:title", content: "Brankas Data Karier | TailorCV" },
      { property: "og:description", content: "Satu tempat untuk seluruh riwayat karier Anda." },
    ],
  }),
  component: VaultPage,
});

type Row = Record<string, string>;

const BORDER_CONTRAST = "border-[oklch(0.52_0.021_265)]";
const FIELD_CONTRAST = `${BORDER_CONTRAST} bg-background/40 focus-visible:ring-2 focus-visible:ring-ring`;
const MOBILE_TAP_BTN = "min-h-11 sm:min-h-9";

function useVaultList(table: string, userId: string) {
  return useQuery({
    queryKey: [table, userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from(table as "work_experiences")
        .select("*")
        .order("created_at", { ascending: true });
      if (error) throw error;
      return (data ?? []) as unknown as Row[];
    },
  });
}

function VaultPage() {
  const { user } = useSession();
  const qc = useQueryClient();
  const userId = user?.id ?? "";

  const work = useVaultList("work_experiences", userId);
  const edu = useVaultList("educations", userId);
  const skills = useVaultList("skills", userId);
  const creds = useVaultList("credentials", userId);

  const remove = useMutation({
    mutationFn: async ({ table, id }: { table: string; id: string }) => {
      const { error } = await supabase
        .from(table as "work_experiences")
        .delete()
        .eq("id", id);
      if (error) throw error;
      return table;
    },
    onSuccess: (table) => {
      qc.invalidateQueries({ queryKey: [table, userId] });
      toast.success("Data dihapus");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const add = useMutation({
    mutationFn: async ({ table, values }: { table: string; values: Row }) => {
      const { error } = await supabase
        .from(table as "work_experiences")
        .insert({ ...values, user_id: userId } as never);
      if (error) throw error;
      return table;
    },
    onSuccess: (table) => {
      qc.invalidateQueries({ queryKey: [table, userId] });
      toast.success("Data ditambahkan");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const deletingId = remove.isPending ? remove.variables?.id : undefined;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold sm:text-3xl">Brankas Data</h1>
        <p className="mt-1 text-sm text-muted-foreground sm:text-base">
          Isi selengkap mungkin. Semua CV yang dihasilkan hanya boleh memakai fakta dari halaman
          ini.
        </p>
      </div>

      <Tabs defaultValue="profile">
        <TabsList
          className={cn(
            "grid h-auto w-full grid-cols-2 gap-1 border p-1 sm:grid-cols-3 lg:inline-flex lg:w-auto",
            BORDER_CONTRAST,
          )}
        >
          <TabsTrigger value="profile" className="min-h-10 py-2 lg:min-h-8 lg:py-1">
            Profil
          </TabsTrigger>
          <TabsTrigger value="work" className="min-h-10 py-2 lg:min-h-8 lg:py-1">
            Pengalaman
          </TabsTrigger>
          <TabsTrigger value="edu" className="min-h-10 py-2 lg:min-h-8 lg:py-1">
            Pendidikan
          </TabsTrigger>
          <TabsTrigger value="skills" className="min-h-10 py-2 lg:min-h-8 lg:py-1">
            Skills
          </TabsTrigger>
          <TabsTrigger value="creds" className="min-h-10 py-2 lg:min-h-8 lg:py-1">
            Sertifikasi & Proyek
          </TabsTrigger>
          <TabsTrigger value="import" className="min-h-10 py-2 lg:min-h-8 lg:py-1">
            Impor Otomatis
          </TabsTrigger>
        </TabsList>

        <TabsContent value="import" className="mt-6">
          <VaultImport userId={userId} />
        </TabsContent>

        <TabsContent value="profile" className="mt-6">
          <ProfileForm userId={userId} />
        </TabsContent>

        <TabsContent value="work" className="mt-6 space-y-4">
          <EntryForm
            title="Tambah pengalaman kerja"
            pending={add.isPending && add.variables?.table === "work_experiences"}
            fields={[
              { key: "company", label: "Perusahaan" },
              { key: "position", label: "Posisi" },
              { key: "start_date", label: "Mulai (mis. Jan 2022)" },
              { key: "end_date", label: "Selesai (atau 'Sekarang')" },
              { key: "description", label: "Deskripsi tugas", area: true },
              { key: "achievements", label: "Poin pencapaian (satu per baris)", area: true },
            ]}
            onSubmit={(values) => add.mutateAsync({ table: "work_experiences", values })}
          />
          <EntryList
            rows={work.data ?? []}
            loading={work.isLoading}
            error={work.isError ? (work.error as Error).message : null}
            emptyMessage="Belum ada pengalaman kerja. Tambahkan lewat formulir di atas atau gunakan tab Impor Otomatis."
            deletingId={deletingId}
            render={(r) => ({
              title: [r["position"], r["company"]].filter(Boolean).join(", ") || "Pengalaman kerja",
              subtitle: [r["start_date"], r["end_date"]].filter(Boolean).join(" - "),
              body: [r["description"], r["achievements"]].filter(Boolean).join("\n"),
            })}
            onDelete={(id) => remove.mutate({ table: "work_experiences", id })}
          />
        </TabsContent>

        <TabsContent value="edu" className="mt-6 space-y-4">
          <EntryForm
            title="Tambah pendidikan"
            pending={add.isPending && add.variables?.table === "educations"}
            fields={[
              { key: "institution", label: "Institusi" },
              { key: "degree", label: "Jenjang (mis. S1)" },
              { key: "field", label: "Jurusan" },
              { key: "start_year", label: "Tahun mulai" },
              { key: "end_year", label: "Tahun selesai" },
              { key: "gpa", label: "IPK" },
              { key: "activities", label: "Kegiatan / organisasi", area: true },
            ]}
            onSubmit={(values) => add.mutateAsync({ table: "educations", values })}
          />
          <EntryList
            rows={edu.data ?? []}
            loading={edu.isLoading}
            error={edu.isError ? (edu.error as Error).message : null}
            emptyMessage="Belum ada data pendidikan. Tambahkan lewat formulir di atas atau gunakan tab Impor Otomatis."
            deletingId={deletingId}
            render={(r) => {
              const degreeField = [r["degree"], r["field"]].filter(Boolean).join(" ");
              const years = [r["start_year"], r["end_year"]].filter(Boolean).join(" - ");
              return {
                title: [degreeField, r["institution"]].filter(Boolean).join(", ") || "Pendidikan",
                subtitle: `${years}${r["gpa"] ? ` · IPK ${r["gpa"]}` : ""}`,
                body: r["activities"] ?? "",
              };
            }}
            onDelete={(id) => remove.mutate({ table: "educations", id })}
          />
        </TabsContent>

        <TabsContent value="skills" className="mt-6 space-y-4">
          <EntryForm
            title="Tambah skill"
            pending={add.isPending && add.variables?.table === "skills"}
            fields={[
              { key: "name", label: "Nama skill" },
              { key: "category", label: "Kategori (hard / soft)", placeholder: "hard" },
              { key: "level", label: "Level (mis. Mahir)" },
            ]}
            onSubmit={(values) => add.mutateAsync({ table: "skills", values })}
          />
          {skills.isLoading ? (
            <StatusNotice loading text="Memuat daftar skill…" />
          ) : skills.isError ? (
            <StatusNotice error={(skills.error as Error).message} />
          ) : (skills.data ?? []).length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Belum ada skill. Tambahkan lewat formulir di atas atau gunakan tab Impor Otomatis.
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {(skills.data ?? []).map((s) => (
                <Badge
                  key={s["id"]}
                  variant="secondary"
                  className={cn("max-w-full gap-1.5 py-1 pl-3 pr-1 text-sm", BORDER_CONTRAST)}
                >
                  <span className="truncate">{s["name"]}</span>
                  {s["level"] ? (
                    <span className="text-muted-foreground">· {s["level"]}</span>
                  ) : null}
                  <button
                    type="button"
                    disabled={deletingId === s["id"]}
                    onClick={() => remove.mutate({ table: "skills", id: s["id"] as string })}
                    aria-label={`Hapus ${s["name"]}`}
                    className="inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded hover:bg-background/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 sm:h-7 sm:w-7"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </Badge>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="creds" className="mt-6 space-y-4">
          <EntryForm
            title="Tambah sertifikasi atau proyek"
            pending={add.isPending && add.variables?.table === "credentials"}
            fields={[
              {
                key: "kind",
                label: "Jenis (certification / project)",
                placeholder: "certification",
              },
              { key: "name", label: "Nama" },
              { key: "description", label: "Deskripsi singkat", area: true },
              { key: "year", label: "Tahun" },
              { key: "link", label: "Tautan (opsional)" },
            ]}
            onSubmit={(values) => add.mutateAsync({ table: "credentials", values })}
          />
          <EntryList
            rows={creds.data ?? []}
            loading={creds.isLoading}
            error={creds.isError ? (creds.error as Error).message : null}
            emptyMessage="Belum ada sertifikasi atau proyek. Tambahkan lewat formulir di atas atau gunakan tab Impor Otomatis."
            deletingId={deletingId}
            render={(r) => ({
              title: r["name"] ?? "",
              subtitle: `${r["kind"]}${r["year"] ? ` · ${r["year"]}` : ""}`,
              body: r["description"] ?? "",
            })}
            onDelete={(id) => remove.mutate({ table: "credentials", id })}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function ProfileForm({ userId }: { userId: string }) {
  const qc = useQueryClient();
  const baseId = useId();
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["profile", userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", userId)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const [form, setForm] = useState<Row>({});
  useEffect(() => {
    if (data) setForm(data as unknown as Row);
  }, [data]);

  const save = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("profiles").upsert({
        id: userId,
        full_name: form["full_name"] ?? "",
        email: form["email"] ?? "",
        phone: form["phone"] ?? "",
        location: form["location"] ?? "",
        linkedin_url: form["linkedin_url"] ?? "",
        portfolio_url: form["portfolio_url"] ?? "",
        summary: form["summary"] ?? "",
      });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["profile", userId] });
      toast.success("Profil tersimpan");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const field = (key: string, label: string) => {
    const id = `${baseId}-${key}`;
    return (
      <div className="space-y-2">
        <Label htmlFor={id}>{label}</Label>
        <Input
          id={id}
          disabled={isLoading || save.isPending}
          className={cn(FIELD_CONTRAST, "min-h-11 sm:min-h-9")}
          value={form[key] ?? ""}
          onChange={(e) => setForm({ ...form, [key]: e.target.value })}
        />
      </div>
    );
  };

  const summaryId = `${baseId}-summary`;

  return (
    <Card className={BORDER_CONTRAST}>
      <CardHeader className="p-4 pb-2 sm:p-6 sm:pb-4">
        <CardTitle className="text-lg">Data pribadi</CardTitle>
        <CardDescription>Dipakai di bagian kepala CV Anda.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4 p-4 pt-2 sm:p-6 sm:pt-0">
        {isLoading && <StatusNotice loading text="Memuat data profil…" />}
        {isError && <StatusNotice error={(error as Error).message} />}
        {save.isError && <StatusNotice error={(save.error as Error).message} />}

        <div className="grid gap-4 sm:grid-cols-2">
          {field("full_name", "Nama lengkap")}
          {field("email", "Email")}
          {field("phone", "Nomor telepon")}
          {field("location", "Lokasi")}
          {field("linkedin_url", "LinkedIn")}
          {field("portfolio_url", "Portofolio")}
        </div>
        <div className="space-y-2">
          <Label htmlFor={summaryId}>Ringkasan profil</Label>
          <Textarea
            id={summaryId}
            rows={4}
            disabled={isLoading || save.isPending}
            className={FIELD_CONTRAST}
            value={form["summary"] ?? ""}
            onChange={(e) => setForm({ ...form, summary: e.target.value })}
          />
        </div>
        <Button
          onClick={() => save.mutate()}
          disabled={isLoading || save.isPending}
          aria-busy={save.isPending}
          className={cn(MOBILE_TAP_BTN, "w-full sm:w-auto")}
        >
          {save.isPending && <Loader2 className="motion-safe:animate-spin" aria-hidden="true" />}
          {save.isPending ? "Menyimpan…" : "Simpan profil"}
        </Button>
      </CardContent>
    </Card>
  );
}

type Field = { key: string; label: string; area?: boolean; placeholder?: string };

function EntryForm({
  title,
  fields,
  pending,
  onSubmit,
}: {
  title: string;
  fields: Field[];
  pending?: boolean;
  onSubmit: (values: Row) => Promise<unknown>;
}) {
  const [values, setValues] = useState<Row>({});
  const baseId = useId();
  return (
    <Card className={BORDER_CONTRAST}>
      <CardHeader className="p-4 pb-2 sm:p-6 sm:pb-4">
        <CardTitle className="text-lg">{title}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4 p-4 pt-2 sm:p-6 sm:pt-0">
        <div className="grid gap-4 sm:grid-cols-2">
          {fields.map((f) => {
            const id = `${baseId}-${f.key}`;
            return (
              <div key={f.key} className={f.area ? "space-y-2 sm:col-span-2" : "space-y-2"}>
                <Label htmlFor={id}>{f.label}</Label>
                {f.area ? (
                  <Textarea
                    id={id}
                    rows={3}
                    disabled={pending}
                    className={FIELD_CONTRAST}
                    value={values[f.key] ?? ""}
                    onChange={(e) => setValues({ ...values, [f.key]: e.target.value })}
                  />
                ) : (
                  <Input
                    id={id}
                    disabled={pending}
                    className={cn(FIELD_CONTRAST, "min-h-11 sm:min-h-9")}
                    placeholder={f.placeholder}
                    value={values[f.key] ?? ""}
                    onChange={(e) => setValues({ ...values, [f.key]: e.target.value })}
                  />
                )}
              </div>
            );
          })}
        </div>
        <Button
          disabled={pending}
          aria-busy={pending}
          className={cn(MOBILE_TAP_BTN, "w-full sm:w-auto")}
          onClick={() => {
            void onSubmit(values)
              .then(() => setValues({}))
              .catch(() => {});
          }}
        >
          {pending && <Loader2 className="motion-safe:animate-spin" aria-hidden="true" />}
          {pending ? "Menambahkan…" : "Tambahkan"}
        </Button>
      </CardContent>
    </Card>
  );
}

function EntryList({
  rows,
  loading,
  error,
  emptyMessage,
  deletingId,
  render,
  onDelete,
}: {
  rows: Row[];
  loading: boolean;
  error: string | null;
  emptyMessage: string;
  deletingId?: string | undefined;
  render: (r: Row) => { title: string; subtitle: string; body: string };
  onDelete: (id: string) => void;
}) {
  if (loading) return <StatusNotice loading text="Memuat data brankas…" />;
  if (error) return <StatusNotice error={error} />;
  if (!rows.length) return <p className="text-sm text-muted-foreground">{emptyMessage}</p>;
  return (
    <div className="space-y-3">
      {rows.map((r) => {
        const view = render(r);
        const id = r["id"] as string;
        return (
          <Card key={id} className={BORDER_CONTRAST}>
            <CardContent className="flex items-start justify-between gap-3 p-4 sm:gap-4 sm:p-5">
              <div className="min-w-0">
                <p className="font-medium break-words">{view.title}</p>
                <p className="text-sm text-muted-foreground">{view.subtitle}</p>
                {view.body ? (
                  <p className="mt-2 whitespace-pre-line break-words text-sm text-muted-foreground">
                    {view.body}
                  </p>
                ) : null}
              </div>
              <Button
                variant="ghost"
                size="icon"
                disabled={deletingId === id}
                aria-label={`Hapus ${view.title}`}
                className="h-11 w-11 shrink-0 sm:h-9 sm:w-9"
                onClick={() => onDelete(id)}
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </Button>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}

function StatusNotice({
  loading,
  text,
  error,
}: {
  loading?: boolean;
  text?: string;
  error?: string;
}) {
  if (loading) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="flex items-center gap-3 rounded-lg border border-primary bg-background/80 px-4 py-3 text-sm"
      >
        <Loader2
          className="h-4 w-4 shrink-0 text-primary motion-safe:animate-spin"
          aria-hidden="true"
        />
        <span className="text-foreground">{text}</span>
      </div>
    );
  }
  if (error) {
    return (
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
          <p className="font-semibold text-[oklch(0.96_0.02_25)]">
            Gagal memuat atau menyimpan data
          </p>
          <p className="break-words">{error}</p>
        </div>
      </div>
    );
  }
  return null;
}
