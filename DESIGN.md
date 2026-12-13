# DESIGN.md — TailorCV ("Ink & Ember")

Dokumen ini mendokumentasikan sistem desain aktual TailorCV berdasarkan `src/styles.css`, `src/routes/__root.tsx`, `src/routes/index.tsx`, `src/routes/_authenticated/route.tsx`, `src/routes/_authenticated/generate.tsx`, serta primitif UI di `src/components/ui/`. Gunakan dokumen ini sebagai acuan arah visual saat menjalankan `/antislop`.

---

## 1. Identitas, Mood & Dial

- **Nama Tema:** Ink & Ember
- **Karakter Visual:** Ruang kerja karier editorial yang gelap, fokus, dan hangat — menggabungkan permukaan tinta gelap (*deep ink*) dengan aksen bara oranye-kuning hangat (*ember/amber*) untuk mengarahkan fokus ke aksi utama dan indikator skor.
- **Dial:** `ENERGY 2 / RHYTHM 2 / MOTION 1`
  - **ENERGY 2 (Balanced):** Tipografi display tegas (`Sora`), satu aksen hangat yang menonjol, dan kontras tinggi tanpa dekorasi berlebihan.
  - **RHYTHM 2 (Balanced):** Struktur teratur (`max-w-6xl`, kartu `space-y-6`) dengan variasi komposisi nyata antar-bagian (hero terpusat -> grid 4 langkah pada landing; alur 3 langkah -> panel asimetris `320px_1fr` pada hasil `/generate`).
  - **MOTION 1 (Calm):** Transisi state halus (`transition-colors`, `transition-all` pada tombol, tab, dan progress bar) tanpa animasi mengambang atau *scroll-jacking*.

---

## 2. Palet Warna (OKLCH Tokens)

Seluruh warna didefinisikan di `:root` pada `src/styles.css` menggunakan ruang warna `oklch`. Tema aktif saat ini adalah dark-first (`.dark` menyamakan `--background` dan `--foreground`).

### Warna Permukaan & Teks (Neutral Ink Base)

| Token | Nilai OKLCH | Peran & Penggunaan |
|---|---|---|
| `--background` | `oklch(0.17 0.017 265)` | Kanvas utama aplikasi (biru-arang sangat gelap / *deep ink*). |
| `--foreground` | `oklch(0.96 0.006 260)` | Warna teks utama (putih hangat berbias dingin halus, kontras tinggi). |
| `--card` / `--popover` | `oklch(0.215 0.019 265)` | Permukaan kartu, panel pratinjau, dan popover di atas kanvas. |
| `--card-foreground` / `--popover-foreground` | `oklch(0.96 0.006 260)` | Teks utama di dalam kartu dan popover. |
| `--secondary` | `oklch(0.27 0.022 265)` | Permukaan tombol sekunder, item navigasi aktif, dan chip badge referensi. |
| `--secondary-foreground` | `oklch(0.95 0.006 260)` | Teks di atas permukaan `--secondary`. |
| `--muted` | `oklch(0.25 0.02 265)` | Latar kontainer `TabsList` dan permukaan teredam. |
| `--muted-foreground` | `oklch(0.72 0.017 262)` | Teks deskripsi, label bantu, placeholder, dan metadata sekunder. |
| `--border` | `oklch(0.32 0.021 265)` | Garis tepi default (`* { border-color: var(--color-border); }`), pemisah header, dan kotak panel. |
| `--input` | `oklch(0.3 0.021 265)` | Border khusus komponen `Input` dan `Textarea`. |
| `--sidebar` | `oklch(0.2 0.018 265)` | Permukaan sidebar (tersedia di token tema). |

### Warna Aksen & Semantik (Ember & Status)

