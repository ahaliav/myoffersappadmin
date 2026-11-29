import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import Users from './Users';

vi.mock('../contexts/AuthContext', () => ({ useAuth: () => ({ user: { id: 1 } }) }));
vi.mock('../api/adminApi', async (orig) => ({
  ...(await orig<typeof import('../api/adminApi')>()),
  adminApi: { getUsers: vi.fn(), resetOnboarding: vi.fn() },
}));

import { adminApi } from '../api/adminApi';
const api = vi.mocked(adminApi);

const user = (id: number, email: string, isAdmin = false) => ({
  id, email, fullName: `משתמש ${id}`, isAdmin, createdAt: '2026-11-29T10:00:00Z', emailVerified: true,
  hasPassword: true, hasGoogle: false, disabled: false,
});

/** The cards follow the list's order: the n-th "להפוך לחדש" belongs to the n-th user. */
const openReset = async (email: string, index: number) => {
  await screen.findByText(email);
  fireEvent.click(screen.getAllByTitle('לעבור שוב את האונבורדינג בלי לפתוח מייל חדש')[index]);
};

describe('Users: "להפוך לחדש" (Joshua 29.11)', () => {
  afterEach(() => { cleanup(); vi.clearAllMocks(); });

  it('sends the account back to the start and keeps its data by default', async () => {
    api.getUsers.mockResolvedValue({ data: [user(1, 'me@example.com', true), user(7, 'test7@example.com')] } as never);
    api.resetOnboarding.mockResolvedValue({ data: { userId: 7, email: 'test7@example.com', resetAt: '', dataDeleted: false, offers: 0, customers: 0, products: 0 } } as never);
    render(<Users />);
    await openReset('test7@example.com', 1);
    fireEvent.click(screen.getByText('להחזיר להתחלה'));
    await waitFor(() => expect(api.resetOnboarding).toHaveBeenCalledWith(7, false, undefined));
    expect(await screen.findByText(/ההצעות, הלקוחות והמוצרים נשארו/)).toBeTruthy();
  });

  it('deletes the data only after the email is typed again', async () => {
    api.getUsers.mockResolvedValue({ data: [user(7, 'test7@example.com')] } as never);
    api.resetOnboarding.mockResolvedValue({ data: { userId: 7, email: 'test7@example.com', resetAt: '', dataDeleted: true, offers: 3, customers: 2, products: 5 } } as never);
    render(<Users />);
    await openReset('test7@example.com', 0);
    fireEvent.click(screen.getByLabelText(/גם למחוק את ההצעות/));
    const go = screen.getByText('למחוק ולהחזיר להתחלה').closest('button')!;
    expect(go.disabled).toBe(true);
    fireEvent.change(screen.getByLabelText('המייל של החשבון לאישור'), { target: { value: 'test7@example' } });
    expect(go.disabled).toBe(true);
    fireEvent.change(screen.getByLabelText('המייל של החשבון לאישור'), { target: { value: ' Test7@Example.com ' } });
    expect(go.disabled).toBe(false);
    fireEvent.click(go);
    await waitFor(() => expect(api.resetOnboarding).toHaveBeenCalledWith(7, true, 'Test7@Example.com'));
    expect(await screen.findByText(/נמחקו 3 הצעות, 2 לקוחות ו-5 מוצרים/)).toBeTruthy();
  });

  it('offers no delete box on an admin account', async () => {
    api.getUsers.mockResolvedValue({ data: [user(1, 'me@example.com', true), user(2, 'other-admin@example.com', true)] } as never);
    render(<Users />);
    await openReset('other-admin@example.com', 1);
    expect(screen.queryByLabelText(/גם למחוק את ההצעות/)).toBeNull();
    expect(screen.getByText('בחשבון מנהל הנתונים תמיד נשארים.')).toBeTruthy();
  });
});
