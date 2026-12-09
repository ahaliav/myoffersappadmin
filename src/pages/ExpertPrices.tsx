import { useCallback, useEffect, useState } from 'react';
import styled from 'styled-components';
import { Check, X, Pencil, Search, Plus, ExternalLink, RefreshCw } from 'lucide-react';
import axiosClient from '../api/axiosClient';
import { apiErrorMessage } from '../api/aiSettingsApi';
import {
  expertPricesApi,
  type PriceRange,
  type PriceRangeInput,
  type PriceStatus,
  type SearchesState,
} from '../api/expertPricesApi';

// ---------------------------------------------------------------------------------------------
// "מחירי המומחה" (9.12 evening, Joshua): no nightly search and no approving every work. A quote line with no market price
// is searched when the quote is checked; with 3 sites or more its market middle (leaning up) is used at once and saved
// for everyone. This page shows what was found, lets the admin fix or reject a range, and holds the limits.
// ---------------------------------------------------------------------------------------------

const money = (n: number) => `${Math.round(n).toLocaleString('he-IL')} ₪`;
const shortDate = (iso: string | null | undefined) => (iso ? new Date(iso).toLocaleDateString('he-IL', { day: 'numeric', month: 'numeric' }) : '—');
const today = () => new Date().toISOString().slice(0, 10);

const STATUS_LABEL: Record<PriceStatus, string> = { pending: 'ממתין', approved: 'מאושר', rejected: 'נדחה' };
const ORIGIN_LABEL: Record<PriceRange['origin'], string> = { nightly: 'חיפוש לילי', quote: 'מבדיקת הצעה', admin: 'הוזן ידנית', upload: 'מחירון' };
const RESULT_LABEL: Record<string, string> = { approved: 'נמצא טווח ונכנס לשימוש', pending: 'נמצא טווח, פחות מ־3 אתרים, ממתין', nothing: 'לא נמצאו מחירים אמיתיים', error: 'שגיאה' };

/** Anthropic web search: $10 for 1,000 searches (the tokens of the cheap model come on top, a few cents a night). */
const SEARCH_USD = 0.01;

const PageWrap = styled.div`
  direction: rtl;
  text-align: right;
  max-width: 1100px;
`;

const Title = styled.h1`
  margin: 0 0 0.35rem;
  font-size: 1.75rem;
  font-weight: 700;
  color: #0f172a;
`;

const Lead = styled.p`
  margin: 0 0 1.25rem;
  color: #475569;
  line-height: 1.7;
  max-width: 70ch;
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

const Row = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 0.6rem;
  align-items: center;
`;

const Btn = styled.button<{ $variant?: 'primary' | 'secondary' | 'danger' | 'ok' }>`
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.4rem 0.8rem;
  border: none;
  border-radius: 8px;
  font-size: 0.85rem;
  font-weight: 500;
  cursor: pointer;
  white-space: nowrap;
  background: ${({ $variant }) =>
    $variant === 'secondary' ? '#f1f5f9' : $variant === 'danger' ? '#fee2e2' : $variant === 'ok' ? '#dcfce7' : '#3b82f6'};
  color: ${({ $variant }) =>
    $variant === 'secondary' ? '#334155' : $variant === 'danger' ? '#b91c1c' : $variant === 'ok' ? '#166534' : 'white'};
  &:hover:not(:disabled) { filter: brightness(0.95); }
  &:disabled { opacity: 0.55; cursor: not-allowed; }
`;

const Input = styled.input`
  padding: 0.4rem 0.55rem;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  font-size: 0.85rem;
  box-sizing: border-box;
  min-width: 0;
`;

const Select = styled.select`
  padding: 0.4rem 0.55rem;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  font-size: 0.85rem;
`;

const Tabs = styled.div`
  display: flex;
  gap: 0.4rem;
  flex-wrap: wrap;
`;

const Tab = styled.button<{ $on: boolean }>`
  border: 1px solid ${({ $on }) => ($on ? '#3b82f6' : '#e2e8f0')};
  background: ${({ $on }) => ($on ? '#eff6ff' : '#fff')};
  color: ${({ $on }) => ($on ? '#1d4ed8' : '#334155')};
  border-radius: 999px;
  padding: 0.3rem 0.85rem;
  font-size: 0.85rem;
  cursor: pointer;
`;

