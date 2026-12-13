import { useEffect, useState, type ReactNode } from 'react';
import { motion, useAnimationControls } from 'motion/react';
import { Delete, Loader2, Volume2 } from 'lucide-react';
import type { StaffRole } from '@demoresto/shared';
import { staffApi, type StaffUser } from '../../lib/api/staff';
import { unlockSound } from '../../lib/sound';
import { Steam } from '../../components/Steam';
import { useAppManifest } from '../../lib/appManifest';

const TITLES: Record<StaffRole, string> = { kitchen: 'Kitchen', waiter: 'Waiter', owner: 'Owner' };

/** Keeps a tablet or phone screen on during a shift. Re-acquired when the tab comes back. */
function useWakeLock(active: boolean) {
  useEffect(() => {
    if (!active || !('wakeLock' in navigator)) return;
    let lock: WakeLockSentinel | undefined;
    const acquire = async () => {
      try {
        lock = await navigator.wakeLock.request('screen');
      } catch {
        /* battery saver or unsupported: the screen may dim */
      }
    };
    void acquire();
    const onVis = () => document.visibilityState === 'visible' && void acquire();
    document.addEventListener('visibilitychange', onVis);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      void lock?.release();
    };
  }, [active]);
}

/** PIN login, then a "start shift" tap (browsers only allow sound after a tap), then the screen. */
export function StaffGate({ role, children }: { role: StaffRole; children: (user: StaffUser, logout: () => void) => ReactNode }) {
  const [user, setUser] = useState<StaffUser | null | undefined>(undefined);
  const [started, setStarted] = useState(false);
  useWakeLock(started && role !== 'owner');
  useAppManifest(role);

  useEffect(() => {
    staffApi.me().then(setUser, () => setUser(null));
  }, []);

  const logout = async () => {
    await staffApi.logout();
    setUser(null);
    setStarted(false);
  };

  if (user === undefined) {
    return (
      <div className="grid min-h-dvh place-items-center bg-maroon-950">
        <Loader2 className="size-8 animate-spin text-marigold" />
      </div>
    );
  }

  const allowed = user && (user.role === role || user.role === 'owner');
  if (!allowed) return <PinPad role={role} onDone={setUser} />;

  if (!started) {
    return (
      <div className="relative grid min-h-dvh place-items-center overflow-hidden bg-maroon-950 p-6 text-center">
        <Steam originY={0.7} spread={0.3} density={26} embers />
        <div className="relative">
          <img src="/logo.svg" alt="" className="mx-auto size-16" />
          <h1 className="mt-4 font-display text-4xl">{TITLES[role]}</h1>
          <p className="mt-1 text-lokta-dim">Logged in as {user.name}</p>
          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            onClick={() => {
              unlockSound();
              setStarted(true);
            }}
            className="mt-8 inline-flex h-20 items-center gap-3 rounded-3xl bg-marigold px-10 text-2xl font-bold text-maroon-950 shadow-[0_16px_40px_-12px_#f2a11f]"
          >
            <Volume2 className="size-7" aria-hidden />
            {role === 'owner' ? 'Open dashboard' : 'Start shift'}
          </motion.button>
          <p className="mx-auto mt-4 max-w-xs text-sm text-lokta-dim">
            {role === 'owner' ? 'Turns on sound alerts for food that is ready and tables calling a waiter.' : 'Turns on sound alerts and keeps this screen awake.'}
          </p>
          <button type="button" onClick={logout} className="mt-6 text-sm text-lokta-dim underline underline-offset-4">
            Not {user.name}? Log out
          </button>
        </div>
      </div>
    );
  }

  return <>{children(user, logout)}</>;
}

function PinPad({ role, onDone }: { role: StaffRole; onDone: (u: StaffUser) => void }) {
  const [pin, setPin] = useState('');
  const [name, setName] = useState(() => localStorage.getItem('demoresto:staff-name') ?? '');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const shake = useAnimationControls();
  const needsName = role === 'waiter';

  const submit = async (value: string) => {
    setBusy(true);
    setError('');
    try {
      if (needsName) localStorage.setItem('demoresto:staff-name', name.trim());
      onDone(await staffApi.login(role, value, needsName ? name.trim() : undefined));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setPin('');
      void shake.start({ x: [0, -14, 12, -8, 6, 0], transition: { duration: 0.4 } });
    } finally {
      setBusy(false);
    }
  };

  const press = (d: string) => {
    if (busy || (needsName && !name.trim())) return;
    const next = (pin + d).slice(0, 4);
    setPin(next);
    if (next.length === 4) void submit(next);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (document.activeElement?.tagName === 'INPUT') return;
      if (/^\d$/.test(e.key)) press(e.key);
      if (e.key === 'Backspace') setPin((p) => p.slice(0, -1));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <div className="grid min-h-dvh place-items-center bg-maroon-950 p-6">
      <div className="w-full max-w-xs text-center">
        <img src="/logo.svg" alt="" className="mx-auto size-14" />
        <h1 className="mt-3 font-display text-4xl">{TITLES[role]}</h1>
        <p className="mt-1 text-lokta-dim">Enter your 4-digit staff PIN</p>

        {needsName && (
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Your name"
            aria-label="Your name"
            maxLength={24}
            className="mt-6 h-12 w-full rounded-2xl bg-maroon-900 px-4 text-center text-lg ring-1 ring-lokta/15 placeholder:text-lokta/40 focus:outline-none focus:ring-2 focus:ring-marigold"
          />
        )}

        <motion.div animate={shake} className="my-7 flex justify-center gap-4" aria-label={`${pin.length} of 4 digits entered`}>
          {[0, 1, 2, 3].map((i) => (
            <motion.span
              key={i}
              animate={{ scale: i < pin.length ? 1.15 : 1 }}
              className={`size-4 rounded-full ${i < pin.length ? 'bg-marigold' : 'bg-lokta/15'}`}
            />
          ))}
        </motion.div>
        <p className="mb-4 min-h-6 text-rhodo" role="alert">
          {error}
        </p>

        <div className="grid grid-cols-3 gap-3">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫'].map((k) =>
            k === '' ? (
              <span key="blank" />
            ) : (
              <motion.button
                key={k}
                type="button"
                whileTap={{ scale: 0.9 }}
                disabled={busy || (needsName && !name.trim())}
                onClick={() => (k === '⌫' ? setPin((p) => p.slice(0, -1)) : press(k))}
                aria-label={k === '⌫' ? 'Delete' : k}
                className="grid h-[72px] place-items-center rounded-2xl bg-maroon-900 text-3xl font-semibold ring-1 ring-lokta/10 hover:bg-maroon-800 disabled:opacity-40"
              >
                {k === '⌫' ? <Delete className="size-7" /> : k}
              </motion.button>
            ),
          )}
        </div>
      </div>
    </div>
  );
}
