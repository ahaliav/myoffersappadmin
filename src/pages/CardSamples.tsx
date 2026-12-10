import { useEffect, useState } from 'react';
import styled from 'styled-components';
import { Play, Save } from 'lucide-react';
import { agentSettingsApi, type Sample, type SampleRun, type SamplesData } from '../api/agentSettingsApi';

const Card = styled.div`background: #fff; border-radius: 12px; border: 1px solid #e2e8f0; padding: 0.75rem 1rem; margin-bottom: 0.75rem;`;
const Row = styled.div`display: flex; gap: 0.6rem; align-items: center; flex-wrap: wrap; margin-top: 0.5rem;`;
const Title = styled.strong`font-size: 0.95rem; color: #0f172a;`;
const Muted = styled.span`color: #64748b; font-size: 0.8rem;`;
const Input = styled.input`padding: 0.35rem 0.55rem; border: 1px solid #e2e8f0; border-radius: 8px; font-size: 0.85rem; min-width: 0; flex: 1 1 14rem;`;
const Select = styled.select`padding: 0.35rem 0.55rem; border: 1px solid #e2e8f0; border-radius: 8px; font-size: 0.85rem;`;
const Area = styled.textarea`width: 100%; box-sizing: border-box; min-height: 7rem; padding: 0.5rem; border: 1px solid #e2e8f0; border-radius: 8px; font-size: 0.8rem; font-family: inherit; direction: rtl;`;
const Btn = styled.button`
  display: inline-flex; align-items: center; gap: 0.3rem; padding: 0.35rem 0.7rem; background: #3b82f6; color: #fff; border: none;
  border-radius: 8px; font-size: 0.8rem; cursor: pointer; &:disabled { opacity: 0.5; cursor: not-allowed; }
`;
const Ghost = styled(Btn)`background: #fff; color: #334155; border: 1px solid #e2e8f0;`;
const Pair = styled.div`display: grid; grid-template-columns: 1fr 1fr; gap: 0.6rem; margin-top: 0.6rem; @media (max-width: 720px) { grid-template-columns: 1fr; }`;
const Answer = styled.div<{ $draft?: boolean }>`
  border: 1px solid ${(p) => (p.$draft ? '#93c5fd' : '#e2e8f0')}; background: ${(p) => (p.$draft ? '#eff6ff' : '#f8fafc')};
  border-radius: 8px; padding: 0.5rem 0.6rem; font-size: 0.85rem; white-space: pre-wrap; word-break: break-word;
`;
const Label = styled.div`font-size: 0.75rem; color: #64748b; margin-bottom: 0.25rem;`;
const Bar = styled.div`display: flex; gap: 0.6rem; align-items: center; flex-wrap: wrap; margin-bottom: 0.75rem;`;
const ErrorText = styled.p`color: #b91c1c; font-size: 0.875rem;`;

const TYPES: Record<string, string> = { private: 'פרטי', vaad: 'ועד בית', business: 'עסק', contractor: 'קבלן', other: 'אחר' };
const money = (n: number | null | undefined) => (n == null ? '—' : `$${n.toFixed(4)}`);

/**
 * 10.12 round 2 (item 30): try a prompt change on fixed sample customers before users get it. Each sample's data is what the
 * AI reads (edit and save it here); pick an action and "נסה על דוגמה" runs the published prompt and the drafts side by side.
 * "הרץ הכל" says what it will cost first. Nothing here reads or writes a real customer.
 */
