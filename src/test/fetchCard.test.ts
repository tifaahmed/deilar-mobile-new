import { beforeEach, describe, expect, it, vi } from 'vitest';

const api = vi.hoisted(() => ({ apiGet: vi.fn(), apiGetAuth: vi.fn() }));
const session = vi.hoisted(() => ({ token: undefined as string | undefined }));
vi.mock('../api/http', () => ({ ...api, apiDelete: vi.fn(), apiPost: vi.fn(), apiPut: vi.fn(), apiUrl: (p: string) => p }));
vi.mock('../utils/session', () => ({ getSession: () => session }));
vi.mock('../utils/saveImage', () => ({ saveImage: vi.fn() }));

import { fetchCard } from '../api/auth';

describe('card lookup', () => {
  beforeEach(() => { api.apiGet.mockReset(); api.apiGetAuth.mockReset(); session.token = undefined; });

  it('sends the sign-in when there is one, so the owner still sees the family', () => {
    session.token = 'member-token';
    void fetchCard('123456');
    expect(api.apiGetAuth).toHaveBeenCalledWith('/mobile/card/123456', 'member-token');
    expect(api.apiGet).not.toHaveBeenCalled();
  });

  it('asks anonymously otherwise', () => {
    void fetchCard('123456');
    expect(api.apiGet).toHaveBeenCalledTimes(1);
    expect(api.apiGetAuth).not.toHaveBeenCalled();
  });
});
