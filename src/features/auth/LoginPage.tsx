import { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { AnimatePresence, motion } from 'motion/react';
import { z } from 'zod';
import { LogoLockup, LogoMark, Orbs } from '@/components/brand';
import { SplitWords } from '@/components/motion';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/input';
import { Kicker } from '@/components/ui/segmented';
import { isSupabaseConfigured } from '@/lib/supabase';
import { useAuth } from './AuthProvider';
import { homeFor } from './RequireRole';

const schema = z.object({
  email: z.string().trim().email('Enter a valid email'),
  password: z.string().min(6, 'At least 6 characters'),
});
type FormValues = z.infer<typeof schema>;

export function LoginPage() {
  const { session, profile, signIn } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const { register, handleSubmit, formState } = useForm<FormValues>({ resolver: zodResolver(schema) });

  if (session && profile) return <Navigate to={homeFor(profile.role)} replace />;

  const onSubmit = handleSubmit(async (v) => {
    setError(null);
    try {
      await signIn(v.email, v.password);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Sign-in failed');
    }
  });

  return (
    <div className="min-h-dvh overflow-x-clip">
      <header className="mx-auto max-w-md px-5 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <LogoLockup />
      </header>
      <main className="mx-auto max-w-md px-5 pb-16">
        <section className="relative -mx-5 px-5 pt-6">
          <Orbs />
          <motion.div initial={{ scale: 0.5, rotate: -20 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 300, damping: 16 }}>
            <LogoMark size={64} className="shadow-xl ring-1 ring-line" />
          </motion.div>
          <Kicker className="mt-6">Sales desk</Kicker>
          <h1 className="mt-2 text-[2.8rem] font-extrabold leading-[0.95] tracking-[-0.035em]">
            <SplitWords text="Welcome back" />
          </h1>
          <p className="mt-3 text-lg text-muted-foreground">Sign in to find the right phone for every customer.</p>

          {!isSupabaseConfigured && (
            <p className="mt-6 rounded-2xl bg-gold/25 px-4 py-3 text-sm font-medium text-ink">Supabase isn't connected. Copy .env.example to .env and add your project URL and anon key.</p>
          )}

          <form onSubmit={onSubmit} className="mt-8 space-y-3" noValidate>
            <Field label="Email" type="email" autoComplete="username" inputMode="email" error={formState.errors.email?.message} {...register('email')} />
            <Field label="Password" type="password" autoComplete="current-password" error={formState.errors.password?.message} {...register('password')} />
            <AnimatePresence>
              {error ? (
                <motion.p
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className="overflow-hidden px-1 text-sm font-semibold text-brand-red"
                  role="alert"
                >
                  {error}
                </motion.p>
              ) : null}
            </AnimatePresence>
            <Button type="submit" size="lg" className="w-full" loading={formState.isSubmitting}>
              {formState.isSubmitting ? 'Signing in…' : 'Sign in'}
            </Button>
            <p className="pt-2 text-center text-xs text-muted-foreground">Your login is created by the shop owner.</p>
          </form>
        </section>
      </main>
    </div>
  );
}
