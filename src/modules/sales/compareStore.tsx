import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

export const MAX_COMPARE = 4;
const KEY = 'sms.compare';

interface CompareState {
  ids: string[];
  toggle: (id: string) => void;
  remove: (id: string) => void;
  clear: () => void;
  has: (id: string) => boolean;
  isFull: boolean;
}

const Ctx = createContext<CompareState | null>(null);

function readInitial(): string[] {
  try {
    const v = JSON.parse(sessionStorage.getItem(KEY) ?? '[]');
    return Array.isArray(v) ? v.filter((x) => typeof x === 'string').slice(0, MAX_COMPARE) : [];
  } catch {
    return [];
  }
}

export function CompareProvider({ children }: { children: ReactNode }) {
  const [ids, setIds] = useState<string[]>(readInitial);
  useEffect(() => {
    try {
      sessionStorage.setItem(KEY, JSON.stringify(ids));
    } catch {
      /* storage unavailable — compare still works for this session */
    }
  }, [ids]);

  const value = useMemo<CompareState>(
    () => ({
      ids,
      toggle: (id) => setIds((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : cur.length >= MAX_COMPARE ? cur : [...cur, id])),
      remove: (id) => setIds((cur) => cur.filter((x) => x !== id)),
      clear: () => setIds([]),
      has: (id) => ids.includes(id),
      isFull: ids.length >= MAX_COMPARE,
    }),
    [ids],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useCompare() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useCompare outside CompareProvider');
  return c;
}
