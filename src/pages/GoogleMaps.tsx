import { useCallback, useEffect, useState } from 'react';
import styled from 'styled-components';
import { KeyRound, Trash2, PlugZap, CheckCircle2, XCircle, RefreshCw } from 'lucide-react';
import { apiErrorMessage } from '../api/aiSettingsApi';
import { googleMapsApi, type GoogleMapsKeyState, type GoogleMapsTestResult } from '../api/googleMapsApi';

// ---------------------------------------------------------------------------------------------
// Admin "מפות Google" (Joshua 6.12): the server's Google key for travel time and the Google business card.
// It is pasted here instead of the server's .env file. Write-only: the key never comes back to the browser,
// only "מוגדר · …last 4". Same look as the API keys in "הגדרות AI".
// ---------------------------------------------------------------------------------------------

const formatDate = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleString('he-IL', { dateStyle: 'short', timeStyle: 'short' }) : '—';

const PageWrap = styled.div`
  direction: rtl;
  text-align: right;
  max-width: 820px;
`;

const HeaderRow = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  margin-bottom: 1.25rem;
`;

const Title = styled.h1`
  margin: 0;
  font-size: 1.75rem;
  font-weight: 700;
  color: #0f172a;
`;

const Btn = styled.button<{ $variant?: 'primary' | 'secondary' | 'danger' }>`
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.5rem 0.9rem;
  border: none;
  border-radius: 8px;
  font-size: 0.875rem;
  font-weight: 500;
  cursor: pointer;
  white-space: nowrap;
  background: ${({ $variant }) => ($variant === 'secondary' ? '#f1f5f9' : $variant === 'danger' ? '#fee2e2' : '#3b82f6')};
  color: ${({ $variant }) => ($variant === 'secondary' ? '#334155' : $variant === 'danger' ? '#b91c1c' : 'white')};
  &:hover:not(:disabled) { filter: brightness(0.95); }
  &:disabled { opacity: 0.55; cursor: not-allowed; }
`;

const Card = styled.section`
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  box-shadow: 0 1px 3px 0 rgb(0 0 0 / 0.08);
  padding: 1.1rem 1.25rem;
  margin-bottom: 1rem;
  display: grid;
  gap: 0.75rem;
`;

const CardTitle = styled.h2`
  margin: 0;
  font-size: 1.1rem;
  font-weight: 600;
  color: #0f172a;
`;

const Muted = styled.p`
  margin: 0;
  color: #64748b;
  font-size: 0.85rem;
  line-height: 1.6;
`;

const Chip = styled.span<{ $tone?: 'ok' | 'bad' }>`
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  padding: 0.15rem 0.6rem;
  border-radius: 999px;
  font-size: 0.8rem;
  background: ${({ $tone }) => ($tone === 'ok' ? '#dcfce7' : '#fee2e2')};
  color: ${({ $tone }) => ($tone === 'ok' ? '#166534' : '#991b1b')};
`;

const Banner = styled.div<{ $tone: 'ok' | 'bad' }>`
  display: flex;
  align-items: flex-start;
  gap: 0.5rem;
  padding: 0.7rem 0.9rem;
  border-radius: 8px;
  font-size: 0.875rem;
  white-space: pre-line;
  background: ${({ $tone }) => ($tone === 'ok' ? '#f0fdf4' : '#fef2f2')};
  border: 1px solid ${({ $tone }) => ($tone === 'ok' ? '#bbf7d0' : '#fecaca')};
  color: ${({ $tone }) => ($tone === 'ok' ? '#166534' : '#991b1b')};
`;

const Form = styled.form`
  display: flex;
  gap: 0.4rem;
  align-items: center;
  flex-wrap: wrap;
`;

const Input = styled.input`
  width: 22rem;
  max-width: 100%;
  padding: 0.45rem 0.6rem;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  font-size: 0.875rem;
  box-sizing: border-box;
