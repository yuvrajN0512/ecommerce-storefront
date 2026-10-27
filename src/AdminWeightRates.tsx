import {useCallback,useEffect,useMemo,useState} from 'react';
import {Plus,Scales,Trash} from '@phosphor-icons/react';

type Api=<T>(path:string,method?:string,body?:unknown)=>Promise<T>;
type Page<T>={results:T[]};
type Category={id:number;name:string};
type Rate={id:number;category:number|null;category_name?:string;min_grams:number;max_grams:number|null;
 home_state_fee_paise:number|null;standard_fee_paise:number};

// Sold by the kilogram, so only these can be priced by weight. The names are exact:
// "Resin Printer" is a machine and keeps the flat rate. Add a name to offer another.
const SOLD_BY_WEIGHT=['Filament','Resin'];

const kg=(grams:number|null)=>grams===null?'':String(grams/1000);
const grams=(value:string)=>Math.round(Number(value)*1000);
const rupees=(paise:number|null)=>typeof paise!=='number'||!Number.isFinite(paise)?'':(paise/100).toFixed(2);
const paise=(value:string)=>Math.round(Number(value)*100);

/** Weight bands for the categories that are sold by the kilogram.
 *
 *  Filament and resin are the reason this exists: one flat price per order either
 *  overcharges a single spool or undercharges a box of ten. A category listed here
 *  is priced from its own bands, on the weight of its own lines; a category not
 *  listed keeps the flat rate above, so adding one changes nothing for the rest.
 */
