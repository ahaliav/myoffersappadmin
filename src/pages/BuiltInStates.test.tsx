import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import BuiltInStates from './BuiltInStates';

vi.mock('../api/agentSettingsApi', () => ({ agentSettingsApi: { states: vi.fn(), setState: vi.fn(), resetState: vi.fn() } }));

import { agentSettingsApi } from '../api/agentSettingsApi';
const api = vi.mocked(agentSettingsApi);

const code = { order: 5, dot: 'Yes' as const, active: true, buttons: [{ key: 'draft_message', label: 'נסח לו הודעה' }, { key: 'call_prep', label: 'מה לזכור לפני שיחה?' }] };

describe('BuiltInStates · 10.12 card item 23', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.states.mockResolvedValue({ states: [{ key: 'hesitant', line: 'נפתחה 3 פעמים', rule: code, saved: false, code }], buttonKeys: ['call_prep', 'draft_message', 'raise_chances'] });
    api.setState.mockResolvedValue({} as never);
  });
  afterEach(cleanup);

  it('renames a button, adds one, turns the state off and saves the whole rule', async () => {
    render(<BuiltInStates />);
    fireEvent.change(await screen.findByLabelText('כפתור hesitant draft_message'), { target: { value: 'נסח הודעה קצרה' } });
    fireEvent.change(screen.getByLabelText('הוסף כפתור hesitant'), { target: { value: 'raise_chances' } });
    fireEvent.click(screen.getByLabelText('פעיל hesitant'));
    fireEvent.click(screen.getByRole('button', { name: /שמור/ }));
    await waitFor(() => expect(api.setState).toHaveBeenCalledWith('hesitant', {
      order: 5, dot: 'Yes', active: false,
      buttons: [{ key: 'draft_message', label: 'נסח הודעה קצרה' }, { key: 'call_prep', label: 'מה לזכור לפני שיחה?' }, { key: 'raise_chances', label: 'raise_chances' }],
    }));
  });

  it('"ברירת מחדל" asks in the page, and only "כן, להחזיר" resets', async () => {
    api.states.mockResolvedValue({ states: [{ key: 'hesitant', line: 'x', rule: code, saved: true, code }], buttonKeys: [] });
    api.resetState.mockResolvedValue({} as never);
    render(<BuiltInStates />);
    fireEvent.click(await screen.findByRole('button', { name: /ברירת מחדל/ }));
    fireEvent.click(screen.getByRole('button', { name: 'ביטול' }));
    expect(api.resetState).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: /ברירת מחדל/ }));
    fireEvent.click(screen.getByRole('button', { name: 'כן, להחזיר' }));
    await waitFor(() => expect(api.resetState).toHaveBeenCalledWith('hesitant'));
  });
});
