import {useRef, useState} from 'react';
import type {FormEvent} from 'react';
import {emptyMapping, fields, historyColumns, inspectHistoryFile, mapHistory, maxHistoryBytes, requiredFields} from '../../../reports/history-csv';
import type {ColumnMap, HistoryFile, StageData} from '../../../reports/history-csv';
import type {HistoryBatch, HistoryEvidence, PreviewRow, ReviewPage} from '../../../reports/owner-review';
import {formatMoney} from '../../../reports/owner-metrics';
import type {Save} from './owner-review';
import s from './review.module.css';

const batchHref=(id:string)=>'/reports/review?section=batch&id='+id;
const statusLabels={pending:'Awaiting review',approve:'Approved',discard:'Discarded'};
const resultLabels={create:'New',similar:'Similar',match:'Matched',reject:'Rejected',conflict:'Conflict'};
const issues:Record<string,string>={
  kind:'Use job, quote, invoice or payment.', date:'Use a valid date in YYYY-MM-DD format.',
  customer:'Add a customer name up to 180 characters.', description:'Add a description up to 500 characters.',
  amount:'Check the amount format and units. Use digits without a currency sign or thousands separators.',
  text:'Remove control characters.', reference:'Shorten the status or reference.',
};
function previewMessage(row:PreviewRow) {
  if(row.issue) return issues[row.issue];
  switch(row.result) {
    case 'conflict': return 'This source ID or file row has different details. Nothing will be overwritten.';
    case 'match': return 'Already represented. No copy will be added.';
    case 'similar': return 'Similar details with a different source ID. Confirm these are separate records.';
    default: return 'Ready to include as historical evidence.';
  }
}
function money(row:PreviewRow) {
  return /^-?\d{1,15}$/.test(row.amountCents)?formatMoney(BigInt(row.amountCents)):
    row.amountCents?'Invalid amount':'No amount';
}
function RowDetails({row}:{row:PreviewRow}) {
  return <>
    <p>{row.description||'No description'}</p>
    <p>{row.status||'No status'} · {money(row)}</p>
    {row.externalId&&<small>Source ID {row.externalId}</small>}
    {row.relatedId&&<small>Related record {row.relatedId}</small>}
    <small>Row {row.row} · SHA-256 {row.fingerprint}</small>
  </>;
}

export function HistoryImport({save}:{save:Save}) {
  const [file,setFile]=useState<HistoryFile|null>(null);
  const [mapping,setMapping]=useState<ColumnMap>(emptyMapping);
  const [source,setSource]=useState('');
  const [unit,setUnit]=useState<StageData['amountUnit']>('dollars');
  const [batches,setBatches]=useState<readonly StageData[]>([]);
  const [problem,setProblem]=useState('');
  const [busy,setBusy]=useState(false);
  const opening=useRef(0);
  async function select(picked?:File) {
    const current=++opening.current;
    setProblem('');
    setMapping(emptyMapping);
    setBatches([]);
    setFile(null);
    if(!picked) {setBusy(false);return;}
    setBusy(true);
    try {
      if(picked.size>maxHistoryBytes) throw Error();
      const selected=await inspectHistoryFile(new Uint8Array(await picked.arrayBuffer()));
      if(current===opening.current) setFile(selected);
    } catch {
      if(current===opening.current) setProblem('Choose a UTF-8 CSV up to 5 MB with distinct headers and an equal number of fields in each row.');
    } finally {if(current===opening.current)setBusy(false);}
  }
  function prepare(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if(!file) return;
    setProblem('');
    try {
      setBatches(mapHistory(file,mapping,source,unit));
    } catch(error) {
      const row=error instanceof Error&&/^HISTORY_RESTRICTED_ROW_(\d+)$/.exec(error.message);
      setProblem(row?'Remove long digit sequences, private credentials or oversized fields in row '+row[1]+'.':
        'Use one column per field. Choose a source name and map every required column.');
    }
  }
  return <section className={s.block}>
    <p>Bring in earlier jobs, quotes, invoices and payment evidence. Only approved references appear in history. No sales, receivables or customer records are created.</p>
    <details className={s.import} open>
      <summary>Map a CSV file</summary>
      <form className={s.block} onSubmit={prepare}>
        <p>Use a UTF-8 CSV with a header row. Leave card numbers, credentials and private banking details out of the file. Unmapped columns stay on this device.</p>
        <label>History file<input type="file" accept=".csv,text/csv" onChange={e=>void select(e.target.files?.[0])}/></label>
        {busy&&<p role="status">Checking the file…</p>}
        {file&&<>
          <p>{file.count.toLocaleString('en-US')} rows · {file.headers.length} columns</p>
          <label>Source name<input required maxLength={80} value={source}
            onChange={e=>{setSource(e.target.value);setBatches([]);}}/>
            <small>Use the same source name on repeat imports. Source IDs must identify a single record within it.</small>
          </label>
          <div className={s.mapping}>
            {fields.map(field=><label key={field}>{historyColumns[field]}{!requiredFields.has(field)&&' (optional)'}
              <select required={requiredFields.has(field)} value={mapping[field]??''}
                onChange={e=>{setMapping({...mapping,[field]:e.target.value||null});setBatches([]);}}>
                <option value="">{requiredFields.has(field)?'Choose a column':'Skip this field'}</option>
                {file.headers.map(header=><option key={header} value={header}>{header}</option>)}
              </select>
            </label>)}
            {mapping.amountCents&&<label>Amount format<select value={unit}
              onChange={e=>{setUnit(e.target.value==='dollars'?'dollars':'cents');setBatches([]);}}>
              <option value="dollars">USD with up to two decimals</option><option value="cents">Whole cents</option>
            </select></label>}
          </div>
          <button type="submit" className="secondary">Check mapping</button>
        </>}
        {problem&&<p role="alert">{problem}</p>}
      </form>
      {batches.length>0&&<div className={s.decision}>
        <h2>{batches.length===1?'Ready for preview':'Choose a batch'}</h2>
        <p>Staging saves mapped rows for review. Check matches, errors and possible duplicates before approval.</p>
        {batches.length>1&&<p>The file is split into bounded batches. Preview and approve each separately. Select this same file again to continue at a later row.</p>}
        {batches.map(batch=><button type="button" key={batch.rows[0]!.row}
          onClick={()=>save({kind:'stage',target:null,previous:null,reason:'Stage mapped reference history',data:batch})}>
          Preview {batch.rows.length===1?'row '+batch.rows[0]!.row:'rows '+batch.rows[0]!.row+'–'+batch.rows.at(-1)!.row}
        </button>)}
      </div>}
    </details>
  </section>;
}

