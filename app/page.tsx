"use client";

import { Spinner } from "@/components/ui/spinner";
import { login } from "@/hooks/actions";
import React, { useEffect, useState } from "react";
import { toast } from "sonner";

const Page = () => {
  const [user, setUser] = useState({
    email: "",
    password: "",
  });
  const [loading, setLoading] = useState(false);

  const [currentYear, setCurrentYear] = useState<number | null>(null);

  useEffect(() => {
    setCurrentYear(new Date().getFullYear());
  }, []);
  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setUser((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e: React.SubmitEvent) => {
    e.preventDefault();
    if (!user.email || !user.password) {
      toast.error("Missing Credentials");
      return;
    }
    setLoading(true);
    try {
      const data = await login(user.email, user.password);
      if (data.success) {
        toast.success(data.message);
        window.location.href = data.redirect;
      } else {
        toast.error(data.message);
      }
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-background text-foreground lg:grid lg:grid-cols-[1.02fr_0.98fr]">
      <section className="relative hidden min-h-screen overflow-hidden bg-slate-950 text-white lg:flex lg:flex-col lg:justify-between lg:px-14 lg:py-12 xl:px-20">
        <div className="absolute inset-0 opacity-30" aria-hidden="true">
          <div className="absolute -right-32 top-20 h-96 w-96 rounded-full border border-blue-300/30" />
          <div className="absolute -right-16 top-36 h-64 w-64 rounded-full border border-blue-300/30" />
          <div className="absolute bottom-0 left-0 h-72 w-full bg-linear-to-t from-blue-950/70 to-transparent" />
          <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.035)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.035)_1px,transparent_1px)] bg-size-[48px_48px]" />
        </div>

        <div className="relative z-10 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary text-sm font-bold tracking-wide text-primary-foreground shadow-lg shadow-blue-950/30">
            SZ
          </div>
          <div>
            <p className="text-sm font-semibold tracking-[0.18em]">
              SZKC INDUSTRY
            </p>
            <p className="mt-0.5 text-xs text-slate-400">
              Enterprise Operations Portal
            </p>
          </div>
        </div>

        <div className="relative z-10 max-w-xl pb-10">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/6 px-3.5 py-2 text-xs font-medium text-slate-300">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />A
            clearer view of your operations
          </div>
          <h1 className="max-w-lg text-4xl font-semibold leading-[1.12] tracking-tight xl:text-5xl">
            One workspace.
            <br />
            <span className="text-blue-300">Every organization.</span>
          </h1>
          <p className="mt-6 max-w-md text-base leading-7 text-slate-400">
            Access the tools, teams, and operational information that keep your
            business moving forward.
          </p>
          <div className="mt-12 flex items-center gap-8 border-t border-white/10 pt-6 text-xs text-slate-400">
            <span className="flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-blue-400" />
              Built for business
            </span>
            <span className="flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-blue-400" />
              Designed for clarity
            </span>
          </div>
        </div>

        <div className="relative z-10 flex items-center justify-between border-t border-white/10 pt-5 text-xs text-slate-500">
          <span>
            © 2025
            {currentYear !== null && currentYear > 2025
              ? ` - ${currentYear}`
              : ""}{" "}
            SZKC Industry
          </span>
          <span>Secure organization access</span>
        </div>
      </section>

      <section className="flex min-h-screen flex-col px-5 py-6 sm:px-8 lg:px-12 xl:px-20">
        <header className="flex items-center gap-3 lg:hidden">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-sm font-bold tracking-wide text-primary-foreground">
            SZ
          </div>
          <div>
            <p className="text-sm font-semibold tracking-[0.16em]">
              SZKC INDUSTRY
            </p>
            <p className="text-xs text-muted-foreground">
              Enterprise Operations Portal
            </p>
          </div>
        </header>

        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-12 lg:py-16">
          <div className="mb-8 lg:mb-10">
            <div className="mb-5 inline-flex h-12 w-12 items-center justify-center rounded-2xl border border-border bg-card text-primary shadow-sm">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                className="h-6 w-6"
                aria-hidden="true"
              >
                <path
                  d="M12 3.5 5 6.4v5.2c0 4.3 2.9 7.5 7 8.9 4.1-1.4 7-4.6 7-8.9V6.4l-7-2.9Z"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinejoin="round"
                />
                <path
                  d="m9 12 2 2 4-4"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
            <p className="mb-2 text-sm font-medium text-primary">
              Organization access
            </p>
            <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">
              Welcome back
            </h2>
            <p className="mt-3 text-sm leading-6 text-muted-foreground">
              Sign in to your SZKC Industry account to continue to your
              workspace.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="space-y-2">
              <label htmlFor="email" className="text-sm font-medium">
                Work email
              </label>
              <input
                id="email"
                name="email"
                type="email"
                value={user.email}
                onChange={handleChange}
                autoComplete="email"
                placeholder="name@company.com"
                className="h-12 w-full rounded-lg border border-input bg-background px-3.5 text-sm outline-none transition placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-3">
                <label htmlFor="password" className="text-sm font-medium">
                  Password
                </label>
                <span className="text-xs font-medium text-primary">
                  Contact your administrator
                </span>
              </div>
              <input
                id="password"
                name="password"
                value={user.password}
                onChange={handleChange}
                type="password"
                autoComplete="current-password"
                placeholder="Enter your password"
                className="h-12 w-full rounded-lg border border-input bg-background px-3.5 text-sm outline-none transition placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-sm transition hover:brightness-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            >
              {loading ? (
                <>
                  <Spinner className="size-4" /> Signing in
                </>
              ) : (
                <>
                  Sign in to workspace
                  <svg
                    viewBox="0 0 20 20"
                    fill="none"
                    className="h-4 w-4"
                    aria-hidden="true"
                  >
                    <path
                      d="M4 10h12m0 0-5-5m5 5-5 5"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </>
              )}
            </button>
          </form>

          <div className="my-7 flex items-center gap-4" aria-hidden="true">
            <div className="h-px flex-1 bg-border" />
            <span className="text-xs text-muted-foreground">SECURE ACCESS</span>
            <div className="h-px flex-1 bg-border" />
          </div>

          <div className="flex gap-3 rounded-xl border border-border bg-muted/50 p-4">
            <svg
              viewBox="0 0 20 20"
              fill="none"
              className="mt-0.5 h-5 w-5 shrink-0 text-muted-foreground"
              aria-hidden="true"
            >
              <path
                d="M10 2.5 3.5 5.2v4.9c0 3.7 2.5 6.5 6.5 7.9 4-1.4 6.5-4.2 6.5-7.9V5.2L10 2.5Z"
                stroke="currentColor"
                strokeWidth="1.4"
                strokeLinejoin="round"
              />
              <path
                d="M7.8 9.8V8.5a2.2 2.2 0 0 1 4.4 0v1.3m-5.1 0h5.8v4H7.1v-4Z"
                stroke="currentColor"
                strokeWidth="1.4"
                strokeLinejoin="round"
              />
            </svg>
            <p className="text-xs leading-5 text-muted-foreground">
              Your organization account is protected. Only sign in using
              credentials provided by your organization administrator.
            </p>
          </div>
        </div>

        <footer className="mx-auto flex w-full max-w-md items-center justify-between gap-4 border-t border-border py-5 text-xs text-muted-foreground">
          <span>© 2025 - {currentYear} SZKC Industry</span>
          <span>Need access? Contact your administrator.</span>
        </footer>
      </section>
    </main>
  );
};

export default Page;
