import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { useServerFn } from '@tanstack/react-start';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Eye, EyeOff, Sprout } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { instantSignUp, preflightOAuthUrl } from '@/lib/auth.functions';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { meta } from '@/components/app/primitives';
import { lovable } from '@/integrations/lovable';
import { LovableMark } from '@lovable.dev/cloud-auth-js/react';
import authBotanicalImg from '@/assets/auth-botanical-wide.jpg';

export const Route = createFileRoute('/auth')({
  head: () => meta('Sign in', 'Sign in to your private plant universe.'),
  component: AuthPage,
});

function AuthPage() {
  const nav = useNavigate();
  const runInstantSignUp = useServerFn(instantSignUp);
  const runPreflightOAuth = useServerFn(preflightOAuthUrl);
  const [mode, setMode] = useState<'in' | 'up'>('in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [busy, setBusy] = useState(false);
  const [oauthNotice, setOauthNotice] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    supabase.auth.getSession().then(({ data }) => {
      if (active && data.session) nav({ to: '/dashboard', replace: true });
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (active && session) nav({ to: '/dashboard', replace: true });
    });
    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, [nav]);

  async function social(provider: 'google' | 'lovable') {
    setOauthNotice(null);
    const host = typeof window !== 'undefined' ? window.location.hostname : '';
    const isLovableHost = ['lovable.app', 'lovableproject.com', 'lovableproject-dev.com', 'gpt-eng.com', 'gptengineer.run'].some(
      (z) => host === z || host.endsWith('.' + z),
    );

    if (isLovableHost) {
      const result = await lovable.auth.signInWithOAuth(provider, {
        redirect_uri: `${window.location.origin}/dashboard`,
      });
      if (result.error) {
        toast.error(result.error.message);
        return;
      }
      if (!result.redirected) nav({ to: '/dashboard', replace: true });
      return;
    }

    if (provider === 'lovable') {
      const msg =
        'Lovable Account OAuth only runs on your published Lovable domain (*.lovable.app). On localhost or custom hosting, sign in with Email & Password or configure Google OAuth on your Supabase project.';
      setOauthNotice(msg);
      toast.info('Lovable OAuth is only active on Lovable-hosted domains.');
      return;
    }

    setBusy(true);
    try {
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${window.location.origin}/dashboard`,
          skipBrowserRedirect: true,
        },
      });
      if (error || !data?.url) {
        const msg = error?.message || 'Google OAuth could not be initialized on this Supabase project.';
        setOauthNotice(msg);
        toast.error(msg);
        return;
      }

      const check = await runPreflightOAuth({ data: { url: data.url } });
      if (!check.ok) {
        const friendly = check.message.includes('missing OAuth secret')
          ? 'Google OAuth client secret is not configured in Supabase Auth for this project yet. Add Google Client ID & Secret in Supabase Authentication → Providers (or connect your own Supabase URL/key in .env), or sign in with Email & Password.'
          : check.message;
        setOauthNotice(friendly);
        toast.error('Google OAuth is not configured on this Supabase project yet.');
        return;
      }

      window.location.assign(data.url);
    } finally {
      setBusy(false);
    }
  }

  async function resetPassword() {
    if (!email) {
      toast.error('Enter your email first');
      return;
    }
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    if (error) toast.error(error.message);
    else toast.success('Check your email for the reset link.');
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      if (mode === 'in') {
        const r = await supabase.auth.signInWithPassword({ email, password });
        if (r.error) {
          toast.error(r.error.message);
          return;
        }
        nav({ to: '/dashboard', replace: true });
        return;
      }

      // Sign up: try instant server-side creation (no email verification code needed) when configured
      const serverRes = await runInstantSignUp({ data: { email, password } });
      if (serverRes.ok) {
        const signIn = await supabase.auth.signInWithPassword({ email, password });
        if (signIn.error) {
          toast.error(signIn.error.message);
          return;
        }
        toast.success('Account created! Welcome to Plant Parent.');
        nav({ to: '/dashboard', replace: true });
        return;
      }

      if (serverRes.mode === 'error') {
        toast.error(serverRes.message);
        return;
      }

      // Fallback to Supabase client signUp when service role key is not in local env
      const r = await supabase.auth.signUp({ email, password });
      if (r.error) {
        toast.error(r.error.message);
        return;
      }
      if (r.data.session) {
        toast.success('Account created! Welcome to Plant Parent.');
        nav({ to: '/dashboard', replace: true });
        return;
      }

      // Attempt immediate password sign-in in case auto-confirm succeeded without returning session
      const autoLogin = await supabase.auth.signInWithPassword({ email, password });
      if (!autoLogin.error && autoLogin.data.session) {
        toast.success('Account created! Welcome to Plant Parent.');
        nav({ to: '/dashboard', replace: true });
        return;
      }

      toast.error(
        'Account created, but email confirmation is enforced on your Supabase Auth backend. Disable "Confirm email" in Lovable Cloud → Auth Settings for instant login without codes.',
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="relative flex min-h-screen items-center justify-center bg-ink p-3 md:p-6">
      <div className="glass-elevated grid w-full max-w-[1080px] items-stretch overflow-hidden rounded-[32px] lg:grid-cols-2">
        {/* Left Side: Complete Botanical Product Showcase (exact 3:4 aspect so 0% of the plant is cropped) */}
        <div className="relative hidden overflow-hidden bg-[#9ca599] lg:block lg:aspect-[3/4]">
          <img
            src={authBotanicalImg}
            alt="Complete architectural botanical plant in ceramic pot"
            className="size-full object-cover object-center"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-black/45" />

          {/* Top-Left Brand Mark */}
          <div className="relative z-10 flex items-center gap-2.5 p-7">
            <span className="flex size-8 items-center justify-center rounded-full bg-lime text-lime-foreground shadow-lime">
              <Sprout className="size-4" />
            </span>
            <span className="font-display text-base font-semibold tracking-tight text-white">Plant Parent</span>
          </div>

          {/* Bottom-Left Product Tagline */}
          <div className="absolute inset-x-7 bottom-7 z-10">
            <div className="glass-hero inline-flex flex-col gap-1 rounded-2xl px-5 py-3.5 text-white">
              <p className="text-[11px] font-semibold uppercase tracking-widest text-lime">
                AI Botanical Operating System
              </p>
              <p className="font-display text-lg font-medium leading-snug">
                Identify. Care. Monitor. Grow.
              </p>
            </div>
          </div>
        </div>

        {/* Right Side: Sleek Dark Glass Auth Surface with Subtle Vertical Light Ribs */}
        <div className="relative flex flex-col justify-center overflow-hidden bg-ink px-6 py-10 sm:px-12">
          {/* Subtle vertical glass refraction beams inspired by the reference */}
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 opacity-45">
            <div className="absolute -top-24 left-1/4 h-72 w-24 bg-gradient-to-b from-lime/15 via-botanic/10 to-transparent blur-2xl" />
            <div className="absolute -top-20 left-1/2 h-80 w-28 bg-gradient-to-b from-white/10 via-botanic/10 to-transparent blur-2xl" />
            <div className="absolute -top-24 right-1/4 h-64 w-20 bg-gradient-to-b from-amber/10 to-transparent blur-2xl" />
          </div>

          <div className="relative z-10 mx-auto w-full max-w-[370px]">
            {/* Mobile Brand Header */}
            <div className="mb-6 flex items-center gap-2.5 lg:hidden">
              <span className="flex size-8 items-center justify-center rounded-full bg-lime text-lime-foreground">
                <Sprout className="size-4" />
              </span>
              <span className="font-display text-sm font-semibold">Plant Parent</span>
            </div>

            <div className="text-center">
              <h1 className="font-display text-3xl font-semibold tracking-tight text-foreground">
                {mode === 'in' ? 'Welcome Back!' : 'Create Your Space'}
              </h1>
              <p className="mt-1.5 text-xs text-muted-foreground">
                {mode === 'in'
                  ? 'Plant Parent AI is ready to care for your collection.'
                  : 'Enter your email and password to start your botanical space.'}
              </p>
            </div>

            <form onSubmit={submit} className="mt-7 space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="auth-email" className="block text-xs font-medium text-foreground/85">
                  Email Address
                </label>
                <Input
                  id="auth-email"
                  type="email"
                  required
                  placeholder="example@gmail.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="h-11 rounded-xl"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="auth-password" className="block text-xs font-medium text-foreground/85">
                  Password
                </label>
                <div className="relative">
                  <Input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="h-11 rounded-xl pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground transition-colors hover:text-foreground"
                  >
                    {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                  </button>
                </div>
              </div>

              {mode === 'in' && (
                <div className="flex items-center justify-between text-xs">
                  <label className="flex cursor-pointer items-center gap-2 text-muted-foreground">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      className="size-3.5 rounded accent-lime"
                    />
                    Remember me
                  </label>
                  <button
                    type="button"
                    onClick={resetPassword}
                    className="font-medium text-foreground/80 transition-colors hover:text-lime"
                  >
                    Forgot Password?
                  </button>
                </div>
              )}

              <Button disabled={busy} className="h-11 w-full text-sm font-semibold">
                {busy ? 'Please wait…' : mode === 'in' ? 'Log In' : 'Create Account'}
              </Button>
            </form>

            <div className="my-5 flex items-center gap-3 text-[11px] text-muted-foreground">
              <div className="h-px flex-1 bg-white/10" />
              <span>Or</span>
              <div className="h-px flex-1 bg-white/10" />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Button variant="glass" type="button" disabled={busy} className="h-10 w-full text-xs" onClick={() => social('google')}>
                <svg aria-hidden="true" viewBox="0 0 24 24" className="size-4">
                  <path
                    fill="#4285F4"
                    d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
                  />
                </svg>
                Google
              </Button>
              <Button variant="glass" type="button" disabled={busy} className="h-10 w-full text-xs" onClick={() => social('lovable')}>
                <LovableMark />
                Lovable
              </Button>
            </div>

            {oauthNotice && (
              <div className="mt-4 rounded-xl border border-amber/35 bg-amber/10 px-3.5 py-2.5 text-[11px] leading-relaxed text-amber">
                {oauthNotice}
              </div>
            )}

            <p className="mt-6 text-center text-xs text-muted-foreground">
              {mode === 'in' ? "Don't have an account? " : 'Already have an account? '}
              <button
                type="button"
                onClick={() => setMode(mode === 'in' ? 'up' : 'in')}
                className="font-semibold text-lime hover:underline"
              >
                {mode === 'in' ? 'Sign Up' : 'Log In'}
              </button>
            </p>
          </div>
        </div>
      </div>
    </main>
  );
}
