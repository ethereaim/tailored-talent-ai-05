import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "TailorCV | CV ATS untuk Tiap Lowongan" },
      {
        name: "description",
        content:
          "Simpan riwayat karier sekali, lalu susun CV ATS yang disesuaikan dengan lowongan dari teks, link, atau poster.",
      },
      { property: "og:title", content: "TailorCV | CV ATS untuk Tiap Lowongan" },
      {
        property: "og:description",
        content: "Susun CV yang relevan dengan tiap lowongan dari data karier Anda sendiri.",
      },
    ],
  }),
  component: Landing,
});

const steps = [
  {
    n: "01",
    t: "Isi Brankas Data",
    d: "Catat pengalaman kerja, pendidikan, skill, dan sertifikasi Anda satu kali.",
  },
  {
    n: "02",
    t: "Masukkan Loker",
    d: "Tempel teks, salin link, atau unggah gambar poster lowongan.",
  },
  {
    n: "03",
    t: "Lihat Match Score",
    d: "Periksa perkiraan skor kecocokan serta daftar skill yang belum terpenuhi.",
  },
  {
    n: "04",
    t: "Unduh PDF atau Word",
    d: "Ekspor CV dengan teks yang bisa diseleksi, font standar, dan tata letak bersih untuk ATS.",
  },
];

function Landing() {
  return (
    <div className="surface-grid min-h-screen">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-4 py-5">
        <Link
          to="/"
          className="font-display text-lg font-semibold rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Tailor<span className="text-ember">CV</span>
        </Link>
        <Link to="/auth">
          <Button
            variant="secondary"
            size="sm"
            className="min-h-11 px-4 border border-[oklch(0.52_0.021_265)] sm:min-h-9"
          >
            Masuk
          </Button>
        </Link>
      </header>

      <main>
        <section className="mx-auto max-w-3xl px-4 pb-14 pt-12 text-center sm:pb-16 sm:pt-16">
          <h1 className="text-4xl font-semibold leading-tight sm:text-6xl">
            Buat CV ATS yang <span className="text-ember">sesuai dengan tiap lowongan</span>
          </h1>
          <p className="mx-auto mt-6 max-w-xl text-base text-muted-foreground sm:text-lg">
            Simpan riwayat karier Anda satu kali. Saat melamar, masukkan deskripsi lowongan lewat
            teks, link, atau foto poster untuk menyusun CV yang menonjolkan pengalaman paling
            relevan tanpa mengarang fakta.
          </p>
          <div className="mt-9 flex flex-col justify-center gap-3 sm:flex-row">
            <Link to="/auth" className="w-full sm:w-auto">
              <Button size="lg" className="min-h-11 w-full shadow-glow sm:w-auto">
                Buat akun
              </Button>
            </Link>
            <Link to="/generate" className="w-full sm:w-auto">
              <Button
                size="lg"
                variant="outline"
                className="min-h-11 w-full border-[oklch(0.52_0.021_265)] bg-background/60 sm:w-auto"
              >
                Buka generator CV
              </Button>
            </Link>
          </div>
        </section>

        <section
          aria-label="Alur penggunaan TailorCV"
          className="mx-auto grid max-w-6xl gap-4 px-4 pb-24 sm:grid-cols-2 lg:grid-cols-4"
        >
          {steps.map((s) => (
            <Card key={s.n} className="border-[oklch(0.52_0.021_265)] shadow-panel">
              <CardContent className="p-6">
                <span className="font-display text-sm text-primary">{s.n}</span>
                <h2 className="mt-3 text-lg font-semibold">{s.t}</h2>
                <p className="mt-2 text-sm text-muted-foreground">{s.d}</p>
              </CardContent>
            </Card>
          ))}
        </section>
      </main>
    </div>
  );
}
