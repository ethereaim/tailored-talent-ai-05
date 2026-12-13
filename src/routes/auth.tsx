import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { AlertCircle, ArrowLeft, Loader2, MailCheck } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useSession } from "@/hooks/use-session";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Masuk | TailorCV" },
      {
        name: "description",
        content: "Masuk atau buat akun untuk menyimpan brankas data karier dan menyusun CV ATS.",
      },
      { property: "og:title", content: "Masuk | TailorCV" },
      { property: "og:description", content: "Masuk untuk menyusun CV sesuai lowongan kerja." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

const BORDER_CONTRAST = "border-[oklch(0.52_0.021_265)]";
const FIELD_CONTRAST = `${BORDER_CONTRAST} bg-background/40 min-h-11 sm:min-h-10 focus-visible:ring-2 focus-visible:ring-ring`;

function friendlyError(message: string): string {
  const m = message.toLowerCase();
  if (m.includes("weak") || m.includes("pwned") || m.includes("easy to guess"))
    return "Kata sandi terlalu mudah ditebak. Gunakan minimal 8 karakter dengan kombinasi huruf, angka, dan simbol.";
  if (m.includes("invalid login credentials"))
    return "Email atau kata sandi salah. Jika dulu Anda mendaftar lewat Google, masuklah dengan tombol Google.";
  if (m.includes("already registered") || m.includes("user already"))
    return "Email ini sudah terdaftar. Silakan masuk, atau gunakan tombol Google.";
  if (m.includes("email not confirmed"))
    return "Email belum dikonfirmasi. Cek kotak masuk Anda dan klik tautan konfirmasi.";
  if (m.includes("rate limit") || m.includes("too many"))
    return "Terlalu banyak percobaan. Coba lagi beberapa menit lagi.";
  if (m.includes("password should be at least")) return "Kata sandi minimal 8 karakter.";
  return message;
}

function AuthPage() {
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [checkEmail, setCheckEmail] = useState(false);
  const navigate = useNavigate();
  const { session } = useSession();

  useEffect(() => {
    if (session) navigate({ to: "/vault" });
  }, [session, navigate]);

  useEffect(() => {
    setError(null);
    setCheckEmail(false);
  }, [mode]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      if (mode === "signup") {
        if (password.length < 8) {
          setError("Kata sandi minimal 8 karakter.");
          return;
        }
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: window.location.origin,
            data: { full_name: name },
          },
        });
        if (error) throw error;
        // Akun sudah ada sebelumnya: Supabase mengembalikan user tanpa identities.
        if (data.user && data.user.identities && data.user.identities.length === 0) {
          setError("Email ini sudah terdaftar. Silakan masuk, atau gunakan tombol Google.");
          setMode("login");
          return;
        }
        if (!data.session) {
          setCheckEmail(true);
          toast.success("Cek email Anda untuk mengonfirmasi akun.");
          return;
        }
        toast.success("Akun dibuat. Silakan lanjut isi brankas data.");
        navigate({ to: "/vault", replace: true });
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        if (!data.session) throw new Error("Sesi masuk tidak berhasil dibuat. Silakan coba lagi.");
        navigate({ to: "/vault", replace: true });
      }
    } catch (err) {
      const msg = friendlyError(err instanceof Error ? err.message : "Gagal memproses");
      setError(msg);
      toast.error(msg);
    } finally {
      setBusy(false);
    }
  };

  const forgot = async () => {
    if (!email) {
      setError("Isi email Anda dulu, lalu klik lupa kata sandi.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (error) throw error;
      toast.success("Tautan atur ulang kata sandi sudah dikirim ke email Anda.");
    } catch (err) {
      const msg = friendlyError(err instanceof Error ? err.message : "Gagal mengirim tautan");
      setError(msg);
      toast.error(msg);
    } finally {
      setBusy(false);
    }
  };

  const google = async () => {
    setBusy(true);
    setError(null);
    try {
      const result = await lovable.auth.signInWithOAuth("google", {
        redirect_uri: `${window.location.origin}/auth`,
        extraParams: { prompt: "select_account" },
      });
      if (result.error) {
        throw result.error;
      }
      if (result.redirected) return;

      const { data, error: userError } = await supabase.auth.getUser();
      if (userError || !data.user) {
        throw userError ?? new Error("Sesi Google belum tersedia.");
      }
      navigate({ to: "/vault", replace: true });
    } catch (err) {
      const msg = friendlyError(err instanceof Error ? err.message : "Gagal masuk dengan Google");
      setError(msg);
      toast.error(msg);
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="surface-grid flex min-h-screen items-center justify-center px-4 py-12 sm:py-16">
      <div className="w-full max-w-md">
        <Link
          to="/"
          className="mb-4 inline-flex min-h-11 items-center gap-1.5 rounded-md px-2 text-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:mb-6 sm:min-h-9"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Kembali ke beranda
        </Link>
        <Card className={`${BORDER_CONTRAST} shadow-panel`}>
          <CardHeader className="p-5 pb-3 sm:p-6 sm:pb-4">
            <CardTitle className="text-2xl">{mode === "login" ? "Masuk" : "Buat akun"}</CardTitle>
            <CardDescription>
              {mode === "login"
                ? "Masuk untuk membuka brankas data karier dan menyusun CV sesuai lowongan."
                : "Buat akun untuk menyimpan riwayat karier Anda dan menyusun CV ATS."}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 p-5 pt-2 sm:p-6 sm:pt-0">
            {error && (
              <div
                role="alert"
                aria-live="assertive"
                className="flex items-start gap-2.5 rounded-md border border-[oklch(0.63_0.20_25)] bg-[oklch(0.26_0.06_25)] px-3.5 py-2.5 text-sm text-[oklch(0.92_0.04_25)]"
              >
                <AlertCircle
                  className="mt-0.5 h-4 w-4 shrink-0 text-[oklch(0.84_0.11_25)]"
                  aria-hidden="true"
                />
                <p className="min-w-0 break-words">{error}</p>
              </div>
            )}
            {checkEmail && (
              <div
                role="status"
                aria-live="polite"
                className={`flex items-start gap-2.5 rounded-md border bg-background/60 px-3.5 py-2.5 text-sm text-foreground ${BORDER_CONTRAST}`}
              >
                <MailCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                <p className="min-w-0 break-words">
                  Tautan konfirmasi sudah dikirim ke {email}. Buka email tersebut untuk mengaktifkan
                  akun.
                </p>
              </div>
            )}
            <Button
              variant="secondary"
              className={`min-h-11 w-full border sm:min-h-10 ${BORDER_CONTRAST}`}
              onClick={google}
              type="button"
              disabled={busy}
              aria-busy={busy}
            >
              {busy ? (
                <>
                  <Loader2 className="motion-safe:animate-spin" aria-hidden="true" />
                  Menghubungkan…
                </>
              ) : (
                "Lanjut dengan Google"
              )}
            </Button>
            <div className="flex items-center gap-3 text-xs text-muted-foreground">
              <span className="h-px flex-1 bg-[oklch(0.45_0.021_265)]" /> atau{" "}
              <span className="h-px flex-1 bg-[oklch(0.45_0.021_265)]" />
            </div>
            <form onSubmit={submit} className="space-y-4">
              {mode === "signup" && (
                <div className="space-y-2">
                  <Label htmlFor="name">Nama lengkap</Label>
                  <Input
                    id="name"
                    autoComplete="name"
                    disabled={busy}
                    className={FIELD_CONTRAST}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                  />
                </div>
              )}
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  autoComplete="email"
                  disabled={busy}
                  className={FIELD_CONTRAST}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="password">Kata sandi</Label>
                <Input
                  id="password"
                  type="password"
                  autoComplete={mode === "login" ? "current-password" : "new-password"}
                  disabled={busy}
                  className={FIELD_CONTRAST}
                  value={password}
                  minLength={mode === "signup" ? 8 : undefined}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>
              <Button
                type="submit"
                className="min-h-11 w-full shadow-glow sm:min-h-10"
                disabled={busy}
                aria-busy={busy}
              >
                {busy && <Loader2 className="motion-safe:animate-spin" aria-hidden="true" />}
                {busy ? "Memproses…" : mode === "login" ? "Masuk" : "Daftar"}
              </Button>
            </form>
            <div className="space-y-1 pt-1">
              {mode === "login" && (
                <button
                  type="button"
                  className="min-h-11 w-full cursor-pointer rounded-md px-2 text-center text-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 sm:min-h-9"
                  onClick={forgot}
                  disabled={busy}
                >
                  Lupa kata sandi?
                </button>
              )}
              <button
                type="button"
                disabled={busy}
                className="min-h-11 w-full cursor-pointer rounded-md px-2 text-center text-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 sm:min-h-9"
                onClick={() => setMode(mode === "login" ? "signup" : "login")}
              >
                {mode === "login" ? "Belum punya akun? Daftar" : "Sudah punya akun? Masuk"}
              </button>
            </div>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
