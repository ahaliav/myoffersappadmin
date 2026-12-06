import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import GoogleMaps from './GoogleMaps';

vi.mock('../api/googleMapsApi', async (orig) => ({
  ...(await orig<typeof import('../api/googleMapsApi')>()),
  googleMapsApi: { get: vi.fn(), saveApiKey: vi.fn(), deleteApiKey: vi.fn(), test: vi.fn() },
}));

import { googleMapsApi, type GoogleMapsKeyState } from '../api/googleMapsApi';
const api = vi.mocked(googleMapsApi);

// Joshua 6.12: the server's Google key is pasted here instead of the server's .env. Made-up key, not real.
const FAKE_KEY = 'AIzaFAKEsavedKEY0000000000000000000Sav1';

const none: GoogleMapsKeyState = {
  source: 'none', savedKeyExists: false, savedKeyReadable: false, savedLast4: null, savedAt: null, savedBy: null, serverHasKey: false,
};
const saved: GoogleMapsKeyState = {
  ...none, source: 'database', savedKeyExists: true, savedKeyReadable: true, savedLast4: 'Sav1', savedAt: '2026-12-06T10:00:00Z', savedBy: 'admin@example.com',
};
const ok = <T,>(data: T) => ({ data }) as never;

describe('מפות Google', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(window, 'confirm').mockReturnValue(true);
  });
  afterEach(cleanup);

  it('without a key it says what is hidden, and the test button is off', async () => {
    api.get.mockResolvedValue(ok(none));
    render(<GoogleMaps />);
    expect(await screen.findByText(/אין מפתח: זמן הנסיעה וכרטיס העסק ב-Google מוסתרים/)).toBeTruthy();
    expect((screen.getByText('בדיקת חיבור').closest('button') as HTMLButtonElement).disabled).toBe(true);
    expect(screen.queryByText('מחק')).toBeNull();
  });

  it('saves the pasted key, the field is a password and empties, and only the last 4 show', async () => {
    api.get.mockResolvedValue(ok(none));
    api.saveApiKey.mockResolvedValue(ok(saved));
    render(<GoogleMaps />);
    const field = (await screen.findByLabelText('מפתח Google חדש')) as HTMLInputElement;
    expect(field.type).toBe('password');
    fireEvent.change(field, { target: { value: `  ${FAKE_KEY} ` } });
    fireEvent.click(screen.getByText('שמור'));

    await screen.findByText(/המפתח נשמר ונכנס לשימוש/);
    expect(api.saveApiKey).toHaveBeenCalledWith(FAKE_KEY);
    expect(field.value).toBe('');
    expect(screen.getByText('…Sav1')).toBeTruthy();
    expect(document.body.textContent).not.toContain(FAKE_KEY);
  });

  it('shows the server reason when the key is refused', async () => {
    api.get.mockResolvedValue(ok(none));
    api.saveApiKey.mockRejectedValue({ response: { status: 400, data: { message: 'x', errors: ['מפתח של Google תמיד מתחיל ב-AIza ולכן זה כנראה לא המפתח הנכון. יש להעתיק אותו שוב.'] } } });
    render(<GoogleMaps />);
    fireEvent.change(await screen.findByLabelText('מפתח Google חדש'), { target: { value: 'sk-wrong' } });
    fireEvent.click(screen.getByText('שמור'));
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(screen.getByRole('alert').textContent).toContain('AIza');
  });

  it('the connection test shows the drive time from Google', async () => {
    api.get.mockResolvedValue(ok(saved));
    api.test.mockResolvedValue(ok({ ok: true, minutes: 58, message: 'המפתח עובד. נסיעה מתל אביב לירושלים: 58 דקות.' }));
    render(<GoogleMaps />);
    await screen.findByText('…Sav1');
    fireEvent.click(screen.getByText('בדיקת חיבור'));
    expect(await screen.findByText(/58 דקות/)).toBeTruthy();
    expect(api.test).toHaveBeenCalledTimes(1);
  });

  it('delete asks first and says what happens after', async () => {
    api.get.mockResolvedValue(ok(saved));
    api.deleteApiKey.mockResolvedValue(ok(none));
    render(<GoogleMaps />);
    await screen.findByText('…Sav1');
    fireEvent.click(screen.getByText('מחק'));
    await waitFor(() => expect(api.deleteApiKey).toHaveBeenCalled());
    expect(vi.mocked(window.confirm).mock.calls[0][0]).toContain('יוסתרו');
    expect(await screen.findByText('המפתח השמור נמחק.')).toBeTruthy();
  });
});
