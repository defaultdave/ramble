'use server';

import { redirect } from 'next/navigation';
import { hostChoiceFor } from '@/lib/hostAccess';
import { hostDashboardPath } from '@/lib/hostDashboard';
import { getCaller } from '@/server/auth/caller';
import { keepHostChoice } from '@/server/hostChoice';

/**
 * Keeps which of their own hosts the signed-in caller wants the dashboard to show. A value that is
 * not a host they hold a role on writes nothing. `redirect` works by throwing.
 */
export async function chooseHostAction(formData: FormData): Promise<void> {
  const hostId = hostChoiceFor(await getCaller(), formData.get('hostId'));
  if (hostId !== null) await keepHostChoice(hostId);
  redirect(hostDashboardPath);
}
