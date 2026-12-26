import 'server-only';
import { cookies } from 'next/headers';
import { WriteIdSchema } from '@/lib/catalog';
import { hostDashboardPath } from '@/lib/hostDashboard';

// Which host's dashboard a person with several asked to see. The value is the browser's to change,
// so it grants nothing: `hostAccessFor` checks it against the caller's grants on every read.

const cookieName = 'ramble_host_choice';
const maxAgeSeconds = 60 * 60 * 24 * 30;

export async function readHostChoice(): Promise<string | undefined> {
  const value = (await cookies()).get(cookieName)?.value;
  return WriteIdSchema.safeParse(value).data;
}

export async function keepHostChoice(hostId: string): Promise<void> {
  (await cookies()).set(cookieName, hostId, {
    httpOnly: true,
    sameSite: 'lax',
    // Browsers accept a Secure cookie on http://localhost, so local runs keep working.
    secure: true,
    path: hostDashboardPath,
    maxAge: maxAgeSeconds,
  });
}
