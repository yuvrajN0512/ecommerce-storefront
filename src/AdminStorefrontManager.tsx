import {useCallback,useEffect,useMemo,useState,type FormEvent} from 'react';
import {ArrowLeft,ImageSquare,MagnifyingGlass,Plus,Storefront,Trash} from '@phosphor-icons/react';
import {AdminImageField} from './AdminImageField';
import './AdminStorefrontManager.css';

type Api=<T>(path:string,method?:string,body?:unknown)=>Promise<T>;
type Page<T>={count:number;next:string|null;results:T[]};
type Banner={id:number;title:string;subtitle:string;eyebrow:string;button_label:string;
 placement:'offer'|'hero'|'promo'|'popup';section:string;image:string|null;image_url:string;link_url:string;
 is_active:boolean;sort_order:number};
type Draft={title:string;subtitle:string;eyebrow:string;button_label:string;
 placement:'offer'|'hero'|'promo'|'popup';section:string;image_url:string;link_url:string;
 is_active:boolean;sort_order:string};

/** The homepage slots a promotional strip can sit in, in page order.
 *  Mirrors HomeBanner.Slot on the model; a hero slide ignores this. */
const SLOTS=[
 ['categories','After Shop by category'],
 ['latest','After Latest products'],
 ['hot','After Hot selling'],
 ['brands','After Shop by brand'],
 ['affordable','After Printers under a price'],
 ['services','After More than a shop'],
 ['feature','After the TinkerX feature'],
 ['filament','After Filament shop'],
 ['numbers','After the figures band'],
 ['promises','After Why buy from 3D Evolution'],
] as const;
const slotLabel=(key:string)=>SLOTS.find(([value])=>value===key)?.[1]??key;

type Placement='offer'|'hero'|'promo'|'popup';

/** The three kinds of storefront banner, as saved views, in the order they
 *  appear down the homepage: the offer strip sits above the hero. */
const VIEWS=[
 {key:'offer',label:'Offer strip'},
 {key:'hero',label:'Hero carousel'},
 {key:'promo',label:'Promotional strips'},
 {key:'popup',label:'Festival popup'},
] as const;

const blank=(placement:'offer'|'hero'|'promo'|'popup'):Draft=>({
 title:'',subtitle:'',eyebrow:'',button_label:'Shop now',placement,
 section:'categories',image_url:'',link_url:'',is_active:false,sort_order:'0',
});