`;

export default function GoogleMaps() {
  const [state, setState] = useState<GoogleMapsKeyState | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [value, setValue] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [test, setTest] = useState<GoogleMapsTestResult | 'running' | null>(null);

  const load = useCallback(async () => {
    setLoadError(null);
    try {
      setState((await googleMapsApi.get()).data);
    } catch (err) {
      setLoadError(apiErrorMessage(err, 'טעינת מצב המפתח נכשלה.'));
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const clearMessages = () => { setError(null); setDone(null); setTest(null); };

  const save = async () => {
    setBusy(true);
    clearMessages();
    try {
      setState((await googleMapsApi.saveApiKey(value.trim())).data);
      setValue('');
      setDone('המפתח נשמר ונכנס לשימוש. כדאי ללחוץ "בדיקת חיבור".');
    } catch (err) {
      setError(apiErrorMessage(err, 'שמירת המפתח נכשלה.'));
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    const after = state?.serverHasKey
      ? 'אחרי המחיקה ישמש שוב המפתח שבשרת.'
      : 'אין מפתח בשרת, ולכן אחרי המחיקה זמן הנסיעה וכרטיס העסק ב-Google יוסתרו.';
    if (!window.confirm(`למחוק את המפתח השמור? ${after}`)) return;
    setBusy(true);
    clearMessages();
    try {
      setState((await googleMapsApi.deleteApiKey()).data);
      setDone('המפתח השמור נמחק.');
    } catch (err) {
      setError(apiErrorMessage(err, 'מחיקת המפתח נכשלה.'));
    } finally {
      setBusy(false);
    }
  };

  const runTest = async () => {
    setError(null);
    setDone(null);
    setTest('running');
    try {
      setTest((await googleMapsApi.test()).data);
    } catch (err) {
      setTest({ ok: false, minutes: null, message: apiErrorMessage(err, 'הבדיקה נכשלה.') });
    }
  };

  const stored = state?.savedKeyExists === true;
  const unreadable = stored && state?.savedKeyReadable === false;
  const source = state?.source ?? 'none';

  let status = null;
  if (state) {
    if (unreadable) status = <Chip $tone="bad">המפתח השמור לא נקרא. יש להדביק אותו שוב</Chip>;
    else if (source === 'database') status = <Chip $tone="ok">מוגדר · <bdi dir="ltr">…{state.savedLast4}</bdi></Chip>;
    else if (source === 'config' || source === 'environment') status = <Chip $tone="ok">מוגדר בשרת</Chip>;
    else status = <Chip $tone="bad">אין מפתח: זמן הנסיעה וכרטיס העסק ב-Google מוסתרים</Chip>;
  }

  return (
    <PageWrap>
      <HeaderRow>
        <Title>מפות Google</Title>
        <Btn type="button" $variant="secondary" onClick={() => void load()} disabled={busy}>
          <RefreshCw size={14} /> רענון
        </Btn>
      </HeaderRow>

      {loadError && <Banner $tone="bad" role="alert"><XCircle size={16} /> {loadError}</Banner>}

      <Card aria-label="מפתח Google של השרת">
        <CardTitle>מפתח Google של השרת</CardTitle>
        <Muted>
          השרת משתמש במפתח הזה כדי לחשב זמן נסיעה מהעסק אל הלקוח, וכדי להביא את כרטיס העסק והביקורות מ-Google.
          זה לא המפתח של המפה באתר, שכבר עובד בנפרד.
        </Muted>
        <Muted>
          מעתיקים את המפתח מ-Google Cloud (פרויקט TooDay, בדף Credentials), מדביקים כאן ולוחצים "שמור". המפתח נשמר
          מוצפן בשרת, ואחרי השמירה רואים רק את 4 התווים האחרונים שלו. מפתח שנשמר כאן קודם למפתח שבקובץ ‎.env של השרת,
          והוא נכנס לשימוש מיד.
        </Muted>

        <div>{status}</div>
        {stored && !unreadable && (
          <Muted style={{ fontSize: '0.8rem' }}>
            נשמר בממשק · {formatDate(state?.savedAt)}{state?.savedBy ? ` · ${state.savedBy}` : ''}
          </Muted>
        )}

        <Form onSubmit={(e) => { e.preventDefault(); if (value.trim()) void save(); }}>
          <Input
            aria-label="מפתח Google חדש"
            type="password"
            autoComplete="new-password"
            spellCheck={false}
            dir="ltr"
            placeholder={stored ? 'הדבקת מפתח חדש להחלפה' : 'הדבקת המפתח (מתחיל ב-AIza)'}
            value={value}
            disabled={busy}
            onChange={(e) => { setValue(e.target.value); clearMessages(); }}
          />
          <Btn type="submit" $variant="primary" disabled={busy || !value.trim()}>
            <KeyRound size={14} /> שמור
          </Btn>
          {stored && (
            <Btn type="button" $variant="danger" disabled={busy} onClick={() => void remove()}>
              <Trash2 size={14} /> מחק
            </Btn>
          )}
          <Btn
            type="button" $variant="secondary"
            disabled={busy || test === 'running' || source === 'none'}
            title="נסיעה אחת מתל אביב לירושלים עם המפתח שבשימוש"
            onClick={() => void runTest()}
          >
            <PlugZap size={14} /> {test === 'running' ? 'בודק…' : 'בדיקת חיבור'}
          </Btn>
        </Form>

        {error && <Banner $tone="bad" role="alert"><XCircle size={16} /> {error}</Banner>}
        {done && <Banner $tone="ok" role="status"><CheckCircle2 size={16} /> {done}</Banner>}
        {test && test !== 'running' && (
          <Banner $tone={test.ok ? 'ok' : 'bad'} role={test.ok ? 'status' : 'alert'}>
            {test.ok ? <CheckCircle2 size={16} /> : <XCircle size={16} />} {test.message}
          </Banner>
        )}
      </Card>
    </PageWrap>
  );
}
