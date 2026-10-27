import {useCallback,useEffect,useMemo,useState,type FormEvent} from 'react';
import {MapPin,Truck,WarningCircle} from '@phosphor-icons/react';
import {AdminWeightRates} from './AdminWeightRates';
import {INDIAN_STATES} from './utils/states';

type Api=<T>(path:string,method?:string,body?:unknown)=>Promise<T>;
type Cat={id:number;name:string;home_state_shipping_fee_paise:number|null;standard_shipping_fee_paise:number|null};
type CatDraft={id:number;name:string;home:string;rest:string};
type Page<T>={results:T[]};
type Settings={home_state:string;home_state_shipping_fee_paise:number|null;standard_shipping_fee_paise:number;free_shipping_threshold_paise:number};

const PRODUCT_SCOPE='All products';
const IS_PRINTER=/printer/i;


// null (no rate set) and a missing field both mean "blank", never NaN in an input.
const rupees=(paise:number|null|undefined)=>typeof paise!=='number'||!Number.isFinite(paise)?'':(paise/100).toFixed(2);
const paise=(value:string)=>Math.round(Number(value)*100);
const money=(value:number)=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',minimumFractionDigits:2}).format(value/100);

/** Rate editor for the two delivery zones. The home state is matched by name at checkout. */
export function AdminShippingRates({api}:{api:Api}){
 const [saved,setSaved]=useState<Settings|null>(null);
 const [homeState,setHomeState]=useState('Tamil Nadu');
 const [homeRate,setHomeRate]=useState('');
 const [restRate,setRestRate]=useState('0');
 const [threshold,setThreshold]=useState('0');
 const [cats,setCats]=useState<CatDraft[]>([]);
 const [savedCats,setSavedCats]=useState<CatDraft[]>([]);
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState('');

 const [loadFailed,setLoadFailed]=useState(false);
 const load=useCallback(()=>{
  // State is only touched once the request settles, so this is safe to call from an effect.
  api<Settings>('settings/').then(row=>{
   setError('');setLoadFailed(false);
   setSaved(row);
   setHomeState(row.home_state||'Tamil Nadu');
   setHomeRate(rupees(row.home_state_shipping_fee_paise));
   setRestRate(rupees(row.standard_shipping_fee_paise));
   setThreshold(rupees(row.free_shipping_threshold_paise));
  }).catch(e=>{setError((e as Error).message);setLoadFailed(true)});
  // Per-category rates live on the categories themselves, so they load alongside.
  // Only the printers are listed. A rate resolves on the product's own category and
  // never walks up to its parent, so the brand sub-categories -- which hold no
  // products -- could never price anything, and filament is priced by weight below.
  // Widen IS_PRINTER to list another type here.
  api<Page<Cat>>('categories/').then(page=>{
   const rows=page.results.filter(c=>IS_PRINTER.test(c.name)).map(c=>({id:c.id,name:c.name,
    home:rupees(c.home_state_shipping_fee_paise),rest:rupees(c.standard_shipping_fee_paise)}));
   setCats(rows);setSavedCats(rows);
  }).catch(()=>{/* the store rates still work without them */});
 },[api]);
 useEffect(()=>{load()},[load]);

 const dirty=useMemo(()=>!!saved&&(
  homeState!==saved.home_state||
  homeRate!==rupees(saved.home_state_shipping_fee_paise)||
  restRate!==rupees(saved.standard_shipping_fee_paise)||
  threshold!==rupees(saved.free_shipping_threshold_paise)||
  cats.some((c,i)=>c.home!==savedCats[i]?.home||c.rest!==savedCats[i]?.rest)
 ),[saved,homeState,homeRate,restRate,threshold,cats,savedCats]);

/** Put every field back to what was last saved.
  *  Restores from the loaded settings rather than re-fetching, so Discard is
  *  instant and cannot fail halfway. */
 function reset(){
  if(!saved)return;
  setHomeState(saved.home_state||'Tamil Nadu');
  setHomeRate(rupees(saved.home_state_shipping_fee_paise));
  setRestRate(rupees(saved.standard_shipping_fee_paise));
  setThreshold(rupees(saved.free_shipping_threshold_paise));
  setCats(savedCats.map(row=>({...row})));
  setError('');setMessage('');
 }

  async function save(event:FormEvent){
  event.preventDefault();
  setBusy(true);setError('');setMessage('');
  try{
   const next=await api<Settings>('settings/','PATCH',{
    home_state:homeState,
    home_state_shipping_fee_paise:homeRate.trim()===''?null:paise(homeRate),
    standard_shipping_fee_paise:paise(restRate),
    free_shipping_threshold_paise:paise(threshold),
   });
   setSaved(next);
   setHomeRate(rupees(next.home_state_shipping_fee_paise));
   setRestRate(rupees(next.standard_shipping_fee_paise));
   setThreshold(rupees(next.free_shipping_threshold_paise));
   const changed=cats.filter((c,i)=>c.home!==savedCats[i]?.home||c.rest!==savedCats[i]?.rest);
   for(const c of changed){
    await api<Cat>(`categories/${c.id}/`,'PATCH',{
     home_state_shipping_fee_paise:c.home.trim()===''?null:paise(c.home),
     standard_shipping_fee_paise:c.rest.trim()===''?null:paise(c.rest),
    });
   }
   if(changed.length)setSavedCats(cats);
   setMessage('Shipping rates saved.');
  }catch(e){setError((e as Error).message)}finally{setBusy(false)}
 }

 if(!saved&&!loadFailed)return <section className="adm-panel adm-ship"><p className="adm-muted">Loading shipping rates…</p></section>;
 if(!saved)return <section className="adm-panel adm-ship"><p className="adm-alert" role="alert"><WarningCircle size={18}/>{error||'The shipping rates could not be loaded.'}</p><button className="adm-primary" type="button" onClick={()=>{setError('');load()}}>Try again</button></section>;

 const homeUnset=homeRate.trim()==='';
 const thresholdOff=!Number(threshold);
 const effectiveHome=homeUnset?paise(restRate):paise(homeRate);

 return <form className="adm-ship" onSubmit={save}>
  {error&&<p className="adm-alert" role="alert"><WarningCircle size={18}/>{error}</p>}
  {message&&<p className="adm-success" role="status">{message}</p>}

  {/* Shopify keeps every rate inside one profile card, with a block per zone. */}
  <section className="adm-panel adm-profile">
   <div className="adm-profile-head">
    <div>
     <h2>General shipping rates</h2>
     <p>Rates apply to all products. The delivery state on the customer&rsquo;s address decides the zone.</p>
    </div>
    <span className="adm-profile-count">{PRODUCT_SCOPE}</span>
   </div>

   <div className="adm-zone">
    <div className="adm-zone-head">
     <span className="adm-zone-mark"><MapPin size={15}/></span>
     <div className="adm-zone-name">
      <select aria-label="Home state" value={homeState} onChange={event=>setHomeState(event.target.value)}>
       {INDIAN_STATES.map(state=><option key={state} value={state}>{state}</option>)}
      </select>
      <small>Your home state</small>
     </div>
    </div>
    <div className="adm-rate-head"><span>Rate name</span><span>Condition</span><span className="adm-num">Price</span></div>
    <div className="adm-rate">
     <span className="adm-rate-name">Standard</span>
     <span className="adm-rate-cond">{homeUnset?'Falls back to the rest-of-India rate':'Per order'}</span>
     <span className="adm-num">
      <div className="adm-money-input">
       <span>&#8377;</span>
       <input inputMode="decimal" type="number" min="0" step="0.01" placeholder={rupees(paise(restRate))} value={homeRate} onChange={event=>setHomeRate(event.target.value)} aria-label={`Shipping rate for ${homeState}`}/>
      </div>
     </span>
    </div>
    {!thresholdOff&&<div className="adm-rate adm-rate-derived">
     <span className="adm-rate-name">Free shipping</span>
     <span className="adm-rate-cond">Orders {money(paise(threshold))} and over</span>
     <span className="adm-num"><strong>{money(0)}</strong></span>
    </div>}
   </div>

   <div className="adm-zone">
    <div className="adm-zone-head">
     <span className="adm-zone-mark"><MapPin size={15}/></span>
     <div className="adm-zone-name">
      <strong>Rest of India</strong>
      <small>Every other state and union territory</small>
     </div>
    </div>
    <div className="adm-rate-head"><span>Rate name</span><span>Condition</span><span className="adm-num">Price</span></div>
    <div className="adm-rate">
     <span className="adm-rate-name">Standard</span>
     <span className="adm-rate-cond">{Number(restRate)===0?'Free delivery nationwide':'Per order'}</span>
     <span className="adm-num">
      <div className="adm-money-input">
       <span>&#8377;</span>
       <input inputMode="decimal" type="number" min="0" step="0.01" required value={restRate} onChange={event=>setRestRate(event.target.value)} aria-label="Shipping rate for the rest of India"/>
      </div>
     </span>
    </div>
    {!thresholdOff&&<div className="adm-rate adm-rate-derived">
     <span className="adm-rate-name">Free shipping</span>
     <span className="adm-rate-cond">Orders {money(paise(threshold))} and over</span>
     <span className="adm-num"><strong>{money(0)}</strong></span>
    </div>}
   </div>

   <p className="adm-ship-hint">Leave the home-state rate empty to charge one rate everywhere. Enter 0 to deliver free within {homeState}.</p>
  </section>

  <section className="adm-panel adm-profile">
   <div className="adm-profile-head">
    <div>
     <h2>Printer delivery rates</h2>
     <p>One price inside {homeState}, one for the rest of India. Leave both boxes empty and printers use the general rates above.</p>
    </div>
    <span className="adm-profile-count">{cats.filter(c=>c.home.trim()!==''||c.rest.trim()!=='').length} of {cats.length} set</span>
   </div>
   <div className="adm-rate-head adm-cat-head"><span>Printer type</span><span className="adm-num">{homeState}</span><span className="adm-num">Rest of India</span></div>
   {cats.map((cat,index)=>
    <div className="adm-rate adm-cat-rate" key={cat.id}>
     <span className="adm-rate-name">{cat.name}
      <small>{cat.home.trim()===''&&cat.rest.trim()===''?'Uses the general rate':'Custom rate'}</small>
     </span>
     <span className="adm-num">
      <div className="adm-money-input">
       <span>&#8377;</span>
       <input inputMode="decimal" type="number" min="0" step="0.01" placeholder={rupees(paise(homeRate||restRate))}
              value={cat.home} aria-label={`${cat.name} rate for ${homeState}`}
              onChange={event=>setCats(list=>list.map((row,i)=>i===index?{...row,home:event.target.value}:row))}/>
      </div>
     </span>
     <span className="adm-num">
      <div className="adm-money-input">
       <span>&#8377;</span>
       <input inputMode="decimal" type="number" min="0" step="0.01" placeholder={rupees(paise(restRate))}
              value={cat.rest} aria-label={`${cat.name} rate for the rest of India`}
              onChange={event=>setCats(list=>list.map((row,i)=>i===index?{...row,rest:event.target.value}:row))}/>
      </div>
     </span>
    </div>)}
  </section>

  <section className="adm-panel">
   <div className="adm-panel-head"><h2>Free shipping threshold</h2></div>
   <p className="adm-muted">Waives the rate in both zones once the order subtotal reaches this amount.</p>
   <div className="adm-money-input adm-money-wide">
    <span>&#8377;</span>
    <input inputMode="decimal" type="number" min="0" step="0.01" value={threshold} onChange={event=>setThreshold(event.target.value)} aria-label="Free shipping threshold"/>
   </div>
   <small className="adm-ship-small">{thresholdOff?'Off — shipping is always charged':`Orders over ${money(paise(threshold))} ship free`}</small>
  </section>

  {/* Its own records with their own endpoint, so it saves per band rather than
      joining this form's single Save. */}
  <AdminWeightRates api={api} homeState={homeState}/>

  <section className="adm-panel adm-ship-preview">
   <div className="adm-panel-head"><h2>What a customer pays</h2></div>
   <ul>
    <li><span>{homeState}</span><strong>{money(effectiveHome)}</strong></li>
    <li><span>Any other state</span><strong>{money(paise(restRate))}</strong></li>
    {!thresholdOff&&<li><span>Any state, over {money(paise(threshold))}</span><strong>{money(0)}</strong></li>}
   </ul>
  </section>

  {/* Shopify's contextual save bar: it exists only while something is unsaved.
      It used to be rendered always and merely transparent until dirty, so the
      Save button appeared to float loose over the rate inputs beneath it. */}
  {(dirty||busy)&&<div className="adm-ship-actions is-dirty" role="status">
   <span className="adm-ship-dirty">{busy?'Saving…':'Unsaved changes'}</span>
   <div>
    <button type="button" disabled={busy} onClick={reset}>Discard</button>
    <button className="adm-primary" disabled={busy}><Truck size={16}/> {busy?'Saving…':'Save'}</button>
   </div>
  </div>}
 </form>;
}