export function AdminStorefrontManager({api,canManage=true}:{api:Api;canManage?:boolean}){
 const [rows,setRows]=useState<Banner[]>([]);
 const [view,setView]=useState<Placement>('hero');
 const [search,setSearch]=useState('');
 const [picked,setPicked]=useState<number[]>([]);
 const [selectedId,setSelectedId]=useState<number|null>(null),[draft,setDraft]=useState<Draft>(blank('hero'));
 const [open,setOpen]=useState(false);
 const [loading,setLoading]=useState(false),[busy,setBusy]=useState(false);
 const [error,setError]=useState(''),[notice,setNotice]=useState('');

 const load=useCallback(async()=>{
  setLoading(true);
  try{
   const all:Banner[]=[];
   for(let page=1;page<=20;page++){
    const data=await api<Page<Banner>>(`banners/?page=${page}`);
    all.push(...data.results);
    if(!data.next)break;
   }
   setRows(all);setError('');
  }catch(e){setError((e as Error).message)}
  finally{setLoading(false)}
 },[api]);
 useEffect(()=>{const timer=setTimeout(()=>void load(),0);return()=>clearTimeout(timer)},[load]);

 const visible=useMemo(()=>{
  const term=search.trim().toLowerCase();
  return rows
   .filter(row=>row.placement===view&&(!term||`${row.title} ${row.subtitle} ${row.eyebrow}`.toLowerCase().includes(term)))
   .sort((a,b)=>a.sort_order-b.sort_order||a.id-b.id);
 },[rows,view,search]);

 // A tick must not act on a row the filter has since removed.
 function requery(apply:()=>void){setPicked([]);apply()}
 const allShown=visible.length>0&&picked.length===visible.length;
 function togglePick(id:number){setPicked(current=>current.includes(id)?current.filter(value=>value!==id):[...current,id])}

 function start(item?:Banner){
  setSelectedId(item?.id??null);
  setDraft(item?{
   title:item.title,subtitle:item.subtitle,eyebrow:item.eyebrow,button_label:item.button_label,
   placement:item.placement,section:item.section||'categories',
   image_url:item.image_url||item.image||'',link_url:item.link_url,
   is_active:item.is_active,sort_order:String(item.sort_order),
  }:blank(view));
  setOpen(true);setError('');setNotice('');window.scrollTo(0,0);
 }

 async function save(event:FormEvent){
  event.preventDefault();
  setBusy(true);setError('');
  try{
   await api(`banners/${selectedId?`${selectedId}/`:''}`,selectedId?'PATCH':'POST',{
    title:draft.title.trim(),subtitle:draft.subtitle.trim(),eyebrow:draft.eyebrow.trim(),
    button_label:draft.button_label.trim()||'Shop now',
    placement:draft.placement,section:draft.section,
    image_url:draft.image_url.trim(),link_url:draft.link_url.trim(),
    is_active:draft.is_active,sort_order:Number(draft.sort_order)||0,
   });
   setOpen(false);
   setNotice(selectedId?'Banner updated. The storefront is live with it now.':'Banner created.');
   await load();
  }catch(e){setError((e as Error).message)}
  finally{setBusy(false)}
 }

 async function publish(item:Banner){
  setError('');
  try{
   await api(`banners/${item.id}/`,'PATCH',{is_active:!item.is_active});
   setNotice(item.is_active?'Banner hidden from the storefront.':'Banner is live on the storefront.');
   await load();
  }catch(e){setError((e as Error).message)}
 }

 /** Delete for good. Hiding keeps a banner to bring back later; this is for
  *  one that should not exist at all. Confirmed first, because unlike Hide
  *  there is nothing to undo it with. */
 async function remove(item:Banner){
  if(!window.confirm(`Delete “${item.title}”? This cannot be undone — use Hide if you may want it back.`))return;
  setBusy(true);setError('');
  try{
   await api(`banners/${item.id}/`,'DELETE');
   setOpen(false);setNotice('Banner deleted.');
   await load();
  }catch(e){setError((e as Error).message)}finally{setBusy(false)}
 }

 /** Delete every ticked banner. Reports per banner what did not happen rather
  *  than claiming a clean sweep. */
 async function bulkRemove(){
  const chosen=rows.filter(row=>picked.includes(row.id));
  if(!window.confirm(`Delete ${chosen.length} banner${chosen.length===1?'':'s'}? This cannot be undone.`))return;
  setBusy(true);setError('');setNotice('');
  const failures:string[]=[];
  let removed=0;
  for(const item of chosen){
   try{await api(`banners/${item.id}/`,'DELETE');removed+=1}
   catch(e){failures.push(`${item.title}: ${(e as Error).message}`)}
  }
  setBusy(false);setPicked([]);
  if(failures.length)setError(`${failures.length} of ${chosen.length} could not be deleted. ${failures.join(' ')}`);
  else setNotice(`${removed} banner${removed===1?'':'s'} deleted.`);
  await load();
 }

 /** Show or hide every ticked banner, reporting per banner what did not happen
  *  rather than claiming a clean sweep. */
 async function bulkPublish(next:boolean){
  setBusy(true);setError('');setNotice('');
  const chosen=rows.filter(row=>picked.includes(row.id));
  const failures:string[]=[];
  let changed=0;
  for(const item of chosen){
   if(item.is_active===next)continue;
   try{await api(`banners/${item.id}/`,'PATCH',{is_active:next});changed+=1}
   catch(e){failures.push(`${item.title}: ${(e as Error).message}`)}
  }
  setBusy(false);setPicked([]);
  if(failures.length)setError(`${failures.length} of ${chosen.length} could not be changed. ${failures.join(' ')}`);
  else setNotice(`${changed} banner${changed===1?'':'s'} ${next?'shown on':'hidden from'} the storefront.`);
  await load();
 }

 // The offer strip draws a line of text and nothing else, so its editor offers
 // nothing else: an eyebrow pill, a button label and an uploader are all shape
 // the strip has no room for, and a field the storefront ignores is worse than
 // no field at all.
 const isOffer=draft.placement==='offer';

 if(open)return <div className="ystore">
  <section className="ystore-page" aria-label={selectedId?'Edit banner':'Add banner'}>
   <button type="button" className="ystore-back" onClick={()=>setOpen(false)}><ArrowLeft size={16}/> Online store</button>
   <div className="ystore-page-head"><h3>{selectedId?draft.title||'Edit banner':'Add banner'}</h3></div>
   {error&&<p className="adm-alert" role="alert">{error}</p>}
   <form onSubmit={save}>
    <div className="ystore-editor">
     <div className="ystore-main">
      <section className="ystore-card">
       <h4>{isOffer?'Offer':'Content'}</h4>
       {isOffer
        ? <p className="ystore-help">The strip is one running line of text. The title and the line under it are read as a sentence, so keep them short.</p>
        : <label>Eyebrow<input maxLength={80} disabled={!canManage} value={draft.eyebrow} onChange={event=>setDraft({...draft,eyebrow:event.target.value})} placeholder="NEW IN"/></label>}
       <label>{isOffer?'Offer':'Title'}<input required maxLength={160} disabled={!canManage} value={draft.title} onChange={event=>setDraft({...draft,title:event.target.value})} placeholder={isOffer?'Free delivery on orders over 2,999':undefined}/></label>
       <label>{isOffer?'Detail':'Subtitle'}<textarea maxLength={240} disabled={!canManage} rows={isOffer?2:3} value={draft.subtitle} onChange={event=>setDraft({...draft,subtitle:event.target.value})} placeholder={isOffer?'Anywhere in India.':undefined}/></label>
      </section>
      {/* The strip is an announcement rather than a way somewhere, so it has
          neither a button to label nor a destination to set. */}
      {!isOffer&&<section className="ystore-card">
       <h4>Button</h4>
       <label>Label<input maxLength={40} disabled={!canManage} value={draft.button_label} onChange={event=>setDraft({...draft,button_label:event.target.value})} placeholder="Shop now"/></label>
       <label>Links to<input maxLength={240} disabled={!canManage} value={draft.link_url} onChange={event=>setDraft({...draft,link_url:event.target.value})} placeholder="/shop?category=Filament"/></label>
       <p className="ystore-help">A path on this store, such as /shop or /category/filament, or a full address.</p>
      </section>}
     </div>
     <aside className="ystore-side">
      <section className="ystore-card">
       <h4>Visibility</h4>
       <label className="ystore-check">
        <input type="checkbox" disabled={!canManage} checked={draft.is_active} onChange={event=>setDraft({...draft,is_active:event.target.checked})}/> Show on the storefront
       </label>
       <p className="ystore-help">{draft.placement==='popup'?'The first visible popup by display order appears when a visitor enters the site. Hide it when the offer ends.':'Saving a shown banner puts it live immediately.'}</p>
      </section>
      {/* No artwork on the offer strip: it draws text only, so an uploader here
          would invite a picture the storefront then ignores. */}
      {!isOffer&&<section className="ystore-card">
       <h4>Artwork</h4>
       <p className="ystore-help">{draft.placement==='hero'?'Recommended: 3:1 (for example 1800 × 600 px). Keep important content centred for mobile.':draft.placement==='popup'?'Recommended: square 1:1 (for example 1000 × 1000 px).':'Recommended: wide 3:1 artwork; leave room for text.'}</p>
       {/* The uploader takes a clip as well as a picture: a hero slide renders a
           silent looping video when the file is one. */}
       {canManage
        ? <AdminImageField label={draft.placement==='hero'?'Image or video':'Image'} folder="banners" allowVideo={draft.placement==='hero'} value={draft.image_url} onChange={url=>setDraft({...draft,image_url:url})}/>
        : draft.image_url
         ? <img src={draft.image_url} alt={draft.title} style={{maxWidth:'100%',borderRadius:8}}/>
         : <p className="ystore-help">No artwork</p>}
      </section>}
      <section className="ystore-card">
       <h4>{isOffer?'Order':'Placement'}</h4>
       {/* Reached from the Offer strip view, so the kind is already settled; a
           dropdown here would only offer to move it somewhere else. */}
       {!isOffer&&<label>Kind
        <select disabled={!canManage} value={draft.placement} onChange={event=>setDraft({...draft,placement:event.target.value as Placement})}>
         <option value="offer">Offer strip (above the hero)</option>
         <option value="hero">Hero carousel</option>
         <option value="promo">Promotional strip</option>
         <option value="popup">Festival popup</option>
        </select>
       </label>}
       {draft.placement==='promo'&&<label>Position on the homepage
        <select disabled={!canManage} value={draft.section} onChange={event=>setDraft({...draft,section:event.target.value})}>
         {SLOTS.map(([value,text])=><option key={value} value={value}>{text}</option>)}
        </select>
       </label>}
       <label>Display order<input type="number" min="0" disabled={!canManage} value={draft.sort_order} onChange={event=>setDraft({...draft,sort_order:event.target.value})}/></label>
      </section>
     </aside>
    </div>
    <div className="ystore-actions">
     {selectedId&&canManage&&<button type="button" className="ystore-delete" disabled={busy}
       onClick={()=>{const item=rows.find(row=>row.id===selectedId);if(item)void remove(item)}}>
      <Trash size={15}/> Delete
     </button>}
     <button type="button" onClick={()=>setOpen(false)}>Cancel</button>
     {canManage&&<button className="adm-primary" disabled={busy}>{busy?'Saving…':'Save'}</button>}
    </div>
   </form>
  </section>
 </div>;

 return <div className="ystore">
  <div className="ystore-head">
   <div><h2>Online store</h2><p>The artwork and wording your customers see on the homepage.</p></div>
   <div className="ystore-head-actions">
    <a className="ystore-view" href="/" target="_blank" rel="noreferrer">View storefront</a>
    {canManage&&<button className="adm-primary" onClick={()=>start()}><Plus size={17}/> Add banner</button>}
   </div>
  </div>
  {notice&&<p className="adm-success" role="status">{notice}</p>}
  {error&&<p className="adm-alert" role="alert">{error}</p>}

  <section className="ystore-panel">
   <div className="ystore-views" role="group" aria-label="Banner kinds">
    {VIEWS.map(item=><button key={item.key} className={view===item.key?'active':''}
      onClick={()=>requery(()=>setView(item.key))}>
     {item.label}<span>{rows.filter(row=>row.placement===item.key).length}</span>
    </button>)}
   </div>

   <div className="ystore-filters">
    <label className="ystore-search">
     <MagnifyingGlass size={17}/>
     <input aria-label="Search banners" placeholder="Search banners" value={search} onChange={event=>requery(()=>setSearch(event.target.value))}/>
    </label>
   </div>

   {picked.length>0&&canManage&&<div className="ystore-bulk" role="status">
    <span>{picked.length} selected</span>
    <div>
     <button type="button" disabled={busy} onClick={()=>void bulkPublish(true)}>Show</button>
     <button type="button" disabled={busy} onClick={()=>void bulkPublish(false)}>Hide</button>
     <button type="button" className="ystore-bulk-delete" disabled={busy} onClick={()=>void bulkRemove()}>Delete</button>
     <button type="button" disabled={busy} onClick={()=>setPicked([])}>Clear</button>
    </div>
   </div>}

   {visible.length?<div className="ystore-table-wrap">
    <table>
     <thead><tr>
      {canManage&&<th className="ystore-tick"><input type="checkbox" aria-label="Select all banners" checked={allShown} onChange={()=>setPicked(allShown?[]:visible.map(row=>row.id))}/></th>}
      <th>Banner</th>
      {view==='promo'&&<th>Position</th>}
      <th>Links to</th><th className="ystore-num">Order</th><th>Status</th><th></th>
     </tr></thead>
     <tbody>{visible.map(item=>{
      const art=item.image||item.image_url;
      return <tr key={item.id} className={picked.includes(item.id)?'ystore-picked':undefined}>
       {canManage&&<td className="ystore-tick"><input type="checkbox" aria-label={`Select ${item.title}`} checked={picked.includes(item.id)} onChange={()=>togglePick(item.id)}/></td>}
       <td>
        <button className="ystore-title" onClick={()=>start(item)}>
         <span className="ystore-thumb">{art?<img src={art} alt="" loading="lazy"/>:<ImageSquare size={18}/>}</span>
         <span><strong>{item.title}</strong><small>{item.eyebrow||item.subtitle||'No subtitle'}</small></span>
        </button>
       </td>
       {view==='promo'&&<td className="ystore-muted">{slotLabel(item.section)}</td>}
       <td className="ystore-muted"><code>{item.link_url||'—'}</code></td>
       <td className="ystore-num">{item.sort_order}</td>
       <td><span className={`ystore-state ${item.is_active?'live':'hidden'}`}>{item.is_active?'Live':'Hidden'}</span></td>
       <td>{canManage&&<button className="ystore-text-button" onClick={()=>void publish(item)}>{item.is_active?'Hide':'Show'}</button>}</td>
      </tr>;
     })}</tbody>
    </table>
   </div>:<div className="ystore-empty">
    <Storefront size={29}/>
    <strong>{loading?'Loading banners…':'No banners here yet'}</strong>
    <p>Add one and it appears on the homepage as soon as you show it.</p>
   </div>}
  </section>
 </div>;
}
