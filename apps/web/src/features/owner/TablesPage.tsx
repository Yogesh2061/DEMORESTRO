import { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { QRCodeSVG } from 'qrcode.react';
import { ExternalLink, Loader2, Plus, Printer, RefreshCw, Trash2, TriangleAlert } from 'lucide-react';
import type { Settings } from '@demoresto/shared';
import { ownerApi, type OwnerTable } from '../../lib/api/owner';
import { useOwnerTick } from './OwnerApp';
import { ConfirmButton, Field, PageHeader, Panel, inputCls, notify } from './ui';

const BASE_KEY = 'demoresto.qrBase';
const errText = (e: unknown) => (e instanceof Error ? e.message : String(e));
const isLocal = (u: string) => /\/\/(localhost|127\.|\[::1\])/.test(u);

export function TablesPage() {
  const tick = useOwnerTick((s) => s.tick);
  const [tables, setTables] = useState<OwnerTable[]>();
  const [settings, setSettings] = useState<Settings>();
  const [ips, setIps] = useState<string[]>([]);
  const [base, setBase] = useState(() => localStorage.getItem(BASE_KEY) || location.origin);
  const [num, setNum] = useState('');
  const [printing, setPrinting] = useState<OwnerTable[] | null>(null);

  const load = useCallback(() => ownerApi.tables().then(setTables), []);
  useEffect(() => {
    void load();
  }, [load, tick]);
  useEffect(() => {
    void ownerApi.settings().then(setSettings);
    void ownerApi.network().then(({ ips }) => {
      setIps(ips);
      // First visit from the laptop itself: point the QRs at the LAN address instead of localhost.
      if (!localStorage.getItem(BASE_KEY) && isLocal(location.origin) && ips[0]) setBase(`${location.protocol}//${ips[0]}${location.port ? `:${location.port}` : ''}`);
    });
  }, []);

  const cleanBase = base.trim().replace(/\/+$/, '');
  const urlFor = (t: OwnerTable) => `${cleanBase}/t/${t.token}`;
  const nextNumber = useMemo(() => Math.max(0, ...(tables ?? []).map((t) => t.number)) + 1, [tables]);

  // Print once the sheet has rendered; clear it afterwards.
  useEffect(() => {
    if (!printing) return;
    const done = () => setPrinting(null);
    window.addEventListener('afterprint', done, { once: true });
    const id = requestAnimationFrame(() => setTimeout(() => window.print(), 50));
    return () => {
      cancelAnimationFrame(id);
      window.removeEventListener('afterprint', done);
    };
  }, [printing]);

  const add = async () => {
    const n = Number(num || nextNumber);
    try {
      await ownerApi.addTable(n);
      setNum('');
      await load();
      notify(`Table ${n} added`);
    } catch (e) {
      notify(errText(e), 'warn');
    }
  };

  if (!tables) {
    return (
      <div className="grid h-64 place-items-center">
        <Loader2 className="size-8 animate-spin text-marigold" />
      </div>
    );
  }

  return (
    <>
      <PageHeader
        title="Tables & QR codes"
        sub={`${tables.length} tables · ${tables.filter((t) => t.occupied).length} in use right now`}
        actions={
          <button type="button" onClick={() => setPrinting(tables)} className="inline-flex h-11 items-center gap-2 rounded-xl bg-marigold px-4 font-bold text-maroon-950">
            <Printer className="size-5" aria-hidden /> Print all QR codes
          </button>
        }
      />

      <Panel className="mb-4">
        <div className="grid gap-4 lg:grid-cols-[1fr_auto] lg:items-end">
          <Field label="Address guests' phones open" hint={ips.length ? `This laptop on your Wi-Fi: ${ips.map((ip) => ip).join(', ')}` : undefined}>
            <input
              className={inputCls}
              value={base}
              inputMode="url"
              onChange={(e) => {
                setBase(e.target.value);
                localStorage.setItem(BASE_KEY, e.target.value);
              }}
            />
          </Field>
          <form
            className="flex items-end gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              void add();
            }}
          >
            <Field label="Table number" className="w-32">
              <input className={inputCls} type="number" min={1} max={999} inputMode="numeric" value={num} placeholder={String(nextNumber)} onChange={(e) => setNum(e.target.value)} />
            </Field>
            <button type="submit" className="inline-flex h-11 items-center gap-2 rounded-xl bg-lokta px-4 font-semibold text-maroon-900">
              <Plus className="size-5" aria-hidden /> Add table
            </button>
          </form>
        </div>
        {isLocal(cleanBase) && (
          <p className="mt-3 flex items-start gap-2 text-[15px] text-marigold">
            <TriangleAlert className="mt-0.5 size-5 shrink-0" aria-hidden />
            “localhost” only works on this laptop. Use its Wi-Fi address{ips[0] ? ` (http://${ips[0]}${location.port ? `:${location.port}` : ''})` : ''} so guests’ phones can open the menu.
          </p>
        )}
      </Panel>

      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
        <AnimatePresence>
          {tables.map((t) => (
            <motion.li key={t.id} layout initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.85 }} className="flex flex-col rounded-3xl bg-maroon-900 p-3 ring-1 ring-lokta/10 lg:p-4">
              <div className="mb-3 flex items-baseline justify-between">
                <p>
                  <span className="text-sm text-lokta-dim">Table </span>
                  <span className="font-display text-3xl text-marigold">{t.number}</span>
                </p>
                {t.occupied && <span className="rounded-full bg-pine/25 px-2 py-0.5 text-sm font-semibold">In use</span>}
              </div>
              <motion.div key={t.token} initial={{ rotateY: 90 }} animate={{ rotateY: 0 }} className="rounded-2xl bg-white p-2.5">
                <QRCodeSVG value={urlFor(t)} size={256} level="M" className="h-auto w-full" title={`QR code for table ${t.number}`} />
              </motion.div>
              <p className="mt-2 truncate text-xs text-lokta-dim" title={urlFor(t)}>
                {urlFor(t).replace(/^https?:\/\//, '')}
              </p>
              <div className="mt-2 flex items-center gap-1">
                <a href={urlFor(t)} target="_blank" rel="noreferrer" className="grid size-10 place-items-center rounded-xl hover:bg-lokta/10" aria-label={`Open table ${t.number} as a guest`}>
                  <ExternalLink className="size-5" />
                </a>
                <button type="button" onClick={() => setPrinting([t])} className="grid size-10 place-items-center rounded-xl hover:bg-lokta/10" aria-label={`Print table ${t.number} QR`}>
                  <Printer className="size-5" />
                </button>
                <ConfirmButton
                  confirmText="New QR?"
                  onConfirm={async () => {
                    try {
                      await ownerApi.rotateTable(t.id);
                      await load();
                      notify(`Table ${t.number} has a new QR. Print it: the old one no longer works.`);
                    } catch (e) {
                      notify(errText(e), 'warn');
                    }
                  }}
                  className="grid h-10 min-w-10 place-items-center rounded-xl px-2 text-sm font-semibold hover:bg-lokta/10"
                >
                  <RefreshCw className="size-5" aria-label={`Replace table ${t.number} QR code`} />
                </ConfirmButton>
                {!t.occupied && (
                  <ConfirmButton
                    confirmText="Delete?"
                    onConfirm={async () => {
                      try {
                        await ownerApi.deleteTable(t.id);
                        await load();
                        notify(`Table ${t.number} removed`);
                      } catch (e) {
                        notify(errText(e), 'warn');
                      }
                    }}
                    className="ml-auto grid h-10 min-w-10 place-items-center rounded-xl px-2 text-sm font-semibold text-rhodo hover:bg-rhodo/10"
                  >
                    <Trash2 className="size-5" aria-label={`Delete table ${t.number}`} />
                  </ConfirmButton>
                )}
              </div>
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
      <p className="mt-4 text-sm text-lokta-dim">“Replace QR” gives a table a new code, for example if a printed one was copied. The old code stops working straight away.</p>

      {printing && createPortal(<PrintSheet tables={printing} urlFor={urlFor} settings={settings} />, document.body)}
    </>
  );
}

/** Table tent cards, two per A4 page. Only visible when printing. */
function PrintSheet({ tables, urlFor, settings }: { tables: OwnerTable[]; urlFor: (t: OwnerTable) => string; settings?: Settings }) {
  return (
    <div className="qr-print hidden bg-white text-[#2a1a12] print:block">
      {tables.map((t) => (
        <section key={t.id} className="qr-card">
          <div className="flex items-center justify-center gap-3">
            <img src={settings?.logo || '/logo.svg'} alt="" className="h-12 w-12 object-contain" />
            <p className="font-display text-3xl">{settings?.name ?? 'DEMORESTO'}</p>
          </div>
          <p className="mt-3 text-center font-display text-5xl leading-none">Table {t.number}</p>
          <div className="mx-auto mt-4 w-[55mm]">
            <QRCodeSVG value={urlFor(t)} size={512} level="M" className="h-auto w-full" />
          </div>
          <p className="mt-4 text-center text-xl font-semibold">Scan to see the menu &amp; order</p>
          <p className="text-center text-lg" lang="ne">
            मेनु हेर्न र अर्डर गर्न स्क्यान गर्नुहोस्
          </p>
          {settings?.wifi.ssid && (
            <p className="mt-2 text-center text-sm">
              Free Wi-Fi: <strong>{settings.wifi.ssid}</strong>
              {settings.wifi.password && (
                <>
                  {' '}
                  · Password <strong>{settings.wifi.password}</strong>
                </>
              )}
            </p>
          )}
        </section>
      ))}
    </div>
  );
}