export default function CardSamples() {
  const [data, setData] = useState<SamplesData | null>(null);
  const [edits, setEdits] = useState<Record<string, Sample>>({});
  const [action, setAction] = useState<Record<string, string>>({});
  const [request, setRequest] = useState<Record<string, string>>({});
  const [runs, setRuns] = useState<Record<string, SampleRun | 'running' | 'failed'>>({});
  const [error, setError] = useState<string | null>(null);
  const [confirmAll, setConfirmAll] = useState(false);

  useEffect(() => { agentSettingsApi.samples().then(setData).catch(() => setError('לא הצלחתי לטעון את הדוגמאות')); }, []);
  if (error) return <ErrorText>{error}</ErrorText>;
  if (!data) return <Muted>טוען…</Muted>;

  const actionOf = (key: string) => action[key] ?? data.actions[0]?.key ?? 'write_message';
  const run = async (s: Sample) => {
    setRuns((r) => ({ ...r, [s.key]: 'running' }));
    try {
      const result = await agentSettingsApi.runSample(s.key, actionOf(s.key), request[s.key] || undefined);
      setRuns((r) => ({ ...r, [s.key]: result }));
    } catch { setRuns((r) => ({ ...r, [s.key]: 'failed' })); }
  };
  const runAll = async () => {
    setConfirmAll(false);
    for (const s of data.samples) await run(s);
  };
  const save = async (key: string) => {
    const e = edits[key];
    if (!e) return;
    const saved = await agentSettingsApi.saveSample(key, { name: e.name, typeKey: e.typeKey, dataText: e.dataText });
    setData({ ...data, samples: data.samples.map((x) => (x.key === key ? saved : x)) });
    setEdits((d) => { const next = { ...d }; delete next[key]; return next; });
  };

  return (
    <div>
      <Bar>
        {!confirmAll && <Btn onClick={() => setConfirmAll(true)}><Play size={14} /> הרץ הכל</Btn>}
        {confirmAll && (
          <>
            <Muted>
              להריץ את כל {data.samples.length} הדוגמאות? {data.samples.length * 2} קריאות ל-AI, בערך ${(data.runCostUsd * data.samples.length).toFixed(3)}.
            </Muted>
            <Btn onClick={runAll}>כן, להריץ</Btn>
            <Ghost onClick={() => setConfirmAll(false)}>ביטול</Ghost>
          </>
        )}
        <Muted>
          {data.drafts.length === 0
            ? 'אין עכשיו טיוטה בפרומפטים של הכרטיס: שני הצדדים יהיו זהים. עורכים טיוטה ב"כתיבה עם AI" (client_agent).'
            : `טיוטות פתוחות: ${data.drafts.join(', ')}`}
        </Muted>
        <Muted>כל ניסיון = 2 קריאות, בערך {money(data.runCostUsd)}</Muted>
      </Bar>
      {data.samples.map((s) => {
        const e = edits[s.key] ?? s;
        const dirty = !!edits[s.key];
        const r = runs[s.key];
        return (
          <Card key={s.key}>
            <Row style={{ marginTop: 0 }}>
              <Title>{s.name}</Title>
              <Muted>{TYPES[s.typeKey] ?? s.typeKey} · {s.key}</Muted>
            </Row>
            <Row>
              <Input aria-label="שם" value={e.name} onChange={(ev) => setEdits((d) => ({ ...d, [s.key]: { ...e, name: ev.target.value } }))} />
              <Select aria-label="סוג" value={e.typeKey} onChange={(ev) => setEdits((d) => ({ ...d, [s.key]: { ...e, typeKey: ev.target.value } }))}>
                {Object.entries(TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </Select>
            </Row>
            <Row><Area aria-label="נתוני הלקוח" value={e.dataText} onChange={(ev) => setEdits((d) => ({ ...d, [s.key]: { ...e, dataText: ev.target.value } }))} /></Row>
            <Row>
              <Ghost disabled={!dirty} onClick={() => save(s.key)}><Save size={14} /> שמור נתונים</Ghost>
              <Select aria-label="פעולה" value={actionOf(s.key)} onChange={(ev) => setAction((a) => ({ ...a, [s.key]: ev.target.value }))}>
                {data.actions.map((a) => <option key={a.key} value={a.key}>{a.label}</option>)}
              </Select>
              <Input aria-label="הבקשה" placeholder={data.actions.find((a) => a.key === actionOf(s.key))?.request}
                value={request[s.key] ?? ''} onChange={(ev) => setRequest((q) => ({ ...q, [s.key]: ev.target.value }))} />
              <Btn disabled={r === 'running'} onClick={() => run(s)}><Play size={14} /> נסה על דוגמה</Btn>
            </Row>
            {r === 'running' && <Muted>מריץ…</Muted>}
            {r === 'failed' && <ErrorText>הניסיון נכשל. נסה שוב.</ErrorText>}
            {r && typeof r === 'object' && (
              <Pair>
                <div><Label>הגרסה הפעילה · {money(r.active.costUsd)}</Label><Answer>{r.active.failed ? 'נכשל' : r.active.text}</Answer></div>
                <div><Label>הטיוטה · {money(r.draft.costUsd)}</Label><Answer $draft>{r.draft.failed ? 'נכשל' : r.draft.text}</Answer></div>
              </Pair>
            )}
          </Card>
        );
      })}
    </div>
  );
}
