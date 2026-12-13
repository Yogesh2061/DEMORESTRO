import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { QRCodeSVG } from 'qrcode.react';
import { KeyRound, Loader2 } from 'lucide-react';
import { applyCharges, wifiQrPayload, type PaymentMethod, type Settings, type StaffRole, type WifiSecurity } from '@demoresto/shared';
import { ownerApi } from '../../lib/api/owner';
import { Field, ImagePicker, PageHeader, Panel, Toggle, inputCls, notify, rsExact } from './ui';

const errText = (e: unknown) => (e instanceof Error ? e.message : String(e));

const PAYMENT_DEFAULTS: PaymentMethod[] = [
  { id: 'fonepay', label: 'Fonepay', enabled: false },
  { id: 'khalti', label: 'Khalti', enabled: false },
  { id: 'esewa', label: 'eSewa', enabled: false },
];

export function SettingsPage() {
  const [saved, setSaved] = useState<Settings>();
  const [s, setS] = useState<Settings>();
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void ownerApi.settings().then((x) => {
      const clean = { ...x, payments: PAYMENT_DEFAULTS.map((d) => x.payments.find((p) => p.id === d.id) ?? d) };
      delete (clean as Partial<Settings> & { id?: string }).id;
      setSaved(clean);
      setS(clean);
    });
  }, []);

  const dirty = useMemo(() => JSON.stringify(s) !== JSON.stringify(saved), [s, saved]);

  if (!s) {
    return (
      <div className="grid h-64 place-items-center">
        <Loader2 className="size-8 animate-spin text-marigold" />
      </div>
    );
  }

  const set = (patch: Partial<Settings>) => setS({ ...s, ...patch });
  const setWifi = (patch: Partial<Settings['wifi']>) => set({ wifi: { ...s.wifi, ...patch } });
  const setPay = (id: PaymentMethod['id'], patch: Partial<PaymentMethod>) => set({ payments: s.payments.map((p) => (p.id === id ? { ...p, ...patch } : p)) });
  const example = applyCharges(100_000, s);

  const save = async () => {
    setBusy(true);
    try {
      const body: Settings = {
        ...s,
        logo: s.logo ?? '',
        pan: s.pan ?? '',
        payments: s.payments.map((p) => ({ ...p, qrImage: p.qrImage ?? '', qrPayload: p.qrPayload ?? '' })),
      };
      const next = await ownerApi.saveSettings(body);
      const clean = { ...next, payments: PAYMENT_DEFAULTS.map((d) => next.payments.find((p) => p.id === d.id) ?? d) };
      setSaved(clean);
      setS(clean);
      notify('Settings saved. Guests see them right away.');
    } catch (e) {
      notify(errText(e), 'warn');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader title="Settings" sub="Everything guests see on the welcome screen and the bill." />

      <div className="grid items-start gap-4 xl:grid-cols-2">
        <Panel title="Restaurant">
          <div className="space-y-4">
            <ImagePicker label="Logo" square png value={s.logo || undefined} onChange={(logo) => set({ logo })} />
            <Field label="Name">
              <input className={inputCls} value={s.name} onChange={(e) => set({ name: e.target.value })} />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Tagline (English)">
                <input className={inputCls} value={s.tagline.en} onChange={(e) => set({ tagline: { ...s.tagline, en: e.target.value } })} />
              </Field>
              <Field label="Tagline (नेपाली)">
                <input className={inputCls} lang="ne" value={s.tagline.ne} onChange={(e) => set({ tagline: { ...s.tagline, ne: e.target.value } })} />
              </Field>
            </div>
            <Field label="Address">
              <input className={inputCls} value={s.address} onChange={(e) => set({ address: e.target.value })} />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Phone">
                <input className={inputCls} inputMode="tel" value={s.phone} onChange={(e) => set({ phone: e.target.value })} />
              </Field>
              <Field label="PAN / VAT number" hint="Printed on the bill.">
                <input className={inputCls} value={s.pan ?? ''} onChange={(e) => set({ pan: e.target.value })} />
              </Field>
            </div>
          </div>
        </Panel>

        <Panel title="Guest Wi-Fi">
          <div className="grid gap-5 sm:grid-cols-[1fr_auto]">
            <div className="space-y-4">
              <Field label="Network name">
                <input className={inputCls} value={s.wifi.ssid} onChange={(e) => setWifi({ ssid: e.target.value })} autoComplete="off" />
              </Field>
              <Field label="Password">
                <input className={inputCls} value={s.wifi.password} disabled={s.wifi.security === 'nopass'} onChange={(e) => setWifi({ password: e.target.value })} autoComplete="off" />
              </Field>
              <Field label="Security">
                <select className={inputCls} value={s.wifi.security} onChange={(e) => setWifi({ security: e.target.value as WifiSecurity })}>
                  <option value="WPA">WPA / WPA2 (most routers)</option>
                  <option value="WEP">WEP (old routers)</option>
                  <option value="nopass">Open, no password</option>
                </select>
              </Field>
              <Toggle checked={!!s.wifi.hidden} onChange={(hidden) => setWifi({ hidden })} label="Hidden network" />
            </div>
            <div className="text-center">
              <motion.div key={wifiQrPayload(s.wifi)} initial={{ scale: 0.94, opacity: 0.6 }} animate={{ scale: 1, opacity: 1 }} className="mx-auto w-44 rounded-2xl bg-white p-3">
                <QRCodeSVG value={wifiQrPayload(s.wifi)} size={256} className="h-auto w-full" title="Wi-Fi QR preview" />
              </motion.div>
              <p className="mt-2 text-sm text-lokta-dim">Scan with a phone camera to test it.</p>
            </div>
          </div>
        </Panel>

        <Panel title="Service charge & VAT">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Service charge (%)">
              <input className={inputCls} type="number" min={0} max={30} step="0.5" inputMode="decimal" value={s.serviceChargePct} onChange={(e) => set({ serviceChargePct: Math.min(30, Math.max(0, Number(e.target.value))) })} />
            </Field>
            <Field label="VAT (%)">
              <input className={inputCls} type="number" min={0} max={30} step="0.5" inputMode="decimal" value={s.vatPct} onChange={(e) => set({ vatPct: Math.min(30, Math.max(0, Number(e.target.value))) })} />
            </Field>
          </div>
          <div className="mt-3">
            <Toggle checked={s.vatOnServiceCharge} onChange={(vatOnServiceCharge) => set({ vatOnServiceCharge })} label="Charge VAT on the service charge too" hint="Usual in Nepal: VAT is worked out on food + service charge." />
          </div>
          <dl className="paper mt-4 space-y-1 rounded-2xl p-4 text-[15px]" aria-label="Example bill">
            <p className="mb-1 text-sm font-semibold text-copper">A Rs 1,000 order comes to</p>
            <div className="flex justify-between">
              <dt>Food</dt>
              <dd className="tabular-nums">{rsExact(example.subtotal)}</dd>
            </div>
            <div className="flex justify-between">
              <dt>Service charge {s.serviceChargePct}%</dt>
              <dd className="tabular-nums">{rsExact(example.serviceCharge)}</dd>
            </div>
            <div className="flex justify-between">
              <dt>VAT {s.vatPct}%</dt>
              <dd className="tabular-nums">{rsExact(example.vat)}</dd>
            </div>
            <div className="flex justify-between border-t border-dashed border-lokta-ink/25 pt-1 text-lg font-bold">
              <dt>Total</dt>
              <dd className="tabular-nums">{rsExact(example.total)}</dd>
            </div>
          </dl>
        </Panel>

        <Panel title="Payment QR codes">
          <p className="-mt-2 mb-4 text-lokta-dim">Upload the merchant QR from your Fonepay, Khalti or eSewa app. Guests see it on their bill.</p>
          <div className="space-y-3">
            {s.payments.map((p) => (
              <div key={p.id} className="rounded-2xl bg-maroon-950/50 p-4 ring-1 ring-lokta/10">
                <Toggle checked={p.enabled} onChange={(enabled) => setPay(p.id, { enabled })} label={p.label} hint={p.enabled ? 'Shown on the bill' : 'Hidden from guests'} />
                <AnimatePresence initial={false}>
                  {p.enabled && (
                    <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                      <div className="grid gap-4 pt-3 sm:grid-cols-[auto_1fr]">
                        <ImagePicker label="QR image" square png value={p.qrImage || undefined} onChange={(qrImage) => setPay(p.id, { qrImage })} />
                        <Field label="Or the text inside the QR" hint="Only needed if you have no image. The image is used when both are set.">
                          <textarea className={`${inputCls} h-24 py-2.5 text-sm`} value={p.qrPayload ?? ''} onChange={(e) => setPay(p.id, { qrPayload: e.target.value })} />
                        </Field>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            ))}
          </div>
        </Panel>

        <Panel title="Staff PINs" className="xl:col-span-2">
          <p className="-mt-2 mb-4 text-lokta-dim">Each screen has its own 4-digit PIN. Changing one logs nobody out, but the old PIN stops working.</p>
          <div className="grid gap-3 sm:grid-cols-3">
            {(['kitchen', 'waiter', 'owner'] as StaffRole[]).map((role) => (
              <PinRow key={role} role={role} />
            ))}
          </div>
        </Panel>
      </div>

      {/* Sticky save bar, only when something changed */}
      <AnimatePresence>
        {dirty && (
          <motion.div initial={{ y: 80, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 80, opacity: 0 }} className="fixed inset-x-0 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-40 px-4 lg:bottom-6 lg:left-64">
            <div className="mx-auto flex max-w-xl items-center gap-3 rounded-2xl bg-lokta p-2 pl-4 text-maroon-900 shadow-2xl">
              <p className="flex-1 font-semibold">You have unsaved changes</p>
              <button type="button" onClick={() => setS(saved)} className="h-11 rounded-xl px-3 font-semibold hover:bg-maroon-900/10">
                Undo
              </button>
              <button type="button" disabled={busy} onClick={save} className="inline-flex h-11 items-center gap-2 rounded-xl bg-maroon-900 px-5 font-bold text-lokta disabled:opacity-50">
                {busy && <Loader2 className="size-4 animate-spin" />}
                Save settings
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

const ROLE_LABEL: Record<StaffRole, string> = { kitchen: 'Kitchen', waiter: 'Waiters', owner: 'Owner (you)' };

function PinRow({ role }: { role: StaffRole }) {
  const [pin, setPin] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="rounded-2xl bg-maroon-950/50 p-4 ring-1 ring-lokta/10"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!/^\d{4}$/.test(pin)) return notify('A PIN is 4 digits.', 'warn');
        setBusy(true);
        try {
          await ownerApi.setPin(role, pin);
          setPin('');
          notify(`${ROLE_LABEL[role]} PIN changed`);
        } catch (x) {
          notify(errText(x), 'warn');
        } finally {
          setBusy(false);
        }
      }}
    >
      <p className="mb-2 flex items-center gap-2 font-semibold">
        <KeyRound className="size-4 text-marigold" aria-hidden /> {ROLE_LABEL[role]}
      </p>
      <div className="flex gap-2">
        <input
          className={`${inputCls} tracking-[0.5em]`}
          value={pin}
          onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
          inputMode="numeric"
          autoComplete="off"
          placeholder="••••"
          aria-label={`New ${role} PIN`}
        />
        <button type="submit" disabled={busy || pin.length !== 4} className="h-11 shrink-0 rounded-xl bg-lokta px-4 font-semibold text-maroon-900 disabled:opacity-40">
          Change
        </button>
      </div>
    </form>
  );
}
