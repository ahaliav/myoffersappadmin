import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import ExpertPrices from './ExpertPrices';

vi.mock('../api/expertPricesApi', async (orig) => ({
  ...(await orig<typeof import('../api/expertPricesApi')>()),
  expertPricesApi: {
    list: vi.fn(), add: vi.fn(), edit: vi.fn(), approve: vi.fn(), reject: vi.fn(), remove: vi.fn(), searches: vi.fn(), searchNow: vi.fn(), blockedSites: vi.fn(), setBlockedSites: vi.fn(),
  },
}));
vi.mock('../api/axiosClient', () => ({ default: { get: vi.fn(), put: vi.fn() } }));

import axiosClient from '../api/axiosClient';
import { expertPricesApi, type PriceRange, type SearchesState } from '../api/expertPricesApi';
const api = vi.mocked(expertPricesApi);
const http = vi.mocked(axiosClient);
const ok = <T,>(data: T) => ({ data }) as never;

const pending: PriceRange = {
  id: 7, label: 'יריעות ביטומניות', low: 85, high: 120, unit: 'מ"ר', source: '2 מקורות: קבלן, חנות', asOf: '2026-12-07',
  status: 'pending', origin: 'nightly', sourcesCount: 1, note: 'כולל עבודה', reviewedAt: null, reviewedBy: null, createdAt: '2026-12-07T01:00:00Z',
  sources: [{ name: 'קבלן א', url: 'https://example.com/roof', low: 85, high: 120 }],
};
const searches: SearchesState = {
  last: [{ id: 1, label: 'איטום גג', workKey: 'איטום גג', result: 'nothing', rangeId: null, webSearches: 3, detail: null, createdAt: '2026-12-08T01:00:00Z' }],
  webSearchesThisMonth: 12,
  next: [{ workKey: 'דוד שמש', label: 'דוד שמש', unit: 'יחידה', seen: 4, examples: [] }],
};

describe('מחירי המומחה', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.list.mockResolvedValue(ok([pending]));
    api.searches.mockResolvedValue(ok(searches));
    api.blockedSites.mockResolvedValue(ok({ sites: ['snaplingj.co.il'] }));
    http.get.mockResolvedValue(ok({ settings: [{ key: 'expert_price_search_per_night', value: '5' }, { key: 'expert_price_search_enabled', value: 'on' }] }));
  });
  afterEach(cleanup);

  it('shows the pending range with its sources, a one-source warning, and the month cost', async () => {
    render(<ExpertPrices />);
    expect(await screen.findByText('יריעות ביטומניות')).toBeTruthy();
    expect(screen.getByText('רק מקור אחד, כדאי לבדוק')).toBeTruthy();
    expect(screen.getByText(/החודש: 12 חיפושים, בערך \$0.12/)).toBeTruthy();
    expect(screen.getByText(/הלילה ייחפשו: דוד שמש \(4 שורות\)/)).toBeTruthy();
    fireEvent.click(screen.getByText('הצג מקורות'));
    expect((screen.getByText('קבלן א').closest('a') as HTMLAnchorElement).href).toBe('https://example.com/roof');
    expect(api.list).toHaveBeenCalledWith('pending');
  });

  it('approve sends the id and says the expert uses it from now on', async () => {
    api.approve.mockResolvedValue(ok(null));
    render(<ExpertPrices />);
    fireEvent.click(await screen.findByText('אשר'));
    await screen.findByText('אושר. המומחה ישתמש בטווח הזה מעכשיו.');
    expect(api.approve).toHaveBeenCalledWith(7);
  });

  it('the nightly switch saves to the feature settings', async () => {
    http.put.mockResolvedValue(ok(null));
    render(<ExpertPrices />);
    fireEvent.change(await screen.findByLabelText('עבודות בלילה'), { target: { value: '3' } });
    await waitFor(() => expect(http.put).toHaveBeenCalledWith('/api/admin/feature-settings/expert_price_search_per_night', { value: '3' }));
  });

  it('search now sends the work and reports what came out', async () => {
    api.searchNow.mockResolvedValue(ok({ result: 'pending', rangeId: 9, webSearches: 2, detail: null }));
    render(<ExpertPrices />);
    fireEvent.change(await screen.findByLabelText('עבודה לחיפוש'), { target: { value: 'החלפת דוד שמש' } });
    fireEvent.click(screen.getByText('חפש עכשיו'));
    await screen.findByText('נמצא טווח, ממתין לאישור. 2 חיפושים.');
    expect(api.searchNow).toHaveBeenCalledWith('החלפת דוד שמש');
  });

  it('the blocked sites are shown and saved', async () => {
    api.setBlockedSites.mockResolvedValue(ok({ sites: ['snaplingj.co.il', 'example.com'] }));
    render(<ExpertPrices />);
    const field = await screen.findByLabelText('אתרים שלא משתמשים בהם') as HTMLInputElement;
    await waitFor(() => expect(field.value).toBe('snaplingj.co.il'));
    fireEvent.change(field, { target: { value: 'snaplingj.co.il, example.com' } });
    fireEvent.click(screen.getByText('שמור'));
    await screen.findByText('נשמר. החיפוש לא ישתמש באתרים האלה.');
    expect(api.setBlockedSites).toHaveBeenCalledWith('snaplingj.co.il, example.com');
  });
});