| Token | Nilai OKLCH | Peran & Penggunaan |
|---|---|---|
| `--primary` | `oklch(0.79 0.155 70)` | **Aksen utama (Amber/Oranye Hangat):** tombol CTA utama, nomor langkah (`01`–`04`), indikator `Progress`, border fokus poster (`focus:border-primary`), dan ring fokus. |
| `--primary-foreground` | `oklch(0.2 0.03 60)` | Teks gelap hangat di atas tombol/badge `--primary` untuk menjaga keterbacaan kontras tinggi. |
| `--ring` | `oklch(0.79 0.155 70)` | Cincin fokus aksesibilitas (`focus-visible:ring-ring`). |
| `--accent` | `oklch(0.72 0.11 195)` | Aksen sekunder cyan-teal (dipakai untuk state hover tombol `outline` & `ghost` serta `--chart-2`). |
| `--accent-foreground` | `oklch(0.18 0.03 200)` | Teks gelap di atas permukaan `--accent`. |
| `--success` | `oklch(0.72 0.14 155)` | Token status sukses (hijau zamrud). |
| `--success-foreground` | `oklch(0.18 0.03 155)` | Teks di atas `--success`. |
| `--destructive` | `oklch(0.63 0.2 25)` | Token status galat / aksi destruktif (merah karang). |
| `--destructive-foreground` | `oklch(0.98 0.005 260)` | Teks di atas `--destructive`. |
| `--chart-1` s.d. `--chart-5` | `70`, `195`, `155`, `20`, `300` | Palet visualisasi data (diawali amber & teal). |

### Utilitas Atmosfer & Gradien Khusus (`src/styles.css`)

- **`surface-grid`:**
  ```css
  background-image:
    linear-gradient(oklch(1 0 0 / 0.03) 1px, transparent 1px),
    linear-gradient(90deg, oklch(1 0 0 / 0.03) 1px, transparent 1px);
  background-size: 42px 42px;
  ```
  Digunakan pada kontainer halaman publik (`src/routes/index.tsx`), bukan pada seluruh halaman form agar area input dan pratinjau CV tetap bersih.
- **`text-ember`:**
  ```css
  background-image: linear-gradient(100deg, var(--primary), oklch(0.85 0.11 45));
  background-clip: text;
  color: transparent;
  ```
  Gradasi oranye-kuning hangat menuju koral-terang; dibatasi hanya untuk sorotan kunci: bagian `CV` pada wordmark `TailorCV`, frasa kunci headline hero (`menyesuaikan diri`), dan angka persentase `Match Score` (`text-4xl text-ember`).
- **`shadow-glow`:** `0 24px 70px -30px oklch(0.79 0.155 70 / 0.55)` — pendar amber lembut yang dibatasi maksimal pada CTA utama per layar (tombol `"Mulai gratis"` di landing dan tombol `"Unduh PDF"` di hasil `/generate`).
- **`shadow-panel`:** `0 20px 60px -35px oklch(0 0 0 / 0.9)` — bayangan gelap dalam untuk mengangkat kartu langkah di atas `surface-grid`.

---

## 3. Tipografi

Font dimuat melalui Google Fonts di `src/routes/__root.tsx`:

- **Display (`--font-display`):** `"Sora", ui-sans-serif, system-ui, sans-serif` (weights: `500`, `600`, `700`)
  - Diterapkan otomatis pada `h1`, `h2`, `h3` dengan `letter-spacing: -0.02em`.
  - Juga dipakai eksplisit (`font-display`) pada wordmark `TailorCV`, nomor langkah `01`–`04`, dan angka `Match Score`.
- **Body & UI (`--font-sans`):** `"Manrope", ui-sans-serif, system-ui, sans-serif` (weights: `400`, `500`, `600`)
  - Diterapkan sebagai font default `body` untuk seluruh paragraf, label, input, tombol, dan teks CV pratinjau.

### Skala Tipografi Aktual

