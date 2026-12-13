import { motion } from 'motion/react';
import { create } from 'zustand';

interface Flight {
  id: number;
  src: string;
  from: { x: number; y: number; size: number };
  to: { x: number; y: number };
}

interface FlyState {
  flights: Flight[];
  bump: number;
  land: (id: number) => void;
}

const useFly = create<FlyState>()((set, get) => ({
  flights: [],
  bump: 0,
  land: (id) => set({ flights: get().flights.filter((f) => f.id !== id), bump: get().bump + 1 }),
}));

export const useCartBump = () => useFly((s) => s.bump);

let seq = 0;
/** Sends a dish thumbnail arcing from `fromEl` into the cart button (element with id="cart-target"). */
export function flyToCart(src: string, fromEl: Element | null) {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const target = document.getElementById('cart-target');
  if (reduce || !fromEl) {
    useFly.setState((s) => ({ bump: s.bump + 1 }));
    return;
  }
  const r = fromEl.getBoundingClientRect();
  const size = Math.min(96, r.width, r.height);
  const t = target?.getBoundingClientRect();
  useFly.setState((s) => ({
    flights: [
      ...s.flights,
      {
        id: ++seq,
        src,
        from: { x: r.left + r.width / 2, y: r.top + r.height / 2, size },
        to: t ? { x: t.left + 28, y: t.top + t.height / 2 } : { x: window.innerWidth / 2, y: window.innerHeight - 40 },
      },
    ],
  }));
}

export function FlyLayer() {
  const { flights, land } = useFly();
  return (
    <div className="pointer-events-none fixed inset-0 z-[60]" aria-hidden>
      {flights.map((f) => {
        const peak = Math.min(f.from.y, f.to.y) - 140;
        return (
          <motion.img
            key={f.id}
            src={f.src}
            alt=""
            className="absolute left-0 top-0 rounded-full object-cover shadow-[0_10px_30px_#0008] ring-2 ring-marigold"
            style={{ width: f.from.size, height: f.from.size, marginLeft: -f.from.size / 2, marginTop: -f.from.size / 2 }}
            initial={{ x: f.from.x, y: f.from.y, scale: 1, opacity: 1 }}
            animate={{
              x: [f.from.x, (f.from.x + f.to.x) / 2, f.to.x],
              y: [f.from.y, peak, f.to.y],
              scale: [1, 0.75, 0.22],
              rotate: [0, -20, 10],
              opacity: [1, 1, 0.6],
            }}
            transition={{ duration: 0.75, ease: [0.45, 0, 0.2, 1], times: [0, 0.45, 1] }}
            onAnimationComplete={() => land(f.id)}
          />
        );
      })}
    </div>
  );
}
