import { useEffect, useState } from 'react';
import styled from 'styled-components';
import { Save, ArrowUp, Trash2, Plus, RotateCcw } from 'lucide-react';
import { agentSettingsApi, type StateRow, type StateRule } from '../api/agentSettingsApi';

const Card = styled.div`background: #fff; border-radius: 12px; border: 1px solid #e2e8f0; padding: 0.75rem 1rem; margin-bottom: 0.6rem;`;
const Row = styled.div`display: flex; gap: 0.6rem; align-items: center; flex-wrap: wrap; margin-top: 0.4rem;`;
const Key = styled.code`font-size: 0.85rem; color: #0f172a; font-weight: 600;`;
const Muted = styled.span`color: #64748b; font-size: 0.8rem;`;
const Input = styled.input`padding: 0.35rem 0.55rem; border: 1px solid #e2e8f0; border-radius: 8px; font-size: 0.85rem;`;
const Select = styled.select`padding: 0.35rem 0.55rem; border: 1px solid #e2e8f0; border-radius: 8px; font-size: 0.85rem;`;
const Btn = styled.button`
  display: inline-flex; align-items: center; gap: 0.3rem; padding: 0.35rem 0.7rem; background: #3b82f6; color: #fff; border: none;
  border-radius: 8px; font-size: 0.8rem; cursor: pointer; &:disabled { opacity: 0.5; cursor: not-allowed; }
`;
const Ghost = styled(Btn)`background: #fff; color: #334155; border: 1px solid #e2e8f0;`;
const ErrorText = styled.p`color: #b91c1c; font-size: 0.875rem;`;

const DOTS: Record<StateRule['dot'], string> = { Yes: 'כן', Once: 'פעם אחת', OnceAYear: 'פעם בשנה', No: 'לא' };

/**
 * 10.12 (card, item 23): the built-in states — urgency (smaller = first), the orange dot, on/off and the buttons, beside the
 * state's line (edited in "טקסטים"). Saving is live at once and kept in "היסטוריה"; "ברירת מחדל" brings back the code's rule.
 */
