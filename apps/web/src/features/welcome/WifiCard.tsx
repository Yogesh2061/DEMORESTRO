import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, Copy, QrCode, Wifi } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { wifiQrPayload, type Settings } from '@demoresto/shared';
import { useT } from '../../i18n';
import { copyText } from '../../lib/clipboard';

export function WifiCard({ wifi }: { wifi: Settings['wifi'] }) {
  const { t } = useT();
  const [flipped, setFlipped] = useState(false);
  const [copied, setCopied] = useState(false);

  const onCopy = async () => {
    if (await copyText(wifi.password)) {
      setCopied(true);
      navigator.vibrate?.(30);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  const face = 'paper absolute inset-0 rounded-3xl p-5 shadow-[0_18px_40px_-18px_#000c] [backface-visibility:hidden]';

  return (
    <section aria-label={t('wifiTitle')} className="[perspective:1200px]">
      <motion.div
        className="relative h-[168px] [transform-style:preserve-3d]"
        animate={{ rotateY: flipped ? 180 : 0 }}
        transition={{ type: 'spring', stiffness: 180, damping: 22 }}
      >
        {/* Front: details */}
        <div className={face} aria-hidden={flipped}>
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-2 font-display text-xl text-maroon-800">
              <Wifi className="size-5 text-copper" strokeWidth={2.5} aria-hidden />
              {t('wifiTitle')}
            </span>
            <button
              type="button"
              onClick={() => setFlipped(true)}
              tabIndex={flipped ? -1 : 0}
              className="inline-flex h-9 items-center gap-1.5 rounded-full bg-maroon-900 px-3.5 text-sm font-semibold text-lokta"
            >
              <QrCode className="size-4" aria-hidden />
              {t('showQr')}
            </button>
          </div>
          <dl className="mt-4 grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-1.5">
            <dt className="text-sm text-lokta-ink/60">{t('wifiNetwork')}</dt>
            <dd className="truncate text-lg font-semibold">{wifi.ssid}</dd>
            <dt className="text-sm text-lokta-ink/60">{t('wifiPassword')}</dt>
            <dd className="flex items-center justify-between gap-2">
              <span className="truncate font-semibold tracking-wide text-lg">{wifi.security === 'nopass' ? '—' : wifi.password}</span>
              {wifi.security !== 'nopass' && (
                <motion.button
                  type="button"
                  onClick={onCopy}
                  tabIndex={flipped ? -1 : 0}
                  aria-label={t('copyPassword')}
                  layout
                  className={`inline-flex h-9 items-center gap-1.5 overflow-hidden rounded-full px-3 text-sm font-semibold transition-colors ${copied ? 'bg-pine text-white' : 'bg-marigold text-maroon-950'}`}
                >
                  <AnimatePresence mode="wait" initial={false}>
                    {copied ? (
                      <motion.span key="ok" className="inline-flex items-center gap-1" initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ opacity: 0 }}>
                        <Check className="size-4" strokeWidth={3} /> {t('copied')}
                      </motion.span>
                    ) : (
                      <motion.span key="copy" className="inline-flex items-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                        <Copy className="size-4" />
                      </motion.span>
                    )}
                  </AnimatePresence>
                </motion.button>
              )}
            </dd>
          </dl>
        </div>

        {/* Back: scannable QR */}
        <div className={`${face} flex items-center gap-4 [transform:rotateY(180deg)]`} aria-hidden={!flipped}>
          <div className="rounded-2xl bg-white p-2.5 shadow-inner">
            <QRCodeSVG value={wifiQrPayload(wifi)} size={112} fgColor="#2a1a12" bgColor="#ffffff" level="M" />
          </div>
          <div className="flex h-full flex-1 flex-col justify-between py-1">
            <p className="text-[15px] leading-snug text-lokta-ink/80">{t('scanToJoin')}</p>
            <p className="truncate font-semibold">{wifi.ssid}</p>
            <button
              type="button"
              onClick={() => setFlipped(false)}
              tabIndex={flipped ? 0 : -1}
              className="h-9 self-start rounded-full bg-maroon-900 px-3.5 text-sm font-semibold text-lokta"
            >
              {t('showDetails')}
            </button>
          </div>
        </div>
      </motion.div>
    </section>
  );
}