export function AdminWeightRates({api,homeState}:{api:Api;homeState:string}){
 const [rates,setRates]=useState<Rate[]>([]);
 const [categories,setCategories]=useState<Category[]>([]);
 const [adding,setAdding]=useState<number|''>('');
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');

 const load=useCallback(()=>{
  api<Page<Rate>>('weight-rates/')
   .then(page=>setRates(page.results))
   .catch(e=>setError((e as Error).message));
  api<Page<Category>>('categories/')
   .then(page=>setCategories(page.results.filter(c=>SOLD_BY_WEIGHT.includes(c.name))))
   .catch(()=>{/* the bands still list without the picker */});
 },[api]);
 useEffect(()=>{const timer=setTimeout(load,0);return()=>clearTimeout(timer)},[load]);

 /** Bands grouped by the category they price, each in weight order. */
 const groups=useMemo(()=>{
  const byCategory=new Map<number,Rate[]>();
  for(const rate of rates){
   if(rate.category===null)continue;
   byCategory.set(rate.category,[...(byCategory.get(rate.category)??[]),rate]);
  }
  return [...byCategory.entries()]
   .map(([id,rows])=>({
    id,
    name:rows[0].category_name??categories.find(c=>c.id===id)?.name??'Category',
    rows:[...rows].sort((a,b)=>a.min_grams-b.min_grams),
   }))
   .sort((a,b)=>a.name.localeCompare(b.name));
 },[rates,categories]);

 const untouched=categories.filter(category=>!groups.some(group=>group.id===category.id));

 async function act(run:()=>Promise<unknown>,message:string){
  setBusy(true);setError('');setNotice('');
  try{await run();setNotice(message);load()}
  catch(e){setError((e as Error).message)}
  finally{setBusy(false)}
 }

 /** A first band for a category, open-ended so the table can price any weight. */
 function addCategory(){
  if(adding==='')return;
  const id=adding;
  setAdding('');
  void act(()=>api('weight-rates/','POST',{category:id,min_grams:0,max_grams:null,standard_fee_paise:0}),
   'Weight pricing added. Set its price, then add heavier bands.');
 }

 function addBand(group:{id:number;rows:Rate[]}){
  // Start where the table currently ends, so bands never overlap by construction.
  const last=group.rows[group.rows.length-1];
  const start=last?.max_grams??(last?last.min_grams+1000:0);
  void act(()=>api('weight-rates/','POST',{category:group.id,min_grams:start,max_grams:null,standard_fee_paise:0}),
   'Band added.');
 }

 function save(rate:Rate,patch:Partial<Rate>){
  void act(()=>api(`weight-rates/${rate.id}/`,'PATCH',patch),'Weight rate saved.');
 }

 function remove(rate:Rate){
  void act(()=>api(`weight-rates/${rate.id}/`,'DELETE'),'Band removed.');
 }

 return <section className="adm-panel adm-weight">
  <div className="adm-weight-head">
   <div>
    <h3>Rates by weight</h3>
    <p>For ranges sold by the kilogram. A category listed here is priced from its own
     bands, on the weight of its own lines; every other category keeps the rates above.</p>
   </div>
   <span className="adm-weight-count">{groups.length} of {categories.length} set</span>
  </div>

  {notice&&<p className="adm-success" role="status">{notice}</p>}
  {error&&<p className="adm-alert" role="alert">{error}</p>}

  {groups.map(group=><div className="adm-weight-group" key={group.id}>
   <div className="adm-weight-group-head">
    <strong><Scales size={16}/> {group.name}</strong>
    <button type="button" disabled={busy} onClick={()=>addBand(group)}><Plus size={14}/> Add band</button>
   </div>
   <table>
    <thead><tr>
     <th>From (kg)</th><th>To (kg)</th>
     <th>{homeState||'Home state'}</th><th>Rest of India</th><th></th>
    </tr></thead>
    <tbody>{group.rows.map(rate=><tr key={rate.id}>
     <td><input type="number" min="0" step="0.1" aria-label="From, kilograms"
                defaultValue={kg(rate.min_grams)}
                onBlur={event=>{const next=grams(event.target.value);if(next!==rate.min_grams)save(rate,{min_grams:next})}}/></td>
     <td><input type="number" min="0" step="0.1" aria-label="To, kilograms" placeholder="and over"
                defaultValue={kg(rate.max_grams)}
                onBlur={event=>{const raw=event.target.value.trim();const next=raw===''?null:grams(raw);if(next!==rate.max_grams)save(rate,{max_grams:next})}}/></td>
     <td><input type="number" min="0" step="0.01" aria-label="Home state price" placeholder="Same as rest"
                defaultValue={rupees(rate.home_state_fee_paise)}
                onBlur={event=>{const raw=event.target.value.trim();const next=raw===''?null:paise(raw);if(next!==rate.home_state_fee_paise)save(rate,{home_state_fee_paise:next})}}/></td>
     <td><input type="number" min="0" step="0.01" aria-label="Rest of India price"
                defaultValue={rupees(rate.standard_fee_paise)}
                onBlur={event=>{const next=paise(event.target.value);if(next!==rate.standard_fee_paise)save(rate,{standard_fee_paise:next})}}/></td>
     <td><button type="button" className="adm-weight-remove" disabled={busy}
                 aria-label={`Remove the band from ${kg(rate.min_grams)} kg`}
                 onClick={()=>remove(rate)}><Trash size={15}/></button></td>
    </tr>)}</tbody>
   </table>
   {/* An open-ended top band is what stops a heavy parcel falling through the table
       and being charged the flat rate instead. */}
   {group.rows.every(rate=>rate.max_grams!==null)&&
    <p className="adm-weight-warn">Leave the last band's <strong>To</strong> empty so anything heavier is still priced here. Without it, a heavier parcel falls back to the flat rate above.</p>}
  </div>)}

  {groups.length===0&&<p className="adm-ship-hint">Nothing is priced by weight yet. Add filament below to charge it by the kilogram.</p>}

  <div className="adm-weight-add">
   <label>Price a range by weight
    <select value={adding} disabled={busy||!untouched.length}
            onChange={event=>setAdding(event.target.value?Number(event.target.value):'')}>
     <option value="">{untouched.length?'Choose a range':'Every range already has bands'}</option>
     {untouched.map(category=><option key={category.id} value={category.id}>{category.name}</option>)}
    </select>
   </label>
   <button type="button" className="adm-primary" disabled={busy||adding===''} onClick={addCategory}>
    <Plus size={15}/> Add
   </button>
  </div>
 </section>;
}
