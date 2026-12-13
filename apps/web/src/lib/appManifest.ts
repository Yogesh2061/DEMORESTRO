import { useEffect } from 'react';
import type { StaffRole } from '@demoresto/shared';

const TITLES: Record<StaffRole, string> = { kitchen: 'Kitchen', waiter: 'Waiter', owner: 'Owner' };

/**
 * Staff screens install as their own home-screen app ("Add to Home Screen"),
 * opening straight to /kitchen, /waiter or /owner instead of the launcher.
 */
export function useAppManifest(role: StaffRole) {
  useEffect(() => {
    const link = document.querySelector<HTMLLinkElement>('link[rel="manifest"]');
    const title = document.querySelector<HTMLMetaElement>('meta[name="apple-mobile-web-app-title"]');
    const prev = [link?.href, title?.content] as const;
    if (link) link.href = `/${role}.webmanifest`;
    if (title) title.content = TITLES[role];
    return () => {
      if (link && prev[0]) link.href = prev[0];
      if (title && prev[1]) title.content = prev[1];
    };
  }, [role]);
}
