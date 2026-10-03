import {useCallback,useEffect,useMemo,useState,type CSSProperties,type FormEvent} from 'react';
import {ArrowLeft,MagnifyingGlass,Plus,Tag,Trash} from '@phosphor-icons/react';
import {AdminImageField} from './AdminImageField';
import './AdminBrandsManager.css';

type Api=<T>(path:string,method?:string,body?:unknown)=>Promise<T>;
type Page<T>={results:T[];next:string|null};
type Brand={id:number;name:string;slug:string;description:string;logo_url:string;ink:string;wash:string;match_family:boolean;show_in_wall:boolean;is_active:boolean;sort_order:number;product_count:number};
type Draft={name:string;slug:string;description:string;logo_url:string;ink:string;wash:string;match_family:boolean;show_in_wall:boolean;is_active:boolean;sort_order:string};

const blank:Draft={name:'',slug:'',description:'',logo_url:'',ink:'',wash:'',match_family:true,show_in_wall:true,is_active:true,sort_order:'0'};
const slugify=(value:string)=>value.toLowerCase().trim().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');

/** The wall falls back to the store accent, so an unset tint is a real choice. */
const NO_TINT='#d63a14';

/** Saved views, as the other resource lists in this admin carry them. */
const VIEWS=[
 {key:'all',label:'All'},
 {key:'active',label:'Active'},
 {key:'hidden',label:'Hidden'},
] as const;

const SORTS=[
 {key:'order',label:'Display order'},
 {key:'name',label:'Name A–Z'},
 {key:'name_desc',label:'Name Z–A'},
 {key:'products',label:'Most products'},
] as const;