| Elemen | Kelas / Gaya | Contoh Penggunaan |
|---|---|---|
| Hero H1 (`index.tsx`) | `text-4xl font-semibold leading-tight sm:text-6xl` | Headline utama landing page. |
| Page H1 (`generate.tsx`) | `text-3xl font-semibold` | Judul halaman workspace (`Generate CV`). |
| Hero Subtitle | `text-base text-muted-foreground sm:text-lg` | Penjelasan ringkas di bawah hero H1. |
| Card / Section Title | `text-lg font-semibold` (`CardTitle`) | Judul kartu langkah, `Match Score`, `Pratinjau CV`. |
| Metric Angka | `font-display text-4xl text-ember` | Persentase kecocokan (`80%`). |
| Brand Wordmark | `font-display text-lg font-semibold tracking-tight` | `Tailor<span className="text-ember">CV</span>`. |
| Body / Nav / Form | `text-sm` atau default `16px`/`sm:text-sm` | Navigasi, paragraf kartu, isi textarea/input. |
| Caption / Helper | `text-xs text-muted-foreground` | Catatan bantu di bawah input URL dan unggah referensi. |

---

## 4. Radius, Layout & Spasial

- **Sistem Radius (`--radius: 0.75rem` / `12px`):**
  - `--radius-sm`: `calc(var(--radius) - 4px)` (`8px`)
  - `--radius-md`: `calc(var(--radius) - 2px)` (`10px`)
  - `--radius-lg`: `var(--radius)` (`12px`)
  - `--radius-xl`: `calc(var(--radius) + 4px)` (`16px`)
  - Penerapan berjenjang: `rounded-xl` untuk `Card`, `rounded-lg` untuk `TabsList`, dropzone, dan sub-panel (`border p-4`), `rounded-md` untuk `Button`, `Input`, `Textarea`, `TabsTrigger`, `Badge`, dan `rounded-full` hanya untuk pill info (`index.tsx`) dan track `Progress`.
- **Kontainer & Grid Halaman:**
  - Lebar maksimum konten seragam: `max-w-6xl mx-auto px-4`.
  - **Landing (`index.tsx`):** Header sederhana (`py-5`), hero terpusat (`max-w-3xl pb-16 pt-16`), lalu grid 4 kolom responsif (`grid gap-4 sm:grid-cols-2 lg:grid-cols-4 pb-24`).
  - **Layout Terautentikasi (`_authenticated/route.tsx`):** Header lengket (`sticky top-0 z-20 border-b border-border bg-background/85 backdrop-blur`) satu elemen kaca saja, `main` dengan `py-8`.
  - **Workspace `/generate` (`generate.tsx`):** Kontainer vertikal `space-y-6` dengan alur bertahap (`input` -> `confirm` -> `result`):
    - Step `input`: 1 `Card` penuh dengan 3 tab (`Teks`, `Link`, `Poster`).
    - Step `confirm`: grid 2 kolom untuk metadata pekerjaan (`grid gap-4 sm:grid-cols-2`), daftar bullet per baris, dan sub-panel berborder (`rounded-lg border p-4`) untuk preferensi bahasa, referensi CV, dan catatan gaya.
    - Step `result`: grid asimetris 2 kolom pada desktop (`grid gap-6 lg:grid-cols-[320px_1fr]`) — kolom kiri `320px` untuk `Match Score` + tombol unduh (`grid-cols-2 gap-2`), kolom kanan `1fr` untuk pratinjau CV yang dapat diedit langsung (mendukung `dir={language === "ar" ? "rtl" : "ltr"}`).

---

## 5. Gaya Komponen Utama (`src/components/ui/`)

