/* eslint-disable react/prop-types -- Internal props are supplied by App.jsx. */
import { useMemo, useState } from 'react';
import { analyzeSharedConnections, analyzePersistence, parseUsernameList } from '../utils/socialAnalysis.js';
import './AdvancedAnalysis.css';

const PAGE_SIZE = 50;
const MAX_LISTS = 20;
const freshRow = id => ({ id, text: '', empty: false });
const percentage = (count, total) => total ? `${(100 * count / total).toFixed(1)}%` : 'N/A';

function FrequencyTable({ rows, label }) {
  const [query, setQuery] = useState('');
  const [limit, setLimit] = useState(PAGE_SIZE);
  const filtered = useMemo(() => rows.filter(row => row.username.includes(query.trim().replace(/^@/, '').toLowerCase())), [rows, query]);
  return <div className="fd-analysis-results">
    <h3>{label}</h3>
    <p className="fd-analysis-muted">{rows.length.toLocaleString()} distinct accounts</p>
    <label className="fd-analysis-label">Search usernames
      <input value={query} onChange={e => { setQuery(e.target.value); setLimit(PAGE_SIZE); }} placeholder="@username" />
    </label>
    <div className="fd-analysis-table-scroll">
      <table className="fd-analysis-table">
        <thead><tr><th scope="col">Account</th><th scope="col">Appearances</th><th scope="col">Observed share</th></tr></thead>
        <tbody>{filtered.slice(0, limit).map(row => <tr key={row.username}>
          <td>@{row.username}</td><td>{row.count}/{row.total}</td><td>{percentage(row.count, row.total)}</td>
        </tr>)}</tbody>
      </table>
    </div>
    {!filtered.length && <p className="fd-analysis-muted">No accounts match this view.</p>}
    {filtered.length > limit && <button type="button" className="fd-analysis-secondary" onClick={() => setLimit(n => n + PAGE_SIZE)}>Show {Math.min(PAGE_SIZE, filtered.length - limit)} more</button>}
  </div>;
}

