import { useEffect, useState } from 'react';
import styled from 'styled-components';
import { agentSettingsApi, type FeedbackData } from '../api/agentSettingsApi';

const Card = styled.div`background: #fff; border-radius: 12px; border: 1px solid #e2e8f0; padding: 0.75rem 1rem; margin-bottom: 0.6rem;`;
const Chips = styled.div`display: flex; gap: 0.4rem; flex-wrap: wrap; margin-bottom: 0.75rem;`;
const Chip = styled.button<{ $on?: boolean }>`
  padding: 0.3rem 0.65rem; border-radius: 999px; font-size: 0.8rem; cursor: pointer;
  border: 1px solid ${(p) => (p.$on ? '#3b82f6' : '#e2e8f0')}; background: ${(p) => (p.$on ? '#eff6ff' : '#fff')}; color: #0f172a;
`;
const Head = styled.div`display: flex; gap: 0.6rem; align-items: center; flex-wrap: wrap; font-size: 0.8rem; color: #64748b;`;
const Text = styled.p`margin: 0.4rem 0 0; font-size: 0.875rem; color: #0f172a; white-space: pre-wrap; word-break: break-word;`;
const Muted = styled.p`color: #64748b; font-size: 0.875rem;`;
const ErrorText = styled.p`color: #b91c1c; font-size: 0.875rem;`;

const REASONS: Record<string, string> = { wrong: 'לא נכון', irrelevant: 'לא רלוונטי', unclear: 'לא ברור', tone: 'הטון', other: 'אחר' };

/**
 * 10.12 round 2 (item 39): the 👍👎 users gave the card's answers — how many of each per intent, and every rating with its
 * reason and the answer, newest first, filtered by intent.
 */
export default function CardFeedback() {
  const [data, setData] = useState<FeedbackData | null>(null);
  const [intent, setIntent] = useState<string>('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setError(null);
    agentSettingsApi.feedback(intent || undefined).then(setData).catch(() => setError('לא הצלחתי לטעון את הדירוגים'));
  }, [intent]);

  if (error) return <ErrorText>{error}</ErrorText>;
  if (!data) return <Muted>טוען…</Muted>;
  const total = data.counts.reduce((n, c) => n + c.up + c.down, 0);
  return (
    <div>
      <Chips>
        <Chip $on={intent === ''} onClick={() => setIntent('')}>הכל ({total})</Chip>
        {data.counts.map((c) => (
          <Chip key={c.intent} $on={intent === c.intent} onClick={() => setIntent(c.intent)}>
            {c.intent} · 👍 {c.up} · 👎 {c.down}
          </Chip>
        ))}
      </Chips>
      {data.items.length === 0 && <Muted>עוד אין דירוגים.</Muted>}
      {data.items.map((f) => (
        <Card key={f.id}>
          <Head>
            <span>{new Date(f.createdAt).toLocaleString('he-IL', { dateStyle: 'short', timeStyle: 'short' })}</span>
            <span>{f.intent}</span>
            <span>{f.thumbs > 0 ? '👍' : '👎'}</span>
            {f.reason && <span>סיבה: {REASONS[f.reason] ?? f.reason}</span>}
            <span>משתמש {f.userId}</span>
          </Head>
          {f.answerText && <Text>{f.answerText}</Text>}
        </Card>
      ))}
    </div>
  );
}
