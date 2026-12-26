import { WriteIdSchema } from './catalog';
import type { HostDashboardData, HostDashboardView } from './hostDashboard';
import { buildHostDashboard } from './hostDashboard';

/** What the host area needs to know about a caller; the server's `Caller` fits it. */
export type HostAccessInput = {
  /** Null when nobody is signed in. */
  userId: string | null;
  hostGrants?: readonly { role: string; hostId: string }[] | undefined;
};

/** `no_host_role` is signed in but holds no role on any host: a guest, ops, or admin. Host staff read one host and change nothing. */
export type HostAccess =
  | { kind: 'signed_out' }
  | { kind: 'no_host_role' }
  | { kind: 'owner'; hostId: string }
  | { kind: 'staff'; hostId: string };

/** The host a caller may read, whichever host role they hold; null for none. */
export function readableHostId(access: HostAccess): string | null {
  return access.kind === 'owner' || access.kind === 'staff'
    ? access.hostId
    : null;
}

/** The host a page reads for a caller: an owner's, and staff's too when the page allows staff; null for anyone else, so nothing is read for them. */
export function hostIdToRead(
  access: HostAccess,
  allowStaff: boolean,
): string | null {
  return allowStaff ? readableHostId(access) : ownedHostId(access);
}

/** The host a caller owns, which only an owner may manage (sessions, staff); null for staff and everyone else. */
export function ownedHostId(access: HostAccess): string | null {
  return access.kind === 'owner' ? access.hostId : null;
}

/**
 * Which host a request to the host area acts for. The host comes from the caller's own grants and
 * never from the address, so no URL can name another host's data. With nothing chosen, an owner of
 * several hosts gets the first they were granted (grants are read oldest first), and an owner of
 * one host and staff of another gets the owned host: the default host. `chosenHostId` moves this to
 * another host only when the caller holds a grant on it, with the role of that host's own grants;
 * otherwise it is ignored. Only the dashboard passes a choice, so no other host page or action
 * reads it. The session edit and one-off actions do not use this host: they check the posted
 * session id against every host the caller owns.
 */
export function hostAccessFor(
  caller: HostAccessInput,
  chosenHostId?: string,
): HostAccess {
  if (caller.userId === null) return { kind: 'signed_out' };
  const grants = caller.hostGrants ?? [];
  const onChosenHost = grants.filter((g) => g.hostId === chosenHostId);
  return (
    grantedAccess(onChosenHost) ??
    grantedAccess(grants) ?? { kind: 'no_host_role' }
  );
}

function grantedAccess(
  grants: NonNullable<HostAccessInput['hostGrants']>,
): HostAccess | null {
  const owned = grants.find((g) => g.role === 'host_owner');
  if (owned) return { kind: 'owner', hostId: owned.hostId };
  const staffed = grants.find((g) => g.role === 'host_staff');
  return staffed ? { kind: 'staff', hostId: staffed.hostId } : null;
}

/** The host a posted choice may be kept as: an id the caller holds a host role on, else null. */
export function hostChoiceFor(
  caller: HostAccessInput,
  posted: unknown,
): string | null {
  const id = WriteIdSchema.safeParse(posted);
  if (!id.success) return null;
  return readableHostId(hostAccessFor(caller, id.data)) === id.data
    ? id.data
    : null;
}

export type HostDashboardResult =
  | { status: 'signed_out' }
  | { status: 'refused' }
  | { status: 'ok'; view: HostDashboardView; canManage: boolean };

/**
 * What the page does with a request: nobody signed in is told to sign in; anyone else with no host
 * role is refused, as is one whose host no longer exists (`data` null). Only an owner may manage.
 */
export function hostDashboardResult(
  access: HostAccess,
  data: HostDashboardData | null,
): HostDashboardResult {
  return hostAreaResult(
    access,
    data,
    (read, who) => ({
      status: 'ok',
      view: buildHostDashboard(read),
      canManage: ownedHostId(who) !== null,
    }),
    true,
  );
}

/**
 * The one decision every host page makes about a request: nobody signed in is told to sign in;
 * anyone else who holds no host role is refused, and so is staff unless the page allows them (the
 * dashboard does; settings and the experience list are an owner's), as is a caller whose host no
 * longer exists (`data` null); anyone else gets what `ok` makes of it.
 */
export function hostAreaResult<Data, Ok extends { status: 'ok' }>(
  access: HostAccess,
  data: Data | null,
  ok: (data: Data, access: HostAccess) => Ok,
  allowStaff = false,
): { status: 'signed_out' } | { status: 'refused' } | Ok {
  if (access.kind === 'signed_out') return { status: 'signed_out' };
  if (
    access.kind === 'no_host_role' ||
    (access.kind === 'staff' && !allowStaff) ||
    data === null
  ) {
    return { status: 'refused' };
  }
  return ok(data, access);
}
