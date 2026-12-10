import axiosClient from './axiosClient';

/**
 * E12: the customer agent's numbers (client_agent.*, the 20 states' client_state.*), texts (ui_texts client_agent.*) and
 * tables (message topics, router intents, customer types). Backend: /api/admin/agent-settings. A change is live at once.
 */
export interface AgentSetting { key: string; value: string; description: string | null; updatedAt: string | null; updatedBy: string | null }
export interface AgentText { key: string; value: string; description: string | null }
export interface AgentListItem { listKey: string; itemKey: string; label: string; isActive: boolean; sortOrder: number }
export interface AgentHistory { key: string; value: string; changedAt: string; changedBy: string | null }

export interface AgentSettings {
  settings: AgentSetting[];
  texts: AgentText[];
  lists: AgentListItem[];
  history: AgentHistory[];
}

/** 10.12 (card, item 23): a built-in state as the admin controls it. dot: Yes / Once / OnceAYear / No. */
export interface StateButton { key: string; label: string }
export interface StateRule { order: number; dot: 'Yes' | 'Once' | 'OnceAYear' | 'No'; active: boolean; buttons: StateButton[] }
export interface StateRow { key: string; line: string | null; rule: StateRule; saved: boolean; code: StateRule }
export interface StatesData { states: StateRow[]; buttonKeys: string[] }

/** 10.12 round 2 (item 39): the card's 👍👎. */
export interface FeedbackItem { id: number; createdAt: string; intent: string; thumbs: number; reason: string | null; answerText: string | null; userId: number }
export interface FeedbackData { counts: { intent: string; up: number; down: number }[]; items: FeedbackItem[] }

/** 10.12 round 2 (item 30): sample customers for trying a prompt draft. */
export interface Sample { key: string; name: string; typeKey: string; dataText: string; updatedAt: string }
export interface SampleAction { key: string; label: string; request: string }
export interface SamplesData { samples: Sample[]; actions: SampleAction[]; drafts: string[]; runCostUsd: number }
export interface SampleAnswer { text: string | null; costUsd: number | null; failed: boolean }
export interface SampleRun { active: SampleAnswer; draft: SampleAnswer }

export const agentSettingsApi = {
  feedback: (intent?: string) =>
    axiosClient.get<FeedbackData>('/api/admin/agent-settings/feedback', { params: intent ? { intent } : {} }).then((r) => r.data),
  samples: () => axiosClient.get<SamplesData>('/api/admin/agent-settings/samples').then((r) => r.data),
  saveSample: (key: string, body: { name: string; typeKey: string; dataText: string }) =>
    axiosClient.put<Sample>(`/api/admin/agent-settings/samples/${encodeURIComponent(key)}`, body).then((r) => r.data),
  runSample: (sampleKey: string, action: string, request?: string) =>
    axiosClient.post<SampleRun>('/api/admin/agent-settings/samples/run', { sampleKey, action, request }, { timeout: 120000 }).then((r) => r.data),
  states: () => axiosClient.get<StatesData>('/api/admin/agent-settings/states').then((r) => r.data),
  setState: (key: string, rule: StateRule) => axiosClient.put(`/api/admin/agent-settings/states/${encodeURIComponent(key)}`, rule),
  resetState: (key: string) => axiosClient.delete(`/api/admin/agent-settings/states/${encodeURIComponent(key)}`),
  get: () => axiosClient.get<AgentSettings>('/api/admin/agent-settings').then((r) => r.data),
  setSetting: (key: string, value: string) => axiosClient.put(`/api/admin/agent-settings/settings/${encodeURIComponent(key)}`, { value }),
  setText: (key: string, value: string) => axiosClient.put(`/api/admin/agent-settings/texts/${encodeURIComponent(key)}`, { value }),
  setListItem: (listKey: string, itemKey: string, label: string, isActive: boolean) =>
    axiosClient.put(`/api/admin/agent-settings/lists/${encodeURIComponent(listKey)}/${encodeURIComponent(itemKey)}`, { label, isActive }),
  /** AI-25: a new ready question on a Today smart screen (general_chips.{screen}); position 1 = first. */
  addListItem: (listKey: string, body: { itemKey: string; label: string; isActive?: boolean; position?: number }) =>
    axiosClient.post(`/api/admin/agent-settings/lists/${encodeURIComponent(listKey)}`, body),
  removeListItem: (listKey: string, itemKey: string) =>
    axiosClient.delete(`/api/admin/agent-settings/lists/${encodeURIComponent(listKey)}/${encodeURIComponent(itemKey)}`),
  /** Every item key of the list, once, in the new order. */
  orderList: (listKey: string, itemKeys: string[]) =>
    axiosClient.put(`/api/admin/agent-settings/lists/${encodeURIComponent(listKey)}/order`, { itemKeys }),
};