export default function AdvancedAnalysis({ snapshots, currentFollowers, currentFollowing, xFollowers, xFollowing }) {
  const [tab, setTab] = useState('shared');
  const [platform, setPlatform] = useState('instagram');
  const [direction, setDirection] = useState('following');
  const [rows, setRows] = useState([freshRow(1), freshRow(2)]);
  const [confirmed, setConfirmed] = useState(false);
  const [sharedResult, setSharedResult] = useState(null);
  const [sharedError, setSharedError] = useState('');
  const [sharedVersion, setSharedVersion] = useState(0);
  const [selectedIds, setSelectedIds] = useState([]);
  const [sameAccount, setSameAccount] = useState(false);

  // Keep historical data local and only include explicitly selected snapshots.
  const eligibleSnapshots = useMemo(() => snapshots.filter(s => s && s.id && Array.isArray(s.followers)), [snapshots]);
  const selectedSnapshots = useMemo(() => eligibleSnapshots.filter(s => selectedIds.includes(s.id)), [eligibleSnapshots, selectedIds]);
  const persistence = useMemo(() => sameAccount && selectedSnapshots.length >= 2
    ? analyzePersistence(selectedSnapshots.map(s => s.followers)) : null, [selectedSnapshots, sameAccount]);
  const loadedList = platform === 'x' ? (direction === 'following' ? xFollowing : xFollowers)
    : (direction === 'following' ? currentFollowing : currentFollowers);

  const loadedText = useMemo(() => (loadedList || []).join('\n'), [loadedList]);

  function invalidateShared() { setSharedResult(null); setSharedError(''); setConfirmed(false); }
  function updateRow(id, changes) {
    setRows(previous => previous.map(row => row.id === id ? { ...row, ...changes } : row));
    invalidateShared();
  }
  function addRow() {
    if (rows.length >= MAX_LISTS) return;
    setRows(previous => [...previous, freshRow(Math.max(...previous.map(row => row.id)) + 1)]);
    invalidateShared();
  }
  function removeRow(id) {
    if (rows.length <= 2) return;
    setRows(previous => previous.filter(row => row.id !== id));
    invalidateShared();
  }
  function analyze() {
    if (!confirmed) return;
    const parsed = rows.map(row => parseUsernameList(row.text, platform));
    for (let i = 0; i < rows.length; i++) {
      if (parsed[i].invalid.length) {
        setSharedError(`List ${i + 1} contains ${parsed[i].invalid.length} invalid username(s). Use plain usernames, not links or raw archive data.`);
        return;
      }
      if (!parsed[i].usernames.length && !rows[i].empty) {
        setSharedError(`List ${i + 1} is blank. Enter usernames or explicitly mark it as an observed empty list.`);
        return;
      }
    }
    setSharedResult(analyzeSharedConnections(parsed.map(row => row.usernames), platform));
    setSharedVersion(v => v + 1);
    setSharedError('');
  }
  function loadExample() {
    setRows([{id: 1, text: 'Alex\nSarah\nJohn\n@ALEX', empty: false},
      {id: 2, text: 'alex\nSarah\nEmma', empty: false},
      {id: 3, text: 'Alex\nMichael\nJohn', empty: false}]);
    invalidateShared();
  }

  return <section className="fd-analysis" id="advanced-analysis">
    <div className="fd-analysis-heading">
      <span className="eyebrow">Advanced insights</span>
      <h2>Shared connections &amp; follower persistence</h2>
      <p>Discover overlap between lists and recurring connections across observations. All analysis stays in this browser.</p>
    </div>
    <div className="fd-analysis-tabs" role="group" aria-label="Analysis mode">
      <button type="button" aria-pressed={tab === 'shared'} onClick={() => setTab('shared')}>Shared connections</button>
      <button type="button" aria-pressed={tab === 'history'} onClick={() => setTab('history')}>Follower persistence</button>
    </div>
    {tab === 'shared' ? <div className="fd-analysis-panel">
      <h3>Compare distinct accounts on one platform</h3>
      <p className="fd-analysis-muted">Use one voluntarily provided list per account, with the same list direction. Paste plain usernames separated by lines, commas, or spaces. Duplicate spellings within a list count once; occurrences across lists count separately.</p>
      <div className="fd-analysis-options">
        <label className="fd-analysis-label">Platform
          <select aria-label="Platform" value={platform} onChange={e => { setPlatform(e.target.value); invalidateShared(); }}><option value="instagram">Instagram</option><option value="x">Twitter / X</option></select>
        </label>
        <label className="fd-analysis-label">List direction
          <select aria-label="List direction" value={direction} onChange={e => { setDirection(e.target.value); invalidateShared(); }}><option value="following">Following (common interests / connections)</option><option value="followers">Followers (shared audiences)</option></select>
        </label>
      </div>
      <button type="button" className="fd-analysis-secondary" onClick={loadExample}>Load synthetic example</button>
      <div className="fd-analysis-lists">
        {rows.map((row, index) => <div className="fd-analysis-list" key={row.id}>
          <label className="fd-analysis-label">List {index + 1}
            <textarea aria-label={`List ${index + 1}`} rows={5} value={row.text} disabled={row.empty} placeholder={'alex\nsarah\njohn'} onChange={e => updateRow(row.id, { text: e.target.value })} />
          </label>
          <label className="fd-analysis-check"><input type="checkbox" checked={row.empty} disabled={!!row.text.trim()} onChange={e => updateRow(row.id, {empty: e.target.checked})} /> Observed empty list</label>
          <div className="fd-analysis-actions">
            {!!loadedList?.length && <button type="button" className="fd-analysis-secondary" onClick={() => updateRow(row.id, {text: loadedText, empty: false})}>Use current uploaded {direction}</button>}
            {rows.length > 2 && <button type="button" className="fd-analysis-secondary" onClick={() => removeRow(row.id)}>Remove list {index + 1}</button>}
          </div>
        </div>)}
      </div>
      <button type="button" className="fd-analysis-secondary" disabled={rows.length >= MAX_LISTS} onClick={addRow}>Add another list ({rows.length}/{MAX_LISTS})</button>
      <label className="fd-analysis-check fd-analysis-confirm"><input type="checkbox" checked={confirmed} onChange={e => {setConfirmed(e.target.checked); setSharedResult(null); setSharedError('');}} /> I have permission to analyze these lists, and each list represents a different account on the selected platform with the selected direction.</label>
      <button type="button" className="fd-analysis-primary" disabled={!confirmed} onClick={analyze}>Analyze shared connections</button>
      {sharedError && <p role="alert" className="fd-analysis-error">{sharedError}</p>}
      {sharedResult && <div aria-live="polite">
        <FrequencyTable key={sharedVersion} rows={sharedResult.frequency} label="Connection frequency (multiset)" />
        <h3>Pairwise {direction === 'followers' ? 'audience' : 'following'} overlap (Jaccard)</h3>
        <p className="fd-analysis-muted">Shared unique accounts ÷ combined unique accounts. Two observed empty lists have no defined similarity.</p>
        <div className="fd-analysis-table-scroll"><table className="fd-analysis-table">
          <thead><tr><th scope="col">Lists</th><th scope="col">Shared</th><th scope="col">Combined unique</th><th scope="col">Similarity</th></tr></thead>
          <tbody>{sharedResult.overlaps.map(pair => <tr key={`${pair.first}-${pair.second}`}><td>{pair.first + 1} &amp; {pair.second + 1}</td><td>{pair.shared}</td><td>{pair.union}</td><td>{pair.similarity === null ? 'N/A' : `${(100 * pair.similarity).toFixed(1)}%`}</td></tr>)}</tbody>
        </table></div>
        <p className="fd-analysis-muted">Overlap alone does not establish friendship, shared interests, or influence.</p>
      </div>}
    </div> : <div className="fd-analysis-panel">
      <h3>Follower persistence across Instagram snapshots</h3>
      <p className="fd-analysis-muted">Select at least two distinct saved observations of the same Instagram account. This measures appearances in the selected snapshots, not uninterrupted following or a prediction of future behavior.</p>
      {eligibleSnapshots.length < 2 ? <p className="fd-analysis-muted">Save at least two Instagram follower snapshots using the existing snapshot tool first.</p> : <>
        <div className="fd-analysis-snapshots">{eligibleSnapshots.map(snapshot => <label className="fd-analysis-check" key={snapshot.id}>
          <input type="checkbox" checked={selectedIds.includes(snapshot.id)} onChange={e => {
            const checked = e.target.checked;
            setSelectedIds(previous => checked ? [...previous, snapshot.id] : previous.filter(id => id !== snapshot.id)); setSameAccount(false);
          }} /> <span>{snapshot.name || 'Untitled snapshot'} · {snapshot.createdAt ? new Date(snapshot.createdAt).toLocaleString() : 'Unknown date'} · {snapshot.followers.length} entries</span>
        </label>)}</div>
        <p className="fd-analysis-muted">{selectedSnapshots.length} selected</p>
        <label className="fd-analysis-check fd-analysis-confirm"><input type="checkbox" checked={sameAccount} disabled={selectedSnapshots.length < 2} onChange={e => setSameAccount(e.target.checked)} /> These are distinct, complete follower observations of the same Instagram account.</label>
        {persistence && <FrequencyTable rows={persistence} label="Observed follower persistence (multiset)" />}
      </>}
    </div>}
  </section>;
}
