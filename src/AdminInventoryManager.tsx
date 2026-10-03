import {useCallback,useEffect,useMemo,useState,type FormEvent} from 'react';
import {ArrowClockwise,ArrowRight,ClipboardText,ImageSquare,MagnifyingGlass,Package,Trash,X} from '@phosphor-icons/react';
import {SkeletonTable} from './components/Skeleton';
import './AdminInventoryManager.css';

type Api=<T>(path:string,method?:string,body?:unknown)=>Promise<T>;
type Page<T>={count:number;next:string|null;results:T[]};
/** The four states Shopify counts, plus the two it derives.
 *  `stock_on_hand` is on hand; `committed` and `available` are read-only. */
type Variant={id:number;product:number;product_name:string;product_brand:string;product_image:string|null;product_image_url:string;category:string;sku:string;option_one:string;option_two:string;price_paise:number;stock_on_hand:number;unavailable:number;incoming:number;committed:number;available:number;is_active:boolean};
type Summary={active_skus:number;units_on_hand:number;committed:number;unavailable:number;incoming:number;available:number;low_stock:number;out_of_stock:number};
type Movement={id:number;created_at:string;sku:string;delta:number;reason:string;note:string;order:string|null;actor:string|null};

const number=(value:number)=>new Intl.NumberFormat('en-IN').format(value);
const date=(value:string)=>new Date(value).toLocaleString('en-IN',{day:'2-digit',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'});

/** Saved views, mirroring Shopify's tab row. The key is the API's `stock` filter. */
const VIEWS=[
 {key:'all',label:'All'},
 {key:'low',label:'Low stock'},
 {key:'out',label:'Out of stock'},
 {key:'committed',label:'Committed'},
 {key:'incoming',label:'Incoming'},
 {key:'unavailable',label:'Unavailable'},
] as const;

/** Adjustment reasons. `release` is the counterpart to damage: it puts units
 *  held as unavailable back on sale. Sign is fixed per reason except a
 *  correction, which can go either way. */
const REASONS=[
 {key:'received',label:'Stock received',sign:1,help:'Units arrived from the supplier. Settles what was marked incoming.'},
 {key:'correction',label:'Stock correction',sign:0,help:'A recount. Moves what is on hand up or down.'},
 {key:'damage',label:'Damaged or held',sign:-1,help:'Still on the shelf, but not sellable. Moves units into unavailable.'},
 {key:'release',label:'Release held stock',sign:1,help:'Puts unavailable units back on sale.'},
 {key:'return',label:'Return restock',sign:1,help:'Customer returned goods, back on hand.'},
] as const;

export function AdminInventoryManager({api,refresh,canDelete=false}:{api:Api;refresh:number;canDelete?:boolean}){
 const [tab,setTab]=useState<'stock'|'history'>('stock');
 const [view,setView]=useState<string>('all');
 const [category,setCategory]=useState(''),[categories,setCategories]=useState<string[]>([]);
 const [draftSearch,setDraftSearch]=useState(''),[search,setSearch]=useState(''),[page,setPage]=useState(1);
 const [rows,setRows]=useState<Variant[]>([]),[count,setCount]=useState(0),[next,setNext]=useState(false);
 const [summary,setSummary]=useState<Summary|null>(null),[movements,setMovements]=useState<Movement[]>([]);
 const [selected,setSelected]=useState<Variant|null>(null);
 const [reason,setReason]=useState<string>('received'),[direction,setDirection]=useState('add'),[quantity,setQuantity]=useState(''),[note,setNote]=useState('');
 const [incomingFor,setIncomingFor]=useState<Variant|null>(null),[incomingUnits,setIncomingUnits]=useState('');
 // Pending inline edits to On hand, keyed by variant id, as Shopify's editable
 // quantity cells work: type into several rows, then save them together.
 const [edits,setEdits]=useState<Record<number,string>>({});
 const [picked,setPicked]=useState<number[]>([]);
 const [loading,setLoading]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');

 const loadStock=useCallback(async()=>{
  setLoading(true);setError('');
  try{
   const params=new URLSearchParams({page:String(page)});
   if(view!=='all')params.set('stock',view);
   if(category)params.set('category',category);
   if(search)params.set('search',search);
   const [list,totals]=await Promise.all([api<Page<Variant>>(`variants/?${params}`),api<Summary>('inventory-summary/')]);
   setRows(list.results);
   setCategories(previous=>[...new Set([...previous,...list.results.map(row=>row.category).filter(Boolean)])].sort());
   setCount(list.count);setNext(Boolean(list.next));setSummary(totals);
  }catch(e){setError((e as Error).message)}finally{setLoading(false)}
 },[api,page,view,search,category]);

 const loadHistory=useCallback(async()=>{
  setLoading(true);setError('');
  try{setMovements(await api<Movement[]>('stock-history/'))}
  catch(e){setError((e as Error).message)}finally{setLoading(false)}
 },[api]);

 useEffect(()=>{
  const timer=setTimeout(()=>{if(tab==='stock')void loadStock();else void loadHistory()},0);
  return()=>clearTimeout(timer);
 },[tab,loadStock,loadHistory,refresh]);

 // A pending edit belongs to the row it was typed into, so every control that
 // changes which rows are on screen drops them first. Done here rather than in
 // an effect so there is no render where a stale edit is still counted.
 function requery(apply:()=>void){setEdits({});setPicked([]);apply()}

 async function deleteVariants(items:Variant[]){
  if(!items.length||!window.confirm(`Delete ${items.length} selected SKU${items.length===1?'':'s'}? SKUs with orders or stock history will be kept.`))return;
  setBusy(true);setError('');setNotice('');
  const failures:string[]=[];let deleted=0;
  for(const item of items){
   try{await api(`variants/${item.id}/`,'DELETE');deleted++}
   catch(e){failures.push(`${item.sku}: ${(e as Error).message}`)}
  }
  setPicked([]);setEdits({});
  await loadStock();
  if(failures.length)setError(failures.join(' '));
  if(deleted)setNotice(`${deleted} SKU${deleted===1?'':'s'} deleted.`);
  setBusy(false);
 }

 const pending=useMemo(()=>rows
  .map(row=>({row,next:Number(edits[row.id])}))
  .filter(item=>edits[item.row.id]!==undefined&&Number.isInteger(item.next)&&item.next>=0&&item.next!==item.row.stock_on_hand)
 ,[rows,edits]);

 const selectedReason=REASONS.find(item=>item.key===reason)??REASONS[0];
 const signedDelta=(amount:number)=>{
  if(selectedReason.sign===1)return amount;
  if(selectedReason.sign===-1)return -amount;
  return direction==='remove'?-amount:amount;
 };

 function openAdjustment(item:Variant){
  setSelected(item);setReason('received');setDirection('add');setQuantity('');setNote('');setError('');setNotice('');
 }

 async function submitAdjustment(event:FormEvent){
  event.preventDefault();
  if(!selected)return;
  const amount=Number(quantity);
  if(!Number.isInteger(amount)||amount<=0){setError('Enter a positive whole number of units.');return}
  setBusy(true);setError('');
  try{
   const delta=signedDelta(amount);
   await api(`variants/${selected.id}/adjust/`,'POST',{delta,reason,note:note.trim()});
   setSelected(null);
   setNotice(`${delta>0?'+':''}${delta} units recorded for ${selected.sku}.`);
   await loadStock();
   if(tab==='history')await loadHistory();
  }catch(e){setError((e as Error).message)}finally{setBusy(false)}
 }

 async function saveIncoming(event:FormEvent){
  event.preventDefault();
  if(!incomingFor)return;
  const units=Number(incomingUnits);
  if(!Number.isInteger(units)||units<0){setError('Enter a whole number of units, zero or more.');return}
  setBusy(true);setError('');
  try{
   await api(`variants/${incomingFor.id}/incoming/`,'POST',{units});
   setNotice(`Incoming set to ${units} for ${incomingFor.sku}.`);
   setIncomingFor(null);
   await loadStock();
  }catch(e){setError((e as Error).message)}finally{setBusy(false)}
 }

 /** Save every edited On hand cell as a recorded correction.
  *  Each one still goes through the adjust endpoint, so the audit trail gets a
  *  movement per SKU rather than a silent bulk write. */
 async function saveEdits(){
  setBusy(true);setError('');
  const failures:string[]=[];
  for(const {row,next:target} of pending){
   const delta=target-row.stock_on_hand;
   try{await api(`variants/${row.id}/adjust/`,'POST',{delta,reason:'correction',note:'Inline quantity update'})}
   catch(e){failures.push(`${row.sku}: ${(e as Error).message}`)}
  }
  setBusy(false);setEdits({});
  // Report what did not happen and why, per SKU, rather than claiming a clean sweep.
  if(failures.length)setError(`${failures.length} of ${pending.length} could not be saved. ${failures.join(' ')}`);
  else setNotice(`${pending.length} quantit${pending.length===1?'y':'ies'} updated.`);
  await loadStock();
  if(tab==='history')await loadHistory();
 }

 return <div className="yinv">
  <div className="yinv-head">
   <div><h2>Inventory</h2><p>On hand, committed and available for every SKU.</p></div>
   <button className="yinv-refresh" disabled={loading} onClick={()=>{void loadStock();if(tab==='history')void loadHistory()}}>
    <ArrowClockwise size={17}/> Refresh
   </button>
  </div>

  <div className="yinv-tabs" role="group" aria-label="Inventory sections">
   <button className={tab==='stock'?'active':''} onClick={()=>setTab('stock')}>Stock</button>
   <button className={tab==='history'?'active':''} onClick={()=>setTab('history')}>Adjustment history</button>
  </div>

  {notice&&<p className="adm-success" role="status">{notice}</p>}
  {error&&!selected&&!incomingFor&&<p className="adm-alert" role="alert">{error}</p>}

  {tab==='stock'?<section className="yinv-panel">
   <div className="yinv-views" role="group" aria-label="Stock views">
    {VIEWS.map(item=>{
     const badge=item.key==='low'?summary?.low_stock:item.key==='out'?summary?.out_of_stock:undefined;
     return <button key={item.key} className={view===item.key?'active':''}
                    onClick={()=>requery(()=>{setView(item.key);setPage(1)})}>
      {item.label}{badge!==undefined&&<span>{number(badge)}</span>}
     </button>;
    })}
   </div>

   <div className="yinv-filters">
    <form onSubmit={event=>{event.preventDefault();requery(()=>{setPage(1);setSearch(draftSearch.trim())})}}>
     <MagnifyingGlass size={18}/>
     <input aria-label="Search stock" placeholder="Search product, SKU or brand" value={draftSearch} onChange={event=>{const value=event.target.value;setDraftSearch(value);if(!value)requery(()=>{setSearch('');setView('all');setCategory('');setPage(1)})}}/>
     {(draftSearch||search)&&<button className="yinv-search-clear" type="button" aria-label="Clear stock search" onClick={()=>{setDraftSearch('');requery(()=>{setSearch('');setView('all');setCategory('');setPage(1)})}}><X size={15}/></button>}
     <button>Search</button>
    </form>
    <select aria-label="Inventory category" value={category} onChange={event=>requery(()=>{setCategory(event.target.value);setPage(1)})}>
     <option value="">All categories</option>
     {categories.map(name=><option key={name} value={name}>{name}</option>)}
    </select>
   </div>
   {picked.length>0&&canDelete&&<div className="yinv-bulk" role="status"><span>{picked.length} selected</span><button type="button" disabled={busy} onClick={()=>void deleteVariants(rows.filter(item=>picked.includes(item.id)))}><Trash size={15}/> Delete selected</button><button type="button" onClick={()=>setPicked([])}>Clear</button></div>}

   {/* The totals read as a sentence rather than a row of cards: Shopify states
       them inline above the table and keeps the emphasis on the rows. */}
   {summary&&<p className="yinv-totals">
    <strong>{number(count)}</strong> variants ·{' '}
    <strong>{number(summary.units_on_hand)}</strong> on hand ·{' '}
    <strong>{number(summary.committed)}</strong> committed ·{' '}
    <strong>{number(summary.unavailable)}</strong> unavailable ·{' '}
    <strong>{number(summary.available)}</strong> available
    {summary.incoming>0&&<> · <strong>{number(summary.incoming)}</strong> incoming</>}
    <span>{loading?'Updating…':`Page ${page}`}</span>
   </p>}

   {loading&&!rows.length
    ? <SkeletonTable wrapClassName="yinv-table-wrap" rows={8}
                     headings={[...(canDelete?['Select']:[]),'Product','SKU','Unavailable','Committed','Available','On hand','Incoming','']}/>
    : rows.length?<div className="yinv-table-wrap">
    <table>
     <thead><tr>
      {canDelete&&<th className="yinv-tick"><input type="checkbox" aria-label="Select all visible SKUs" checked={rows.length>0&&rows.every(item=>picked.includes(item.id))} onChange={event=>setPicked(event.target.checked?rows.map(item=>item.id):[])}/></th>}
      <th>Product</th><th>SKU</th>
      <th className="yinv-num">Unavailable</th><th className="yinv-num">Committed</th>
      <th className="yinv-num">Available</th><th className="yinv-num">On hand</th>
      <th className="yinv-num">Incoming</th><th></th>
     </tr></thead>
     <tbody>{rows.map(item=>{
      const typed=edits[item.id];
      const target=typed===undefined?item.stock_on_hand:Number(typed);
      const changed=typed!==undefined&&Number.isInteger(target)&&target>=0&&target!==item.stock_on_hand;
      // Availability follows the edited on-hand figure as it is typed, so the
      // effect of a recount is visible before it is saved.
      const preview=changed?Math.max(target-item.committed-item.unavailable,0):item.available;
      return <tr key={item.id} className={changed?'yinv-edited':undefined}>
       {canDelete&&<td className="yinv-tick"><input type="checkbox" aria-label={`Select ${item.sku}`} checked={picked.includes(item.id)} onChange={()=>setPicked(current=>current.includes(item.id)?current.filter(id=>id!==item.id):[...current,item.id])}/></td>}
       <td>
        <div className="yinv-product">
         <span className="yinv-photo">{item.product_image||item.product_image_url
          ? <img src={item.product_image||item.product_image_url} alt=""/>
          : <ImageSquare size={20}/>}</span>
         <span>
          <strong>{item.product_name}</strong>
          <small>{[item.option_one,item.option_two].filter(Boolean).join(' · ')||item.product_brand||'Unbranded'}</small>
         </span>
        </div>
       </td>
       <td className="yinv-sku">{item.sku}</td>
       <td className="yinv-num">{item.unavailable?number(item.unavailable):<span className="yinv-zero">0</span>}</td>
       <td className="yinv-num">{item.committed?number(item.committed):<span className="yinv-zero">0</span>}</td>
       <td className="yinv-num">
        <span className={`yinv-available${preview===0?' is-out':preview<=5?' is-low':''}`}>{number(preview)}</span>
       </td>
       <td className="yinv-num">
        <input className="yinv-qty" type="number" min="0" step="1" inputMode="numeric"
               aria-label={`On hand for ${item.sku}`}
               value={typed===undefined?String(item.stock_on_hand):typed}
               onChange={event=>setEdits(current=>({...current,[item.id]:event.target.value}))}/>
       </td>
       <td className="yinv-num">
        <button className="yinv-incoming" onClick={()=>{setIncomingFor(item);setIncomingUnits(String(item.incoming));setError('')}}>
         {item.incoming?number(item.incoming):'—'}
        </button>
       </td>
       <td><div className="yinv-row-actions"><button className="yinv-adjust" onClick={()=>openAdjustment(item)}>Adjust <ArrowRight size={15}/></button>{canDelete&&<button className="yinv-delete" disabled={busy} onClick={()=>void deleteVariants([item])}><Trash size={15}/> Delete</button>}</div></td>
      </tr>;
     })}</tbody>
    </table>
   </div>:<div className="yinv-empty">
    <Package size={31}/>
    <strong>No variants found</strong>
    <p>Try another view, or add variants to a product.</p>
   </div>}

   <div className="yinv-pages">
    <span>Showing {rows.length?(page-1)*120+1:0}–{(page-1)*120+rows.length} of {count}</span>
    <div>
     <button disabled={page===1||loading} onClick={()=>requery(()=>setPage(value=>value-1))}>Previous</button>
     <button disabled={!next||loading} onClick={()=>requery(()=>setPage(value=>value+1))}>Next</button>
    </div>
   </div>

   {/* Shopify's save bar: it appears only once a quantity has been edited. */}
   {pending.length>0&&<div className="yinv-savebar" role="status">
    <span>{pending.length} quantit{pending.length===1?'y':'ies'} edited</span>
    <div>
     <button type="button" disabled={busy} onClick={()=>setEdits({})}>Discard</button>
     <button type="button" className="adm-primary" disabled={busy} onClick={()=>void saveEdits()}>{busy?'Saving…':'Save'}</button>
    </div>
   </div>}
  </section>:<section className="yinv-panel">
   <div className="yinv-history-head">
    <div>
     <h3>Adjustment history</h3>
     <p>Receipts, corrections, write-offs, shipments and returns appear here.</p>
    </div>
    <span>Latest 200</span>
   </div>
   {movements.length?<div className="yinv-table-wrap">
    <table>
     <thead><tr><th>Date</th><th>SKU</th><th className="yinv-num">Change</th><th>Reason</th><th>Reference / staff</th></tr></thead>
     <tbody>{movements.map(item=><tr key={item.id}>
      <td>{date(item.created_at)}</td>
      <td className="yinv-sku">{item.sku}</td>
      <td className="yinv-num"><b className={item.delta>0?'yinv-positive':'yinv-negative'}>{item.delta>0?'+':''}{item.delta}</b></td>
      <td className="yinv-capitalize">{item.reason}</td>
      <td>{item.order||item.note||'—'}<small>{item.actor&&`By ${item.actor}`}</small></td>
     </tr>)}</tbody>
    </table>
   </div>:<div className="yinv-empty">
    <ClipboardText size={31}/>
    <strong>No movements yet</strong>
    <p>Stock changes will appear here after the first receipt or shipment.</p>
   </div>}
  </section>}

  {selected&&<div className="yinv-overlay" role="presentation" onMouseDown={event=>{if(event.target===event.currentTarget)setSelected(null)}}>
   <section className="yinv-dialog" role="dialog" aria-modal="true" aria-label={`Adjust stock for ${selected.sku}`}>
    <div className="yinv-dialog-head">
     <div>
      <h3>{selected.product_name}</h3>
      <p>{selected.sku}{selected.option_one&&` · ${selected.option_one}`}{selected.option_two&&` · ${selected.option_two}`}</p>
     </div>
     <button aria-label="Close adjustment" onClick={()=>setSelected(null)}><X size={20}/></button>
    </div>
    <div className="yinv-states">
     {[['On hand',selected.stock_on_hand],['Committed',selected.committed],['Unavailable',selected.unavailable],['Available',selected.available]]
      .map(([label,value])=><div key={label as string}><span>{label}</span><strong>{number(value as number)}</strong></div>)}
    </div>
    {error&&<p className="adm-alert" role="alert">{error}</p>}
    <form onSubmit={submitAdjustment}>
     <label>Reason
      <select value={reason} onChange={event=>setReason(event.target.value)}>
       {REASONS.map(item=><option key={item.key} value={item.key}>{item.label}</option>)}
      </select>
     </label>
     <p className="yinv-help">{selectedReason.help}</p>
     {selectedReason.sign===0&&<label>Direction
      <select value={direction} onChange={event=>setDirection(event.target.value)}>
       <option value="add">Add units</option>
       <option value="remove">Remove units</option>
      </select>
     </label>}
     <label>Quantity
      <input type="number" min="1" step="1" required value={quantity} onChange={event=>setQuantity(event.target.value)} placeholder="Number of units"/>
     </label>
     <label>Note or reference
      <input required maxLength={250} value={note} onChange={event=>setNote(event.target.value)} placeholder="e.g. New stock delivery"/>
     </label>
     <AdjustmentPreview variant={selected} reason={reason} delta={Number.isInteger(Number(quantity))&&Number(quantity)>0?signedDelta(Number(quantity)):0}/>
     <div className="yinv-dialog-actions">
      <button type="button" onClick={()=>setSelected(null)}>Cancel</button>
      <button className="adm-primary" disabled={busy}>{busy?'Saving…':'Save adjustment'}</button>
     </div>
    </form>
   </section>
  </div>}

  {incomingFor&&<div className="yinv-overlay" role="presentation" onMouseDown={event=>{if(event.target===event.currentTarget)setIncomingFor(null)}}>
   <section className="yinv-dialog yinv-dialog-small" role="dialog" aria-modal="true" aria-label={`Incoming stock for ${incomingFor.sku}`}>
    <div className="yinv-dialog-head">
     <div><h3>Incoming stock</h3><p>{incomingFor.sku}</p></div>
     <button aria-label="Close incoming" onClick={()=>setIncomingFor(null)}><X size={20}/></button>
    </div>
    {error&&<p className="adm-alert" role="alert">{error}</p>}
    <form onSubmit={saveIncoming}>
     <label>Units expected
      <input type="number" min="0" step="1" required value={incomingUnits} onChange={event=>setIncomingUnits(event.target.value)}/>
     </label>
     <p className="yinv-help">Expected from the supplier. Not stock yet, so it does not affect availability; receiving it settles this figure.</p>
     <div className="yinv-dialog-actions">
      <button type="button" onClick={()=>setIncomingFor(null)}>Cancel</button>
      <button className="adm-primary" disabled={busy}>{busy?'Saving…':'Save'}</button>
     </div>
    </form>
   </section>
  </div>}
 </div>;
}

/** What the adjustment will leave behind, in the states it touches.
 *  Damage and release move units between on hand and unavailable; everything
 *  else moves on hand itself. */
function AdjustmentPreview({variant,reason,delta}:{variant:Variant;reason:string;delta:number}){
 if(!delta)return <p className="yinv-preview">Enter a quantity to preview the result.</p>;
 const held=reason==='damage'||reason==='release';
 const onHand=held?variant.stock_on_hand:variant.stock_on_hand+delta;
 const unavailable=held?variant.unavailable-delta:variant.unavailable;
 const available=Math.max(onHand-variant.committed-unavailable,0);
 return <p className="yinv-preview">
  On hand <strong>{number(onHand)}</strong> · unavailable <strong>{number(unavailable)}</strong> · available <strong>{number(available)}</strong>
 </p>;
}
