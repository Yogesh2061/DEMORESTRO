import { useState } from 'react';
import { Link } from 'react-router';
import { motion } from 'motion/react';
import { QRCodeSVG } from 'qrcode.react';
import { ChefHat, ConciergeBell, LayoutDashboard, RotateCcw, Smartphone } from 'lucide-react';
import { seedSettings, seedTables } from '@demoresto/shared';
import { Steam } from '../../components/Steam';
import { DhakaBand } from '../../components/DhakaBand';
import { resetMockData } from '../../lib/api/mock';
import { usingMock } from '../../lib/api';
import { staffApi } from '../../lib/api/staff';

/** Demo launcher: pick a table (or scan its QR from a phone on the same Wi-Fi). */
export function DemoHome() {
  const [table, setTable] = useState(7);
  const url = `${window.location.origin}/t/demo-table-${table}`;
  const isLocalhost = ['localhost', '127.0.0.1'].includes(window.location.hostname);

  return (
    <div className="min-h-dvh bg-maroon-950">
      <header className="relative overflow-hidden bg-maroon-900 px-6 pb-12 pt-14 text-center">
        <Steam originY={0.75} spread={0.4} density={30} embers />
        <motion.img src="/logo.svg" alt="" className="relative mx-auto size-20" initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', damping: 12 }} />
        <h1 className="relative mt-4 font-display text-5xl text-lokta">{seedSettings.name}</h1>
        <p className="relative mt-2 text-lg text-lokta-dim">QR menu and table ordering, demo build</p>
      </header>
      <DhakaBand />

      <main className="mx-auto grid max-w-5xl gap-6 px-5 py-10 md:grid-cols-[1.2fr_1fr]">
        <section className="rounded-3xl bg-maroon-900 p-6 ring-1 ring-lokta/10">
          <h2 className="font-display text-2xl">Sit at a table</h2>
          <p className="mt-1 text-lokta-dim">This is what a guest sees after scanning the QR on their table.</p>
          <div className="mt-5 grid grid-cols-6 gap-2">
            {seedTables.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTable(t.number)}
                aria-pressed={table === t.number}
                className={`h-11 rounded-xl font-semibold transition ${table === t.number ? 'bg-marigold text-maroon-950' : 'ring-1 ring-lokta/20 hover:bg-lokta/10'}`}
              >
                {t.number}
              </button>
            ))}
          </div>
          <div className="mt-6 flex flex-wrap items-center gap-6">
            <div className="rounded-2xl bg-white p-3">
              <QRCodeSVG value={url} size={148} fgColor="#2a1a12" />
            </div>
            <div className="min-w-0 flex-1 space-y-3">
              <Link to={`/t/demo-table-${table}`} className="inline-flex h-14 items-center gap-2 rounded-2xl bg-marigold px-6 text-lg font-semibold text-maroon-950 hover:bg-marigold-deep">
                <Smartphone className="size-5" aria-hidden />
                Open table {table}
              </Link>
              <p className="break-all text-sm text-lokta-dim">{url}</p>
              {isLocalhost && (
                <p className="text-sm text-marigold">
                  To scan with a phone, open this page with the Network address that <code>npm run dev</code> prints (e.g. http://192.168.x.x:5173). Phones can’t reach “localhost”.
                </p>
              )}
            </div>
          </div>
        </section>

        <section className="space-y-3">
          {[
            { Icon: ChefHat, title: 'Kitchen board', note: 'For a tablet or TV in the kitchen.', to: '/kitchen', pin: '1111' },
            { Icon: ConciergeBell, title: 'Waiter screen', note: 'For waiters’ phones.', to: '/waiter', pin: '2222' },
            { Icon: LayoutDashboard, title: 'Owner dashboard', note: 'Sales, open tables, menu, QR codes, reviews, rates.', to: '/owner', pin: '9999' },
          ].map(({ Icon, title, note, to, pin }) => {
            const inner = (
              <>
                <span className={`grid size-12 place-items-center rounded-xl ${to ? 'bg-marigold/15' : 'bg-lokta/5'}`}>
                  <Icon className={`size-6 ${to ? 'text-marigold' : 'text-lokta/50'}`} aria-hidden />
                </span>
                <div className="flex-1">
                  <p className={`font-semibold ${to ? '' : 'text-lokta/80'}`}>{title}</p>
                  <p className="text-sm text-lokta-dim">{note}</p>
                </div>
                <span className="rounded-lg bg-maroon-950 px-2.5 py-1 text-sm tabular-nums text-lokta-dim">PIN {pin}</span>
              </>
            );
            return to && !usingMock ? (
              <Link key={title} to={to} target="_blank" className="flex items-center gap-4 rounded-2xl bg-maroon-900 p-4 ring-1 ring-lokta/10 hover:ring-marigold/50">
                {inner}
              </Link>
            ) : (
              <div key={title} className="flex items-center gap-4 rounded-2xl bg-maroon-900/60 p-4 ring-1 ring-lokta/10">
                {inner}
              </div>
            );
          })}
          <p className="px-1 pt-2 text-sm text-lokta-dim">
            {usingMock
              ? 'Running without the server: the kitchen and waiters are simulated in this browser.'
              : 'Tip: open the kitchen and waiter screens in their own windows next to a guest phone, then place an order.'}
          </p>
          <button
            type="button"
            onClick={async () => {
              if (usingMock) resetMockData();
              else await staffApi.resetDemo();
              localStorage.removeItem('demoresto:cart');
              window.location.reload();
            }}
            className="inline-flex h-10 items-center gap-2 rounded-full px-4 text-sm font-semibold ring-1 ring-lokta/20 hover:bg-lokta/10"
          >
            <RotateCcw className="size-4" aria-hidden /> Reset demo data
          </button>
        </section>
      </main>
    </div>
  );
}