1. **Button (`button.tsx`):**
   - Base: `h-9 px-4 py-2 rounded-md text-sm font-medium cursor-pointer focus-visible:ring-1 focus-visible:ring-ring`.
   - `default`: `bg-primary text-primary-foreground shadow hover:bg-primary/90` — tombol aksi utama (amber solid).
   - `secondary`: `bg-secondary text-secondary-foreground shadow-sm hover:bg-secondary/80` — tombol masuk/sekunder.
   - `outline`: `border border-input bg-background shadow-sm hover:bg-accent hover:text-accent-foreground` — tombol pilihan bahasa tidak aktif, tempel clipboard, pilih file, unduh Word.
   - `ghost`: `hover:bg-accent hover:text-accent-foreground` — navigasi kembali/reset/keluar.
2. **Card (`card.tsx`):**
   - `rounded-xl border bg-card text-card-foreground shadow`. Di `generate.tsx`, dipakai polos (`border bg-card`) tanpa glow agar fokus tetap pada CTA dan skor; di `index.tsx` ditambah `shadow-panel`.
3. **Tabs (`tabs.tsx`):**
   - `TabsList`: `h-9 rounded-lg bg-muted p-1 text-muted-foreground`.
   - `TabsTrigger`: `rounded-md px-3 py-1 text-sm font-medium`, aktif memakai `bg-background text-foreground shadow`.
4. **Input & Textarea (`input.tsx`, `textarea.tsx`):**
   - `border border-input bg-transparent rounded-md shadow-sm`, teks placeholder `text-muted-foreground`, fokus `ring-1 ring-ring`.
5. **Dropzone / Paste Area Poster (`generate.tsx`):**
   - `min-h-40 rounded-lg border-2 border-dashed p-6 text-center outline-none focus:border-primary`, mendukung seret-lepas (*drag & drop*) dan `Ctrl+V` / `⌘+V`.
6. **Badge & Progress (`badge.tsx`, `progress.tsx`):**
   - `Badge`: `rounded-md border px-2.5 py-0.5 text-xs font-semibold`; varian `secondary` dipakai untuk chip file referensi dengan tombol hapus (`×`), varian `outline` dipakai untuk daftar `missing_skills`.
   - `Progress`: `h-2 rounded-full bg-primary/20` dengan indikator `bg-primary` (tanpa glow berlebih).

---

## 6. Rasional Keputusan Desain (Acuan Purpose-Gate `/antislop`)

- **Mengapa Dark Mode (`oklch(0.17 0.017 265)`):** TailorCV adalah alat kerja penyuntingan CV & analisis lowongan yang dipakai berulang kali; latar gelap berbias biru-arang mengurangi silau layar sambil menonjolkan pratinjau struktur CV dan skor kecocokan.
- **Mengapa `surface-grid` hanya di Landing:** Garis kisi `42px` (3% opasitas) memberi konteks presisi dokumen/ATS di halaman depan, namun sengaja dilepas di halaman kerja (`_authenticated/*`) agar tidak mengganggu keterbacaan formulir dan teks CV.
- **Mengapa Aksen Amber/Ember (`oklch(0.79 0.155 70)`):** Warna hangat memisahkan aksi produktif (`Buat CV tailored`, `Unduh PDF`, `Match Score`) dari warna dingin standar alat AI (ungu/biru neon) serta menjaga konsistensi maksimal 1 aksen utama + 1 aksen sekunder fungsional.
- **Mengapa `shadow-glow` & `text-ember` Dibatasi:** Hanya diterapkan pada 1 CTA utama per tampilan dan angka/kata sorotan agar tetap berfungsi sebagai penanda hierarki, bukan dekorasi merata.
- **Mengapa `Sora` + `Manrope`:** `Sora` memberi ketegasan geometris pada judul, nomor langkah `01`–`04`, dan metrik `Match Score`, sementara `Manrope` menjaga kenyamanan baca pada formulir panjang dan pratinjau bullet CV.
- **Mengapa 1 Elemen `backdrop-blur`:** Hanya header terautentikasi (`bg-background/85 backdrop-blur`) yang memakai efek tembus pandang agar konten scroll di bawahnya tetap terasa berlapis tanpa membuat seluruh kartu menjadi kaca.
