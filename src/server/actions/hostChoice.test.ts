import { beforeEach, describe, expect, it, vi } from 'vitest';
import { id } from '../../../tests/support/ids';

const mocks = vi.hoisted(() => ({ getCaller: vi.fn(), set: vi.fn() }));

vi.mock('server-only', () => ({}));
vi.mock('next/headers', () => ({
  cookies: () => Promise.resolve({ set: mocks.set }),
}));
vi.mock('next/navigation', () => ({
  redirect: (href: string) => {
    throw new Error(`redirect ${href}`);
  },
}));
vi.mock('@/server/auth/caller', () => ({ getCaller: mocks.getCaller }));

import { chooseHostAction } from './hostChoice';

// Behaviours under test, one per decision, branch or risk:
// - a held host is written as an http-only, secure, lax cookie on the dashboard's path, then /host
// - another host, a value that is no id, no value, and nobody signed in write nothing, then /host

const staff = {
  userId: id(1),
  roles: ['host_staff'],
  hostIds: [id(2)],
  hostGrants: [{ role: 'host_staff', hostId: id(2) }],
};

function choose(hostId: string | null) {
  const data = new FormData();
  if (hostId !== null) data.set('hostId', hostId);
  return chooseHostAction(data);
}

beforeEach(() => {
  vi.resetAllMocks();
  mocks.getCaller.mockResolvedValue(staff);
});

describe('chooseHostAction', () => {
  it('writes the choice of a held host', async () => {
    await expect(choose(id(2))).rejects.toThrow('redirect /host');
    expect(mocks.set).toHaveBeenCalledWith('ramble_host_choice', id(2), {
      httpOnly: true,
      secure: true,
      sameSite: 'lax',
      path: '/host',
      maxAge: 2_592_000,
    });
  });

  it.each([
    ['another host', staff, id(3)],
    ['a value that is no id', staff, 'x'],
    ['no value', staff, null],
    ['nobody signed in', { userId: null, roles: [], hostIds: [] }, id(2)],
  ])('writes nothing for %s', async (_what, caller, posted) => {
    mocks.getCaller.mockResolvedValue(caller);
    await expect(choose(posted)).rejects.toThrow('redirect /host');
    expect(mocks.set).not.toHaveBeenCalled();
  });
});
