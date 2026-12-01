import { useMutation } from '@tanstack/react-query';
import { toast } from '@/lib/toast';
import { updateStaff } from '@/features/admin-data/adminService';
import { useAuth } from '@/features/auth/AuthProvider';
import { NativeSelect } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { CardListSkeleton, ErrorState } from '@/components/common/States';
import type { AppRole } from '@/types/domain';
import { useQueryClient } from '@tanstack/react-query';
import { qk } from '@/lib/queryClient';
import { useStaff } from './hooks';

const AVATAR = ['bg-brand-red', 'bg-brand-blue', 'bg-ink', 'bg-[#7b1fd1]', 'bg-[#ff8a00]'];
const initials = (name: string) =>
  (name || '?')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('');
import { PageHeader } from './AdminLayout';

export function StaffPage() {
  const q = useStaff();
  const { profile } = useAuth();
  const qc = useQueryClient();
  const m = useMutation({
    mutationFn: (a: { id: string; patch: { role?: AppRole; is_active?: boolean } }) => updateStaff(a.id, a.patch),
    onSuccess: () => {
      toast.success('Staff updated');
      qc.invalidateQueries({ queryKey: qk.staff });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div>
      <PageHeader kicker="Team" title="Staff" description="Create logins in Supabase → Authentication → Users. New users appear here as salespeople." />
      {q.isLoading ? (
        <CardListSkeleton count={2} />
      ) : q.isError ? (
        <ErrorState error={q.error} onRetry={() => q.refetch()} />
      ) : (
        <ul className="space-y-2">
          {q.data!.map((s) => {
            const self = s.id === profile?.id;
            return (
              <li key={s.id} className="flex flex-wrap items-center gap-3 p-3 rounded-2xl bg-paper ring-1 ring-line">
                <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-full text-sm font-bold text-white ${AVATAR[(s.full_name || 'x').length % AVATAR.length]}`}>
                  {initials(s.full_name)}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-bold">
                    {s.full_name || 'Unnamed'} {self && <span className="text-xs font-normal text-muted-foreground">(you)</span>}
                  </p>
                  <p className="text-xs text-muted-foreground">Joined {new Date(s.created_at).toLocaleDateString('en-IN')}</p>
                </div>
                <NativeSelect className="w-36" value={s.role} disabled={self} onChange={(e) => m.mutate({ id: s.id, patch: { role: e.target.value as AppRole } })} aria-label={`Role for ${s.full_name}`}>
                  <option value="salesperson">Salesperson</option>
                  <option value="admin">Admin</option>
                </NativeSelect>
                <label className="flex items-center gap-2 text-sm font-semibold">
                  Active
                  <Switch checked={s.is_active} disabled={self} onCheckedChange={(v) => m.mutate({ id: s.id, patch: { is_active: v } })} />
                </label>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