const TableWrap = styled.div`
  overflow-x: auto;
`;

const Table = styled.table`
  width: 100%;
  border-collapse: collapse;
  font-size: 0.875rem;
  th, td { text-align: right; padding: 0.55rem 0.45rem; border-bottom: 1px solid #e2e8f0; vertical-align: top; }
  th { color: #64748b; font-weight: 600; font-size: 0.8rem; white-space: nowrap; }
  td.n { white-space: nowrap; }
`;

const Chip = styled.span<{ $tone: PriceStatus }>`
  display: inline-block;
  padding: 0.1rem 0.6rem;
  border-radius: 999px;
  font-size: 0.78rem;
  white-space: nowrap;
  background: ${({ $tone }) => ($tone === 'approved' ? '#dcfce7' : $tone === 'pending' ? '#fef3c7' : '#f1f5f9')};
  color: ${({ $tone }) => ($tone === 'approved' ? '#166534' : $tone === 'pending' ? '#92400e' : '#64748b')};
`;

const Warn = styled.span`
  color: #b45309;
  font-size: 0.8rem;
`;

const Banner = styled.div<{ $tone: 'ok' | 'bad' }>`
  padding: 0.6rem 0.85rem;
  border-radius: 8px;
  font-size: 0.85rem;
  background: ${({ $tone }) => ($tone === 'ok' ? '#f0fdf4' : '#fef2f2')};
  border: 1px solid ${({ $tone }) => ($tone === 'ok' ? '#bbf7d0' : '#fecaca')};
  color: ${({ $tone }) => ($tone === 'ok' ? '#166534' : '#991b1b')};
`;

const SourceList = styled.ul`
  margin: 0.3rem 0 0;
  padding-inline-start: 1.1rem;
  font-size: 0.8rem;
  color: #475569;
  a { color: #2563eb; text-decoration: none; display: inline-flex; align-items: center; gap: 0.2rem; }
`;

interface FeatureSetting { key: string; value: string | null }

const NIGHT_KEYS = ['expert_price_live_enabled', 'expert_price_live_per_quote', 'expert_price_live_per_day', 'expert_price_auto_min_sources'] as const;

const emptyInput = (): PriceRangeInput => ({ label: '', low: 0, high: 0, unit: '', source: '', asOf: today() });

function RangeForm({ value, onChange }: { value: PriceRangeInput; onChange: (v: PriceRangeInput) => void }) {
  return (
    <Row>
      <Input aria-label="עבודה" placeholder="עבודה, למשל: איטום גג" value={value.label} style={{ width: '14rem' }}
        onChange={(e) => onChange({ ...value, label: e.target.value })} />
      <Input aria-label="מ־" type="number" placeholder="מ־" value={value.low || ''} style={{ width: '6rem' }}
        onChange={(e) => onChange({ ...value, low: Number(e.target.value) })} />
      <Input aria-label="עד" type="number" placeholder="עד" value={value.high || ''} style={{ width: '6rem' }}
        onChange={(e) => onChange({ ...value, high: Number(e.target.value) })} />
      <Input aria-label="יחידה" placeholder='יחידה (מ"ר, עבודה)' value={value.unit ?? ''} style={{ width: '8rem' }}
        onChange={(e) => onChange({ ...value, unit: e.target.value })} />
      <Input aria-label="מקור" placeholder="מקור" value={value.source} style={{ width: '12rem' }}
        onChange={(e) => onChange({ ...value, source: e.target.value })} />
      <Input aria-label="תאריך" type="date" value={value.asOf} style={{ width: '9.5rem' }}
        onChange={(e) => onChange({ ...value, asOf: e.target.value })} />
    </Row>
  );
}