export function HistoryBatches({rows}:{rows:readonly HistoryBatch[]}) {
  return rows.map(row=><a href={batchHref(row.id)} className={s.row} key={row.id}>
    <span>{row.source}<small>{row.count} rows · {new Date(row.staged).toLocaleDateString('en-US')}</small></span>
    <strong>{statusLabels[row.status]} <span aria-hidden="true">›</span></strong>
  </a>);
}
export function HistoryRecords({rows}:{rows:readonly HistoryEvidence[]}) {
  return rows.map(({batch,item,source,approved_at})=><details key={batch+'/'+item.row} className={s.entry}>
    <summary><span>{item.customer}<small>{item.occurredOn} · {item.kind} · {source}</small></span>
      <strong>{money(item)}</strong></summary>
    <RowDetails row={item}/>
    <a href={batchHref(batch)}>Batch approved {new Date(approved_at).toLocaleDateString('en-US')}</a>
  </details>);
}

export function HistoryPreview({page,save}:{page:Extract<ReviewPage,{section:'batch'}>;save:Save}) {
  const [confirmed,setConfirmed]=useState(false);
  const [discard,setDiscard]=useState(false);
  const {current,decision}=page;
  const {source,rows,mapping,fileSha256,amountUnit}=current.data;
  const eligible=rows.filter(row=>row.result==='create'||row.result==='similar').length;
  const similar=rows.filter(row=>row.result==='similar').length;
  const matched=rows.filter(row=>row.result==='match').length;
  const skipped=rows.length-eligible-matched;
  function decide(value:'approve'|'discard') {
    save({kind:'decide',target:current.operationId,previous:null,data:{decision:value},
      reason:value==='approve'?'Reviewed mapped records, matches and exceptions for nonposting history':'Discard staged reference history'});
  }
  return <>
    <div className={s.intro}>
      <strong>{statusLabels[decision]} · Reference only</strong>
      <h2>{source}</h2>
      <p>{rows.length} rows · {eligible} eligible · {matched} matched · {skipped} rejected or conflicting</p>
      <p>No updates to existing records. Ledger and receivable effect $0.00.</p>
      <details><summary>Mapping and source</summary>
        <p>Mapping version 1 · {amountUnit==='dollars'?'USD':'USD cents'}</p>
        {fields.map(f=><p key={f}>{historyColumns[f]} — {mapping[f]??'Skipped'}</p>)}
        <small>Batch {current.operationId}</small>
        <small>Original file SHA-256, calculated on import device {fileSha256}</small>
      </details>
    </div>
    <section className={s.block}>
      <h2>Row decisions</h2>
      {rows.map(row=><details key={row.row} className={s.entry} open={row.result!=='create'}>
        <summary><span>{row.row} · {row.customer||'Missing customer'}<small>{row.occurredOn} · {row.kind} · {money(row)}</small></span>
          <strong>{resultLabels[row.result]}</strong></summary>
        <p>{previewMessage(row)}</p>
        <RowDetails row={row}/>
      </details>)}
      {skipped>0&&<p>Correct rejected rows in your source and reimport with the same source name. Existing records remain intact.</p>}
    </section>
    {decision==='pending'?<section className={s.decision}>
      <h2>Confirm this batch</h2>
      {similar>0&&<p>{similar} similar {similar===1?'record needs':'records need'} a distinct source ID. Check each before continuing.</p>}
      {!discard?<><label className={s.check}>
        <input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/>
        I reviewed the decisions and confirm that the eligible rows are separate historical records.
      </label>
      <button type="button" disabled={!confirmed} onClick={()=>decide('approve')}>
        {eligible?'Approve '+eligible+' reference '+(eligible===1?'record':'records'):'Finish review without adding records'}
      </button>
      <button type="button" className="secondary" onClick={()=>setDiscard(true)}>Discard batch…</button></>:
      <>
        <p>Discard this preview? Its review trail remains available. No rows will enter reference history.</p>
        <button type="button" onClick={()=>decide('discard')}>Confirm discard</button>
        <button type="button" className="secondary" onClick={()=>setDiscard(false)}>Keep reviewing</button>
      </>}
    </section>:<div className={s.actions}><a href="/reports/review?section=history">View history</a>
      <a href="/reports/review">Import another batch</a></div>}
  </>;
}
