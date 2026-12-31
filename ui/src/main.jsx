import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';

const SCRIPTS = [
  ['containers', '1. Network is running'], ['fabricDemo', '2. Fabric demo'],
  ['check', '3. Check hashes'], ['tamper', '4. Tamper test'],
  ['hederaTest', '5. Contract tests'], ['hederaDemo', '6. Hedera demo'],
  ['fabricRace', '7. Fabric: 5 at once'], ['hederaRace', '8. Hedera: 5 at once'],
];
const ACTIONS = [
  ['RegisterParcel', 'Register', (f) => [f.id, f.owner, f.area, f.deed]],
  ['UpdateDeed', 'Update deed', (f) => [f.id, f.deed]],
  ['Encumber', 'Mortgage', (f) => [f.id, f.bank]],
  ['Release', 'Release', (f) => [f.id]],
  ['RequestSale', 'Request sale', (f) => [f.id, f.buyer]],
  ['ApproveSale', 'Approve sale', (f) => [f.id]],
];
const LABELS = { id: 'Parcel ID', owner: 'Owner', area: 'Area m²', deed: 'Deed hash', bank: 'Bank', buyer: 'Buyer' };

const linkify = (text) => text.split(/(https:\/\/hashscan\.io\S+)/).map((part, i) =>
  i % 2 ? <a key={i} href={part} target="_blank" rel="noreferrer">{part}</a> : part);

function App() {
  const [f, setF] = useState({ id: 'P100', owner: 'owner-A', area: '250', deed: 'deed-v1', bank: 'BankX', buyer: 'owner-B' });
  const [log, setLog] = useState('Press a button.\n');
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState(false);
  const add = (t) => setLog((l) => l + t);
  const post = (url, body) => fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

  const guard = async (work) => {
    setBusy(true);
    try { await work(); } catch (e) { add(`${e.message}\n`); } finally { setBusy(false); }
  };

  const run = (name) => guard(async () => {
    setLog('');
    const res = await post('/api/run', { name, id: f.id });
    const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
    for (let r = await reader.read(); !r.done; r = await reader.read()) add(r.value);
  });

  const load = async () => {
    const res = await fetch(`/api/parcel/${encodeURIComponent(f.id)}`);
    const body = await res.json();
    setData(res.ok ? body : null);
    if (!res.ok) add(`${body.error}\n`);
  };

  const act = (fn, args) => guard(async () => {
    add(`\n> ${fn}(${args.join(', ')})\n`);
    const body = await (await post('/api/tx', { fn, args })).json();
    add(body.error ? `REFUSED: ${body.error}\n` : `OK  tx ${body.txId}\nsha256 ${body.hash}\nHCS message #${body.seq}\n`);
    await load();
  });

  return (
    <main>
      <h1>Land Registry · Fabric + Hedera · Team C1</h1>
      <section>
        <h2>Demo scripts</h2>
        {SCRIPTS.map(([name, label]) => <button key={name} disabled={busy} onClick={() => run(name)}>{label}</button>)}
      </section>
      <section>
        <h2>Fabric parcel</h2>
        {Object.keys(LABELS).map((k) => (
          <label key={k}>{LABELS[k]}<input value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} /></label>
        ))}
        <div>
          {ACTIONS.map(([fn, label, args]) => <button key={fn} disabled={busy} onClick={() => act(fn, args(f))}>{label}</button>)}
          <button disabled={busy} onClick={() => guard(load)}>Read</button>
        </div>
        {data && <>
          <p><b>{data.parcel.status}</b> · owner {data.parcel.ownerId}</p>
          <table><tbody>
            {data.history.map((h) => <tr key={h.txId}><td>{h.txId.slice(0, 16)}…</td><td>{h.record?.status}</td><td>{h.record?.ownerId}</td><td>{h.record?.deedHash}</td></tr>)}
          </tbody></table>
        </>}
      </section>
      <section>
        <h2>Terminal {busy && '(running…)'}</h2>
        <pre>{linkify(log)}</pre>
      </section>
    </main>
  );
}

createRoot(document.getElementById('root')).render(<App />);