export default function BuiltInStates() {
  const [rows, setRows] = useState<StateRow[] | null>(null);
  const [keys, setKeys] = useState<string[]>([]);
  const [drafts, setDrafts] = useState<Record<string, StateRule>>({});
  const [saving, setSaving] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState<string | null>(null);

  const load = () => agentSettingsApi.states().then((d) => { setRows(d.states); setKeys(d.buttonKeys); }).catch(() => setError('לא הצלחתי לטעון'));
  useEffect(() => { void load(); }, []);

  const run = async (key: string, action: () => Promise<unknown>) => {
    setSaving(key);
    setError(null);
    try {
      await action();
      setDrafts((d) => { const next = { ...d }; delete next[key]; return next; });
      await load();
    } catch (e: unknown) {
      const err = e as { response?: { data?: { message?: string } } };
      setError(err.response?.data?.message ?? 'השמירה נכשלה');
    } finally {
      setSaving(null);
    }
  };

  if (!rows) return error ? <ErrorText>{error}</ErrorText> : <Muted>טוען…</Muted>;

  return (
    <div>
      <Muted>לכל מצב: דחיפות (מספר קטן = למעלה), נקודה כתומה, פעיל / כבוי והכפתורים בכרטיס. שורת המצב נערכת בלשונית "טקסטים". מצב כבוי לא מופיע בכרטיס.</Muted>
      {error && <ErrorText>{error}</ErrorText>}
      {rows.map((row) => {
        const rule = drafts[row.key] ?? row.rule;
        const set = (next: Partial<StateRule>) => setDrafts((d) => ({ ...d, [row.key]: { ...rule, ...next } }));
        const setButton = (i: number, label: string, key?: string) =>
          set({ buttons: rule.buttons.map((b, j) => (j === i ? { key: key ?? b.key, label } : b)) });
        const changed = !!drafts[row.key];
        const free = keys.filter((k) => !rule.buttons.some((b) => b.key === k));
        return (
          <Card key={row.key} style={{ opacity: rule.active ? 1 : 0.6 }}>
            <Row style={{ marginTop: 0 }}>
              <Key>{row.key}</Key>
              <Muted>{row.saved ? 'נשמר בשלט' : 'ברירת מחדל'}</Muted>
              {row.line && <Muted>· {row.line}</Muted>}
            </Row>
            <Row>
              <label><input type="checkbox" aria-label={`פעיל ${row.key}`} checked={rule.active} onChange={(e) => set({ active: e.target.checked })} /> פעיל</label>
              <label>דחיפות <Input type="number" min={0} max={99} style={{ width: 64 }} aria-label={`דחיפות ${row.key}`} value={rule.order}
                onChange={(e) => set({ order: Number(e.target.value) })} /></label>
              <label>נקודה <Select aria-label={`נקודה ${row.key}`} value={rule.dot} onChange={(e) => set({ dot: e.target.value as StateRule['dot'] })}>
                {Object.entries(DOTS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </Select></label>
            </Row>
            {rule.buttons.map((b, i) => (
              <Row key={b.key}>
                <Muted style={{ minWidth: 150, direction: 'ltr', textAlign: 'left' }}>{b.key}</Muted>
                <Input aria-label={`כפתור ${row.key} ${b.key}`} style={{ minWidth: 220 }} maxLength={40} value={b.label} onChange={(e) => setButton(i, e.target.value)} />
                <Ghost type="button" aria-label={`הזז למעלה ${row.key} ${b.key}`} disabled={i === 0} onClick={() => {
                  const next = [...rule.buttons];
                  [next[i - 1], next[i]] = [next[i], next[i - 1]];
                  set({ buttons: next });
                }}><ArrowUp size={14} /></Ghost>
                <Ghost type="button" aria-label={`מחק כפתור ${row.key} ${b.key}`} onClick={() => set({ buttons: rule.buttons.filter((_, j) => j !== i) })}><Trash2 size={14} /></Ghost>
              </Row>
            ))}
            <Row>
              {rule.buttons.length < 6 && free.length > 0 && (
                <Select aria-label={`הוסף כפתור ${row.key}`} value="" onChange={(e) => {
                  const k = e.target.value;
                  if (!k) return;
                  const known = rows.flatMap((r) => r.code.buttons).find((x) => x.key === k);
                  set({ buttons: [...rule.buttons, { key: k, label: known?.label ?? k }] });
                }}>
                  <option value="">+ הוסף כפתור…</option>
                  {free.map((k) => <option key={k} value={k}>{k}</option>)}
                </Select>
              )}
              <Btn type="button" disabled={!changed || saving === row.key || rule.buttons.some((b) => !b.label.trim())} onClick={() => void run(row.key, () => agentSettingsApi.setState(row.key, rule))}>
                <Save size={14} /> שמור
              </Btn>
              {changed && <Ghost type="button" onClick={() => setDrafts((d) => { const next = { ...d }; delete next[row.key]; return next; })}>בטל שינוי</Ghost>}
              {row.saved && confirmReset !== row.key && (
                <Ghost type="button" disabled={saving === row.key} onClick={() => setConfirmReset(row.key)}><RotateCcw size={14} /> ברירת מחדל</Ghost>
              )}
              {row.saved && confirmReset === row.key && (
                <>
                  <Muted>להחזיר לברירת המחדל של הקוד?</Muted>
                  <Btn type="button" onClick={() => { setConfirmReset(null); void run(row.key, () => agentSettingsApi.resetState(row.key)); }}>כן, להחזיר</Btn>
                  <Ghost type="button" onClick={() => setConfirmReset(null)}>ביטול</Ghost>
                </>
              )}
            </Row>
          </Card>
        );
      })}
      <Muted><Plus size={12} /> כפתור חדש אפשר לבחור רק מתוך הפעולות שהאתר יודע לבצע.</Muted>
    </div>
  );
}
