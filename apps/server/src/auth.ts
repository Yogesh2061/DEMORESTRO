import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import type { StaffRole } from '@demoresto/shared';
import { HttpError } from './errors';
import { StaffPinModel } from './models';

export const COOKIE = 'demoresto_staff';
// A fresh secret per run is fine for a local demo: staff simply log in again after a restart.
const SECRET = process.env.JWT_SECRET ?? randomBytes(32).toString('hex');

/** Demo PINs, overridable with env vars. The owner dashboard will manage these in Phase 4. */
export const PINS: Record<StaffRole, string> = {
  kitchen: process.env.KITCHEN_PIN ?? '1111',
  waiter: process.env.WAITER_PIN ?? '2222',
  owner: process.env.OWNER_PIN ?? '9999',
};

const hashPin = (pin: string, salt: string) => scryptSync(pin, salt, 32).toString('hex');

export async function verifyPin(role: StaffRole, pin: string) {
  const stored = await StaffPinModel.findById(role);
  if (!stored) return pin === PINS[role];
  const a = Buffer.from(hashPin(pin, stored.salt!), 'hex');
  const b = Buffer.from(stored.hash!, 'hex');
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function setPin(role: StaffRole, pin: string) {
  const salt = randomBytes(16).toString('hex');
  await StaffPinModel.findByIdAndUpdate(role, { salt, hash: hashPin(pin, salt) }, { upsert: true });
}

export interface Staff {
  role: StaffRole;
  name: string;
}

export const signStaff = (s: Staff) => jwt.sign(s, SECRET, { expiresIn: '16h' });

export function readStaff(cookieHeader: string | undefined): Staff | null {
  const raw = cookieHeader
    ?.split(';')
    .map((c) => c.trim())
    .find((c) => c.startsWith(`${COOKIE}=`))
    ?.slice(COOKIE.length + 1);
  if (!raw) return null;
  try {
    const { role, name } = jwt.verify(decodeURIComponent(raw), SECRET) as Staff;
    return { role, name };
  } catch {
    return null;
  }
}

/** Express guard: the owner can do everything staff can. */
export const requireStaff =
  (...roles: StaffRole[]) =>
  (req: Request, res: Response, next: NextFunction) => {
    const staff = readStaff(req.headers.cookie);
    if (!staff) return next(new HttpError(401, 'Log in to continue.'));
    if (staff.role !== 'owner' && !roles.includes(staff.role)) return next(new HttpError(403, 'This screen is for other staff.'));
    res.locals.staff = staff;
    next();
  };

export const staffOf = (res: Response) => res.locals.staff as Staff;
