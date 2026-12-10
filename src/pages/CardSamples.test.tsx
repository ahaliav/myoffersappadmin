import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import CardSamples from './CardSamples';
import CardFeedback from './CardFeedback';

vi.mock('../api/agentSettingsApi', () => ({
  agentSettingsApi: { samples: vi.fn(), saveSample: vi.fn(), runSample: vi.fn(), feedback: vi.fn() },
}));

import { agentSettingsApi } from '../api/agentSettingsApi';
const api = vi.mocked(agentSettingsApi);

const sample = { key: 'sent_unopened', name: 'אבי כהן', typeKey: 'private', dataText: 'איטום גג · 12,000 ₪', updatedAt: '2026-12-10T10:00:00Z' };

describe('CardSamples · 10.12 round 2 item 30', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.samples.mockResolvedValue({
      samples: [sample],
      actions: [{ key: 'write_message', label: 'הודעת מעקב', request: 'תכתוב לו הודעת מעקב' }, { key: 'collect_payment', label: 'בקשת תשלום', request: 'תבקש תשלום' }],
      drafts: ['client_agent.write_message'], runCostUsd: 0.004,
    });
    api.runSample.mockResolvedValue({ active: { text: 'היי אבי.', costUsd: 0.002, failed: false }, draft: { text: 'היי אבי. תודה', costUsd: 0.002, failed: false } });
    api.saveSample.mockResolvedValue({ ...sample, dataText: 'איטום גג · 9,000 ₪' });
  });
  afterEach(cleanup);

  it('runs the chosen action and shows the published answer beside the draft', async () => {
    render(<CardSamples />);
    fireEvent.change(await screen.findByLabelText('פעולה'), { target: { value: 'collect_payment' } });
    fireEvent.click(screen.getByRole('button', { name: /נסה על דוגמה/ }));
    await waitFor(() => expect(api.runSample).toHaveBeenCalledWith('sent_unopened', 'collect_payment', undefined));
    expect(await screen.findByText('היי אבי. תודה')).toBeTruthy();
    expect(screen.getByText('היי אבי.')).toBeTruthy();
    expect(screen.getByText(/טיוטות פתוחות: client_agent.write_message/)).toBeTruthy();
  });

  it('saves edited sample data, and "הרץ הכל" asks with the price first', async () => {
    render(<CardSamples />);
    fireEvent.change(await screen.findByLabelText('נתוני הלקוח'), { target: { value: 'איטום גג · 9,000 ₪' } });
    fireEvent.click(screen.getByRole('button', { name: /שמור נתונים/ }));
    await waitFor(() => expect(api.saveSample).toHaveBeenCalledWith('sent_unopened', { name: 'אבי כהן', typeKey: 'private', dataText: 'איטום גג · 9,000 ₪' }));
    fireEvent.click(screen.getByRole('button', { name: /הרץ הכל/ }));
    expect(screen.getByText(/2 קריאות ל-AI, בערך \$0.004/)).toBeTruthy(); // the price, in the page, before anything runs
    fireEvent.click(screen.getByRole('button', { name: 'ביטול' }));
    expect(api.runSample).not.toHaveBeenCalled(); // declined → nothing runs
    fireEvent.click(screen.getByRole('button', { name: /הרץ הכל/ }));
    fireEvent.click(screen.getByRole('button', { name: 'כן, להריץ' }));
    await waitFor(() => expect(api.runSample).toHaveBeenCalledTimes(1));
  });
});

describe('CardFeedback · 10.12 round 2 item 39', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.feedback.mockResolvedValue({
      counts: [{ intent: 'message', up: 3, down: 1 }],
      items: [{ id: 1, createdAt: '2026-12-10T10:00:00Z', intent: 'message', thumbs: -1, reason: 'tone', answerText: 'היי אבי!', userId: 30 }],
    });
  });
  afterEach(cleanup);

  it('shows the counts per intent and each rating, and filters by intent', async () => {
    render(<CardFeedback />);
    expect(await screen.findByText('message · 👍 3 · 👎 1')).toBeTruthy();
    expect(screen.getByText('סיבה: הטון')).toBeTruthy();
    expect(screen.getByText('היי אבי!')).toBeTruthy();
    fireEvent.click(screen.getByText('message · 👍 3 · 👎 1'));
    await waitFor(() => expect(api.feedback).toHaveBeenLastCalledWith('message'));
  });
});