export function AdminBrandsManager({api,canManage=true}:{api:Api;canManage?:boolean}){
 const [brands,setBrands]=useState<Brand[]>([]);
 const [selectedId,setSelectedId]=useState<number|null>(null),[draft,setDraft]=useState<Draft>(blank);
 const [open,setOpen]=useState(false);
 const [view,setView]=useState<string>('all'),[sort,setSort]=useState<string>('order');
 const [search,setSearch]=useState('');
 const [picked,setPicked]=useState<number[]>([]);
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');

 const load=useCallback(async()=>{
  try{
   const items:Brand[]=[];
   for(let page=1;page<=100;page++){
    const data=await api<Page<Brand>>(`brands/?page=${page}`);
    items.push(...data.results);
    if(!data.next)break;
   }
   setBrands(items);
  }catch(e){setError((e as Error).message)}
 },[api]);
 useEffect(()=>{const timer=setTimeout(()=>void load(),0);return()=>clearTimeout(timer)},[load]);

 const visible=useMemo(()=>{
  const term=search.trim().toLowerCase();
  const rows=brands.filter(item=>
   (view==='all'||(view==='active')===item.is_active)&&
   (!term||item.name.toLowerCase().includes(term)||item.slug.includes(term)));
  const by:Record<string,(a:Brand,b:Brand)=>number>={
   name:(a,b)=>a.name.localeCompare(b.name),
   name_desc:(a,b)=>b.name.localeCompare(a.name),
   products:(a,b)=>(b.product_count??0)-(a.product_count??0)||a.name.localeCompare(b.name),
   order:(a,b)=>a.sort_order-b.sort_order||a.name.localeCompare(b.name),
  };
  return [...rows].sort(by[sort]??by.order);
 },[brands,view,search,sort]);

 // A tick must never act on a row that is no longer listed, so the selection is
 // dropped whenever the view, search or sort changes what is on screen.
 function requery(apply:()=>void){setPicked([]);apply()}

 const allShown=visible.length>0&&picked.length===visible.length;
 function toggleAll(){setPicked(allShown?[]:visible.map(item=>item.id))}
 function togglePick(id:number){setPicked(current=>current.includes(id)?current.filter(value=>value!==id):[...current,id])}

 function start(item?:Brand){
  setSelectedId(item?.id??null);
  setDraft(item?{name:item.name,slug:item.slug,description:item.description,logo_url:item.logo_url||'',ink:item.ink||'',wash:item.wash||'',match_family:item.match_family,show_in_wall:item.show_in_wall,is_active:item.is_active,sort_order:String(item.sort_order)}:{...blank,sort_order:String(brands.length)});
  setOpen(true);setError('');setNotice('');window.scrollTo(0,0);
 }

 async function save(event:FormEvent){
  event.preventDefault();setBusy(true);setError('');
  try{
   await api(`brands/${selectedId?`${selectedId}/`:''}`,selectedId?'PATCH':'POST',{
    name:draft.name.trim(),slug:slugify(draft.slug||draft.name),
    description:draft.description.trim(),logo_url:draft.logo_url.trim(),
    ink:draft.ink,wash:draft.wash,
    match_family:draft.match_family,show_in_wall:draft.show_in_wall,
    is_active:draft.is_active,sort_order:Number(draft.sort_order)||0,
   });
   setOpen(false);setNotice(selectedId?'Brand updated.':'Brand created.');
   await load();
  }catch(e){setError((e as Error).message)}finally{setBusy(false)}
 }

 async function toggle(item:Brand){
  setError('');
  try{
   await api(`brands/${item.id}/`,'PATCH',{is_active:!item.is_active});
   setNotice(item.is_active?'Brand hidden.':'Brand activated.');
   await load();
  }catch(e){setError((e as Error).message)}
 }

 /** Only ever offered on a brand with nothing filed under it. The server
  *  refuses the rest by name, so a stale count here cannot delete stock. */
 async function remove(target?:Brand){
  const item=target??brands.find(row=>row.id===selectedId);
  if(!item||!window.confirm(`Delete “${item.name}”? This cannot be undone. Brands with products will be kept.`))return;
  setBusy(true);setError('');
  try{
   await api(`brands/${item.id}/`,'DELETE');
   setOpen(false);setNotice('Brand deleted.');
   await load();
  }catch(e){setError((e as Error).message)}finally{setBusy(false)}
 }

 async function bulkDelete(){
  const chosen=brands.filter(item=>picked.includes(item.id));
  if(!chosen.length||!window.confirm(`Delete ${chosen.length} selected brand${chosen.length===1?'':'s'}? Brands with products will be kept.`))return;
  setBusy(true);setError('');setNotice('');
  const failures:string[]=[];let deleted=0;
  for(const item of chosen){
   try{await api(`brands/${item.id}/`,'DELETE');deleted++}
   catch(e){failures.push(`${item.name}: ${(e as Error).message}`)}
  }
  setPicked([]);setBusy(false);
  if(failures.length)setError(failures.join(' '));
  if(deleted)setNotice(`${deleted} brand${deleted===1?'':'s'} deleted.`);
  await load();
 }

 /** Bulk activate or hide. Reports per brand what did not happen and why
  *  rather than claiming a clean sweep. */
 async function bulkActive(next:boolean){
  setBusy(true);setError('');setNotice('');
  const chosen=brands.filter(item=>picked.includes(item.id));
  const failures:string[]=[];
  let changed=0;
  for(const item of chosen){
   if(item.is_active===next)continue;
   try{await api(`brands/${item.id}/`,'PATCH',{is_active:next});changed+=1}
   catch(e){failures.push(`${item.name}: ${(e as Error).message}`)}
  }
  setBusy(false);setPicked([]);
  if(failures.length)setError(`${failures.length} of ${chosen.length} could not be changed. ${failures.join(' ')}`);
  else setNotice(`${changed} brand${changed===1?'':'s'} ${next?'activated':'hidden'}.`);
  await load();
 }

 const editing=brands.find(item=>item.id===selectedId);

 if(open)return <div className="ybrand">
  <section className="ybrand-page" aria-label={selectedId?'Edit brand':'Add brand'}>
   <button type="button" className="ybrand-back" onClick={()=>setOpen(false)}><ArrowLeft size={16}/> Brands</button>
   <div className="ybrand-dialog-head"><div><h3>{selectedId?draft.name||'Edit brand':'Add brand'}</h3></div></div>
   {error&&<p className="adm-alert" role="alert">{error}</p>}
   <form onSubmit={save}>
    <div className="ybrand-editor">
     <div className="ybrand-main">
      <section className="ybrand-card">
       <h4>Brand</h4>
       <label>Name<input required maxLength={80} disabled={!canManage} value={draft.name} onChange={event=>setDraft({...draft,name:event.target.value})} placeholder="Bambu Lab"/></label>
       <p className="ybrand-help">This is the name written onto every product filed under the brand, and the one the storefront filter uses.</p>
       <label>Description<textarea disabled={!canManage} value={draft.description} onChange={event=>setDraft({...draft,description:event.target.value})} rows={4} placeholder="Shown wherever the maker is introduced."/></label>
      </section>
      <section className="ybrand-card">
       <h4>Search engine listing</h4>
       <label>URL handle<input required disabled={!canManage} value={draft.slug||slugify(draft.name)} onChange={event=>setDraft({...draft,slug:event.target.value})}/></label>
       <p className="ybrand-help">/shop?brand={encodeURIComponent(draft.name||'name')}</p>
      </section>
      <section className="ybrand-card">
       <h4>Brand wall</h4>
       <p className="ybrand-help">How the tile looks in “Shop by brand” on the homepage. The tile itself stays white and the logo rests in grey; the maker’s colour appears on the wordmark when a visitor hovers it. Hover the preview below to see that state.</p>
       <div className="ybrand-tints">
        <label>Brand colour<input type="color" disabled={!canManage} value={draft.ink||NO_TINT} onChange={event=>setDraft({...draft,ink:event.target.value})}/></label>
        <label>Soft wash<input type="color" disabled={!canManage} value={draft.wash||'#f4f4f4'} onChange={event=>setDraft({...draft,wash:event.target.value})}/></label>
        {canManage&&(draft.ink||draft.wash)&&<button type="button" className="ybrand-text-button" onClick={()=>setDraft({...draft,ink:'',wash:''})}>Use the store accent</button>}
       </div>
       <div className="ybrand-preview" style={{'--preview-tint':draft.ink||NO_TINT} as CSSProperties}>
        {draft.logo_url?<img src={draft.logo_url} alt={draft.name}/>:<span>{draft.name||'Brand'}</span>}
       </div>
       <p className="ybrand-help">A brand with no logo falls back to a typeset wordmark, exactly as it does on the storefront. The wash is held for sections that tint a panel behind a caption; the wall itself never uses it.</p>
      </section>
     </div>
     <aside className="ybrand-side">
      <section className="ybrand-card">
       <h4>Status</h4>
       <label className="ybrand-check"><input type="checkbox" disabled={!canManage} checked={draft.is_active} onChange={event=>setDraft({...draft,is_active:event.target.checked})}/> Active</label>
       <p className="ybrand-help">A hidden brand stays in the admin and on its products, but leaves the storefront.</p>
       <label className="ybrand-check"><input type="checkbox" disabled={!canManage} checked={draft.show_in_wall} onChange={event=>setDraft({...draft,show_in_wall:event.target.checked})}/> Show on the brand wall</label>
       <p className="ybrand-help">Off keeps the brand sellable and filterable but takes its tile off the homepage.</p>
      </section>
      <section className="ybrand-card">
       <h4>Logo</h4>
       {canManage
        ? <AdminImageField label="Logo" folder="brands" value={draft.logo_url} onChange={url=>setDraft({...draft,logo_url:url})}/>
        : draft.logo_url
         ? <img src={draft.logo_url} alt={draft.name} style={{maxWidth:'100%',borderRadius:8}}/>
         : <p className="ybrand-help">No logo</p>}
      </section>
      <section className="ybrand-card">
       <h4>Organization</h4>
       <label>Display order<input type="number" min="0" disabled={!canManage} value={draft.sort_order} onChange={event=>setDraft({...draft,sort_order:event.target.value})}/></label>
       <label className="ybrand-check"><input type="checkbox" disabled={!canManage} checked={draft.match_family} onChange={event=>setDraft({...draft,match_family:event.target.checked})}/> Claim the whole family</label>
       <p className="ybrand-help">On, “{draft.name||'TinkerX'} PLA” and “{draft.name||'TinkerX'} PETG” count towards this one tile. Off, only an exact match does.</p>
      </section>
      {selectedId&&canManage&&<section className="ybrand-card ybrand-danger">
       <h4>Delete brand</h4>
       {editing&&editing.product_count>0
        ? <p className="ybrand-help">{editing.product_count} product{editing.product_count===1?'':'s'} still filed here. Move them to another brand first, or switch this one off instead.</p>
        : <>
           <p className="ybrand-help">Nothing is filed under this brand, so it can go for good.</p>
           <button type="button" disabled={busy} onClick={()=>void remove()}><Trash size={16}/> Delete brand</button>
          </>}
      </section>}
     </aside>
    </div>
    <div className="ybrand-actions">
     <button type="button" onClick={()=>setOpen(false)}>Cancel</button>
     {canManage&&<button className="adm-primary" disabled={busy}>{busy?'Saving…':'Save'}</button>}
    </div>
   </form>
  </section>
 </div>;

 return <div className="ybrand">
  <div className="ybrand-head">
   <div><h2>Brands</h2><p>The makers you stock, their logos and how they appear on the storefront.</p></div>
   {canManage&&<button className="adm-primary" onClick={()=>start()}><Plus size={17}/> Add brand</button>}
  </div>
  {notice&&<p className="adm-success" role="status">{notice}</p>}
  {error&&<p className="adm-alert" role="alert">{error}</p>}

  <section className="ybrand-panel">
   <div className="ybrand-views" role="group" aria-label="Brand views">
    {VIEWS.map(item=><button key={item.key} className={view===item.key?'active':''}
      onClick={()=>requery(()=>setView(item.key))}>
     {item.label}<span>{item.key==='all'?brands.length:brands.filter(row=>row.is_active===(item.key==='active')).length}</span>
    </button>)}
   </div>

   <div className="ybrand-filters">
    <label className="ybrand-search">
     <MagnifyingGlass size={17}/>
     <input aria-label="Search brands" placeholder="Search and filter brands" value={search} onChange={event=>requery(()=>setSearch(event.target.value))}/>
    </label>
    <select aria-label="Sort brands" value={sort} onChange={event=>requery(()=>setSort(event.target.value))}>
     {SORTS.map(item=><option key={item.key} value={item.key}>{item.label}</option>)}
    </select>
   </div>

   {picked.length>0&&canManage&&<div className="ybrand-bulk" role="status">
    <span>{picked.length} selected</span>
    <div>
     <button type="button" disabled={busy} onClick={()=>void bulkActive(true)}>Activate</button>
     <button type="button" disabled={busy} onClick={()=>void bulkActive(false)}>Hide</button>
     <button type="button" disabled={busy} onClick={()=>void bulkDelete()}><Trash size={15}/> Delete selected</button>
     <button type="button" disabled={busy} onClick={()=>setPicked([])}>Clear</button>
    </div>
   </div>}

   {visible.length?<div className="ybrand-table-wrap">
    <table>
     <thead><tr>
      {canManage&&<th className="ybrand-tick"><input type="checkbox" aria-label="Select all brands" checked={allShown} onChange={toggleAll}/></th>}
      <th>Brand</th><th>Handle</th>
      <th className="ybrand-num">Products</th><th>Brand wall</th><th>Status</th><th></th>
     </tr></thead>
     <tbody>{visible.map(item=>
      <tr key={item.id} className={picked.includes(item.id)?'ybrand-picked':undefined}>
       {canManage&&<td className="ybrand-tick"><input type="checkbox" aria-label={`Select ${item.name}`} checked={picked.includes(item.id)} onChange={()=>togglePick(item.id)}/></td>}
       <td>
        <button className="ybrand-title" onClick={()=>start(item)}>
         <span className="ybrand-icon">
          {item.logo_url?<img src={item.logo_url} alt=""/>:<Tag size={18}/>}
         </span>
         <strong>{item.name}</strong>
         <span className="ybrand-swatch" title={item.ink?`Brand colour ${item.ink}`:'Uses the store accent'} style={{background:item.ink||NO_TINT}}/>
        </button>
       </td>
       <td><code>/{item.slug}</code></td>
       <td className="ybrand-num">{item.product_count??0}</td>
       <td className="ybrand-muted">{item.show_in_wall?'Shown':'—'}</td>
       <td><span className={`ybrand-state ${item.is_active?'active':'draft'}`}>{item.is_active?'Active':'Hidden'}</span></td>
       <td>{canManage&&<div className="ybrand-row-actions"><button className="ybrand-text-button" onClick={()=>void toggle(item)}>{item.is_active?'Hide':'Show'}</button><button className="ybrand-text-button" disabled={busy} onClick={()=>void remove(item)}><Trash size={14}/> Delete</button></div>}</td>
      </tr>)}</tbody>
    </table>
   </div>:<div className="ybrand-empty">
    <Tag size={29}/>
    <strong>No brands found</strong>
    <p>Add a brand or try another search.</p>
   </div>}
  </section>
 </div>;
}
