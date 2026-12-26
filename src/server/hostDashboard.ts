import 'server-only';
import {
  hostDashboardResult,
  type HostDashboardResult,
} from '@/lib/hostAccess';
import { readHostDashboard } from '@/server/db/hostDashboard';
import { systemClock } from '@/server/ports/clock';
import { loadForHostArea } from './hostArea';
import { readHostChoice } from './hostChoice';

/**
 * The dashboard of the host the request's caller chose among those they own or are staff of, or of
 * their default host. A failed read propagates, so
 * the host area's error page shows instead of a dashboard that could be missing sessions.
 */
export async function loadHostDashboard(): Promise<HostDashboardResult> {
  const chosenHostId = await readHostChoice();
  return loadForHostArea(
    (caller, hostId) => readHostDashboard(caller, hostId, systemClock.now()),
    hostDashboardResult,
    true,
    chosenHostId,
  );
}