export default function ExpertPrices() {
  const [tab, setTab] = useState<PriceStatus | 'all'>('approved');
  const [rows, setRows] = useState<PriceRange[] | null>(null);
  const [searches, setSearches] = useState<SearchesState | null>(null);
  const [night, setNight] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [editId, setEditId] = useState<number | null>(null);
  const [edit, setEdit] = useState<PriceRangeInput>(emptyInput());
  const [adding, setAdding] = useState(false);
  const [add, setAdd] = useState<PriceRangeInput>(emptyInput());
  const [searchLabel, setSearchLabel] = useState('');
  const [openSources, setOpenSources] = useState<number | null>(null);
  const [blocked, setBlocked] = useState('');

  const load = useCallback(async () => {
    setError(null);
    try {
      const [list, s, f, b] = await Promise.all([
        expertPricesApi.list(tab),
        expertPricesApi.searches(),
        axiosClient.get<{ settings: FeatureSetting[] }>('/api/admin/feature-settings'),
        expertPricesApi.blockedSites(),
      ]);
      setBlocked(b.data.sites.join(', '));
      setRows(list.data);
      setSearches(s.data);
      setNight(Object.fromEntries(f.data.settings.filter((x) => (NIGHT_KEYS as readonly string[]).includes(x.key)).map((x) => [x.key, x.value ?? ''])));
    } catch (err) {
      setError(apiErrorMessage(err, 'הטעינה נכשלה.'));
    }
  }, [tab]);

  useEffect(() => { void load(); }, [load]);

  const run = async (key: string, action: () => Promise<unknown>, message?: string) => {
    setBusy(key);
    setError(null);
    setDone(null);
    try {
      await action();
      if (message) setDone(message);
      await load();
    } catch (err) {
      setError(apiErrorMessage(err, 'הפעולה נכשלה.'));
    } finally {
      setBusy(null);
    }
  };

  const saveNight = (key: string, value: string) =>
    run(`night-${key}`, () => axiosClient.put(`/api/admin/feature-settings/${encodeURIComponent(key)}`, { value }), 'נשמר.');

  const searchNow = () =>
    run('search', async () => {
      const { data } = await expertPricesApi.searchNow(searchLabel.trim());
      setSearchLabel('');
      setDone(`${RESULT_LABEL[data.result] ?? data.result}. ${data.webSearches} חיפושים.`);
      if (data.result === 'pending' || data.result === 'approved') setTab(data.result);
    });

  const used = searches?.webSearchesThisMonth ?? 0;

  return (
    <PageWrap>
      <Title>מחירי המומחה</Title>
      <Lead>
        כשבודקים הצעה ויש בה שורה בלי מחיר שוק, המערכת מחפשת אותה באינטרנט באותו רגע ושומרת את מה שמצאה לכולם.
        כשיש 3 אתרים ומעלה, הטווח נכנס לשימוש לבד (אמצע השוק, נוטה למעלה). כאן אפשר לתקן או לדחות טווח.
      </Lead>

      {error && <Banner $tone="bad">{error}</Banner>}
      {done && <Banner $tone="ok">{done}</Banner>}

      <Card>
        <CardTitle>חיפוש מחיר בזמן בדיקה</CardTitle>
        <Row>
          <label>
            <Select aria-label="חיפוש בזמן בדיקה" value={night.expert_price_live_enabled || 'on'}
              onChange={(e) => saveNight('expert_price_live_enabled', e.target.value)}>
              <option value="on">פועל</option>
              <option value="off">כבוי</option>
            </Select>
          </label>
          <label>
            עד{' '}
            <Select aria-label="שורות בבדיקה" value={night.expert_price_live_per_quote || '3'}
              onChange={(e) => saveNight('expert_price_live_per_quote', e.target.value)}>
              {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}</option>)}
            </Select>{' '}
            שורות בכל בדיקה
          </label>
          <label>
            עד{' '}
            <Select aria-label="חיפושים ביום" value={night.expert_price_live_per_day || '20'}
              onChange={(e) => saveNight('expert_price_live_per_day', e.target.value)}>
              {[5, 10, 20, 50, 100].map((n) => <option key={n} value={n}>{n}</option>)}
            </Select>{' '}
            חיפושים ביום
          </label>
          <label>
            טווח נכנס לבד מ־{' '}
            <Select aria-label="אתרים לאישור לבד" value={night.expert_price_auto_min_sources || '3'}
              onChange={(e) => saveNight('expert_price_auto_min_sources', e.target.value)}>
              {[2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}</option>)}
            </Select>{' '}
            אתרים
          </label>
        </Row>
        <Muted>
          החודש: {used} חיפושים, בערך ${(used * SEARCH_USD).toFixed(2)} (בלי הטוקנים של המודל, בערך 2–3 סנט לחיפוש).
        </Muted>
        <Row>
          <Input aria-label="עבודה לחיפוש" placeholder="לחפש עכשיו עבודה אחת, למשל: החלפת דוד שמש" value={searchLabel}
            style={{ width: '20rem' }} onChange={(e) => setSearchLabel(e.target.value)} />
          <Btn type="button" onClick={searchNow} disabled={busy !== null || searchLabel.trim().length < 2}>
            {busy === 'search' ? <RefreshCw size={15} /> : <Search size={15} />} חפש עכשיו
          </Btn>
        </Row>
        {busy === 'search' && <Muted>מחפש באינטרנט, זה לוקח עד דקה…</Muted>}
        <Row>
          <label>
            אתרים שלא משתמשים בהם{' '}
            <Input aria-label="אתרים שלא משתמשים בהם" placeholder="למשל: האתר שלך, אתר עם מחירים לא אמינים" value={blocked}
              style={{ width: '24rem' }} onChange={(e) => setBlocked(e.target.value)} />
          </label>
          <Btn type="button" disabled={busy !== null}
            onClick={() => run('blocked', () => expertPricesApi.setBlockedSites(blocked), 'נשמר. החיפוש לא ישתמש באתרים האלה.')}>
            שמור
          </Btn>
        </Row>
        <Muted>אפשר כמה אתרים, עם פסיק ביניהם. החיפוש מתבקש לדלג עליהם, ואם בכל זאת הגיע מחיר מהם, הוא לא נשמר.</Muted>
      </Card>

      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <Tabs>
            {(['pending', 'approved', 'rejected', 'all'] as const).map((t) => (
              <Tab key={t} type="button" $on={tab === t} onClick={() => setTab(t)}>
                {t === 'all' ? 'הכול' : t === 'pending' ? 'ממתינים לאישור' : t === 'approved' ? 'מאושרים' : 'נדחו'}
              </Tab>
            ))}
          </Tabs>
          <Btn type="button" $variant="secondary" onClick={() => { setAdding((a) => !a); setAdd(emptyInput()); }}>
            <Plus size={15} /> הוסף טווח ידנית
          </Btn>
        </Row>

        {adding && (
          <Card style={{ margin: 0, background: '#f8fafc' }}>
            <RangeForm value={add} onChange={setAdd} />
            <Row>
              <Btn type="button" disabled={busy !== null || !add.label.trim() || !add.source.trim() || add.high < add.low || add.high <= 0}
                onClick={() => run('add', async () => { await expertPricesApi.add({ ...add, unit: add.unit || null }); setAdding(false); }, 'הטווח נוסף ומאושר.')}>
                שמור (מאושר)
              </Btn>
              <Btn type="button" $variant="secondary" onClick={() => setAdding(false)}>ביטול</Btn>
            </Row>
          </Card>
        )}

        {rows === null ? (
          <Muted>טוען…</Muted>
        ) : rows.length === 0 ? (
          <Muted>{tab === 'pending' ? 'אין טווחים שממתינים לאישור.' : 'אין טווחים כאן.'}</Muted>
        ) : (
          <TableWrap>
            <Table>
              <thead>
                <tr>
                  <th>עבודה</th>
                  <th>טווח</th>
                  <th>יחידה</th>
                  <th>מקורות</th>
                  <th>תאריך</th>
                  <th>מצב</th>
                  <th>מה לעשות</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) =>
                  editId === r.id ? (
                    <tr key={r.id}>
                      <td colSpan={7}>
                        <RangeForm value={edit} onChange={setEdit} />
                        <Row style={{ marginTop: '0.5rem' }}>
                          <Btn type="button" disabled={busy !== null || !edit.label.trim() || !edit.source.trim() || edit.high < edit.low}
                            onClick={() => run(`edit-${r.id}`, async () => { await expertPricesApi.edit(r.id, { ...edit, unit: edit.unit || null }); setEditId(null); }, 'נשמר.')}>
                            שמור
                          </Btn>
                          <Btn type="button" $variant="secondary" onClick={() => setEditId(null)}>ביטול</Btn>
                        </Row>
                      </td>
                    </tr>
                  ) : (
                    <tr key={r.id}>
                      <td>
                        <strong>{r.label}</strong>
                        {r.note && <div style={{ color: '#64748b', fontSize: '0.8rem' }}>{r.note}</div>}
                      </td>
                      <td className="n">{r.low === r.high ? money(r.low) : `${money(r.low)}–${money(r.high)}`}</td>
                      <td className="n">{r.unit || '—'}</td>
                      <td>
                        <div>{ORIGIN_LABEL[r.origin] ?? r.origin}{r.sourcesCount > 0 ? ` · ${r.sourcesCount} מקורות` : ''}</div>
                        {r.origin !== 'admin' && r.origin !== 'upload' && r.sourcesCount < 2 && <Warn>רק מקור אחד, כדאי לבדוק</Warn>}
                        {r.sources && r.sources.length > 0 && (
                          openSources === r.id ? (
                            <SourceList>
                              {r.sources.map((s) => (
                                <li key={s.url}>
                                  <a href={s.url} target="_blank" rel="noreferrer noopener">{s.name} <ExternalLink size={12} /></a>{' '}
                                  {s.low === s.high ? money(s.low) : `${money(s.low)}–${money(s.high)}`}
                                </li>
                              ))}
                            </SourceList>
                          ) : (
                            <Btn type="button" $variant="secondary" style={{ padding: '0.15rem 0.5rem', marginTop: '0.25rem' }} onClick={() => setOpenSources(r.id)}>
                              הצג מקורות
                            </Btn>
                          )
                        )}
                        {!r.sources?.length && r.source && <div style={{ color: '#64748b', fontSize: '0.8rem' }}>{r.source}</div>}
                      </td>
                      <td className="n">{shortDate(r.asOf)}</td>
                      <td><Chip $tone={r.status}>{STATUS_LABEL[r.status] ?? r.status}</Chip></td>
                      <td>
                        <Row>
                          {r.status !== 'approved' && (
                            <Btn type="button" $variant="ok" disabled={busy !== null} onClick={() => run(`ok-${r.id}`, () => expertPricesApi.approve(r.id), 'אושר. המומחה ישתמש בטווח הזה מעכשיו.')}>
                              <Check size={15} /> אשר
                            </Btn>
                          )}
                          <Btn type="button" $variant="secondary" disabled={busy !== null}
                            onClick={() => { setEditId(r.id); setEdit({ label: r.label, low: r.low, high: r.high, unit: r.unit ?? '', source: r.source, asOf: r.asOf }); }}>
                            <Pencil size={15} /> תקן
                          </Btn>
                          {r.status !== 'rejected' && (
                            <Btn type="button" $variant="danger" disabled={busy !== null} onClick={() => run(`no-${r.id}`, () => expertPricesApi.reject(r.id), 'נדחה.')}>
                              <X size={15} /> דחה
                            </Btn>
                          )}
                        </Row>
                      </td>
                    </tr>
                  ),
                )}
              </tbody>
            </Table>
          </TableWrap>
        )}
      </Card>

      {searches && searches.last.length > 0 && (
        <Card>
          <CardTitle>חיפושים אחרונים</CardTitle>
          <TableWrap>
            <Table>
              <thead>
                <tr><th>מתי</th><th>עבודה</th><th>מה יצא</th><th>חיפושים</th></tr>
              </thead>
              <tbody>
                {searches.last.slice(0, 15).map((s) => (
                  <tr key={s.id}>
                    <td className="n">{new Date(s.createdAt).toLocaleString('he-IL', { dateStyle: 'short', timeStyle: 'short' })}</td>
                    <td>{s.label}</td>
                    <td>{RESULT_LABEL[s.result] ?? s.result}</td>
                    <td className="n">{s.webSearches}</td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </TableWrap>
        </Card>
      )}
    </PageWrap>
  );
}
