import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import type { AppRole } from '@/types/domain';
import { Button } from '@/components/ui/button';
import { Loading } from '@/components/common/States';
import { useAuth } from './AuthProvider';

export const homeFor = (role: AppRole) => (role === 'admin' ? '/admin' : '/sales');

export function FullScreenLoader({ label }: { label?: string }) {
  return <Loading label={label} className="flex min-h-dvh flex-col items-center justify-center" />;
}

export function RequireRole({ role, children }: { role: AppRole; children: ReactNode }) {
  const { session, profile, loading, signOut } = useAuth();
  const location = useLocation();
  if (loading) return <FullScreenLoader label="Checking your account" />;
  if (!session) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (!profile || !profile.is_active) {
    return (
      <div className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center px-5 text-center">
        <p className="text-3xl font-bold tracking-tight">Account not active</p>
        <p className="mt-2 text-muted-foreground">Ask the shop owner to activate your account.</p>
        <Button variant="outline" className="mt-8 w-full" onClick={signOut}>
          Sign out
        </Button>
      </div>
    );
  }
  if (profile.role !== role) return <Navigate to={homeFor(profile.role)} replace />;
  return <>{children}</>;
}

export function RoleRedirect() {
  const { session, profile, loading } = useAuth();
  if (loading) return <FullScreenLoader />;
  if (!session || !profile) return <Navigate to="/login" replace />;
  return <Navigate to={homeFor(profile.role)} replace />;
}
