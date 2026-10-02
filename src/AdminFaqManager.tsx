import {useCallback,useEffect,useMemo,useState,type FormEvent} from 'react';
import {ArrowLeft,MagnifyingGlass,Plus,Question,Trash} from '@phosphor-icons/react';
import './AdminFaqManager.css';

type Api=<T>(path:string,method?:string,body?:unknown)=>Promise<T>;
type Page<T>={results:T[];next:string|null};
type Faq={id:number;question:string;answer:string;is_active:boolean;sort_order:number};
type Draft={question:string;answer:string;is_active:boolean;sort_order:string};
type Section={faq_eyebrow:string;faq_heading:string;faq_intro:string;faq_button_label:string;faq_button_url:string};

const blank:Draft={question:'',answer:'',is_active:true,sort_order:'0'};

/** Saved views, as the other resource lists in this admin carry them. */
const VIEWS=[
 {key:'all',label:'All'},
 {key:'shown',label:'Shown'},
 {key:'hidden',label:'Hidden'},
] as const;

export function AdminFaqManager({api,canManage=true}:{api:Api;canManage?:boolean}){
 const [rows,setRows]=useState<Faq[]>([]);
 const [selectedId,setSelectedId]=useState<number|null>(null),[draft,setDraft]=useState<Draft>(blank);
 const [open,setOpen]=useState(false);
 const [view,setView]=useState<string>('all'),[search,setSearch]=useState('');
 const [picked,setPicked]=useState<number[]>([]);
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 // The wording around the list, which lives on the store settings row.
 const [section,setSection]=useState<Section|null>(null),[sectionOpen,setSectionOpen]=useState(false);

 const load=useCallback(async()=>{
  try{
   const items:Faq[]=[];
   for(let page=1;page<=100;page++){
    const data=await api<Page<Faq>>(`faqs/?page=${page}`);
    items.push(...data.results);
    if(!data.next)break;
   }
   setRows(items);
  }catch(e){setError((e as Error).message)}
 },[api]);
 useEffect(()=>{const timer=setTimeout(()=>void load(),0);return()=>clearTimeout(timer)},[load]);
 useEffect(()=>{
  let live=true;
  api<Section>('faq-section/').then(row=>{if(live)setSection(row)})
   // A staffer without content.manage can still read the questions; the
   // heading panel simply does not appear for them.
   .catch(()=>{});
  return()=>{live=false};
 },[api]);

 const visible=useMemo(()=>{
  const term=search.trim().toLowerCase();
  return rows.filter(item=>
   (view==='all'||(view==='shown')===item.is_active)&&
   (!term||item.question.toLowerCase().includes(term)||item.answer.toLowerCase().includes(term)));
 },[rows,view,search]);

 // A tick must never act on a row that is no longer listed.
 function requery(apply:()=>void){setPicked([]);apply()}
 const allShown=visible.length>0&&picked.length===visible.length;
 function toggleAll(){setPicked(allShown?[]:visible.map(item=>item.id))}
 function togglePick(id:number){setPicked(current=>current.includes(id)?current.filter(value=>value!==id):[...current,id])}

 async function saveSection(event:FormEvent){
  event.preventDefault();
  if(!section)return;
  setBusy(true);setError('');
  try{
   setSection(await api<Section>('faq-section/','PATCH',section));
   setSectionOpen(false);setNotice('Section heading saved.');
  }catch(e){setError((e as Error).message)}finally{setBusy(false)}
 }

 function start(item?:Faq){
  setSelectedId(item?.id??null);
  setDraft(item
   ? {question:item.question,answer:item.answer,is_active:item.is_active,sort_order:String(item.sort_order)}
   : {...blank,sort_order:String(rows.length)});
  setOpen(true);setError('');setNotice('');window.scrollTo(0,0);
 }

 async function save(event:FormEvent){
  event.preventDefault();setBusy(true);setError('');
  try{
   await api(`faqs/${selectedId?`${selectedId}/`:''}`,selectedId?'PATCH':'POST',{
    question:draft.question.trim(),answer:draft.answer.trim(),
    is_active:draft.is_active,sort_order:Number(draft.sort_order)||0,
   });
   setOpen(false);setNotice(selectedId?'Question saved.':'Question added.');
   await load();
  }catch(e){setError((e as Error).message)}finally{setBusy(false)}
 }

 async function toggle(item:Faq){
  setError('');
  try{
   await api(`faqs/${item.id}/`,'PATCH',{is_active:!item.is_active});
   setNotice(item.is_active?'Question hidden.':'Question shown.');
   await load();
  }catch(e){setError((e as Error).message)}
 }

 /** Confirmed first: hiding keeps the wording, this does not. */
 async function remove(){
  if(!window.confirm(`Delete “${draft.question}”? This cannot be undone — hide it instead to keep the wording.`))return;
  setBusy(true);setError('');
  try{
   await api(`faqs/${selectedId}/`,'DELETE');
   setOpen(false);setNotice('Question deleted.');
   await load();
  }catch(e){setError((e as Error).message)}finally{setBusy(false)}
 }

 /** Reports per question what did not happen rather than claiming a clean sweep. */
 async function bulkActive(next:boolean){
  setBusy(true);setError('');setNotice('');
  const chosen=rows.filter(item=>picked.includes(item.id));
  const failures:string[]=[];
  let changed=0;
  for(const item of chosen){
   if(item.is_active===next)continue;
   try{await api(`faqs/${item.id}/`,'PATCH',{is_active:next});changed+=1}
   catch(e){failures.push(`${item.question}: ${(e as Error).message}`)}
  }
  setBusy(false);setPicked([]);
  if(failures.length)setError(`${failures.length} of ${chosen.length} could not be changed. ${failures.join(' ')}`);
  else setNotice(`${changed} question${changed===1?'':'s'} ${next?'shown':'hidden'}.`);
  await load();
 }

 if(open)return <div className="yfaq">
  <section className="yfaq-page" aria-label={selectedId?'Edit question':'Add question'}>
   <button type="button" className="yfaq-back" onClick={()=>setOpen(false)}><ArrowLeft size={16}/> FAQs</button>
   <div className="yfaq-page-head"><h3>{selectedId?'Edit question':'Add a question'}</h3></div>
   {error&&<p className="adm-alert" role="alert">{error}</p>}
   <form onSubmit={save}>
    <div className="yfaq-editor">
     <div className="yfaq-main">
      <section className="yfaq-card">
       <h4>Question and answer</h4>
       <label>Question<input required maxLength={200} disabled={!canManage} value={draft.question}
         onChange={event=>setDraft({...draft,question:event.target.value})}
         placeholder="Do you provide a GST bill?"/></label>
       <label>Answer<textarea required maxLength={1200} rows={8} disabled={!canManage} value={draft.answer}
         onChange={event=>setDraft({...draft,answer:event.target.value})}
         placeholder="Answer it the way you would on the phone."/></label>
       <p className="yfaq-help">Plain paragraphs. The homepage shows the answer when a visitor opens the question.</p>
      </section>
     </div>
     <aside className="yfaq-side">
      <section className="yfaq-card">
       <h4>Status</h4>
       <label className="yfaq-check"><input type="checkbox" disabled={!canManage} checked={draft.is_active}
         onChange={event=>setDraft({...draft,is_active:event.target.checked})}/> Show on the homepage</label>
       <p className="yfaq-help">Hiding keeps the wording here without showing it to shoppers.</p>
       <label>Display order<input type="number" min="0" disabled={!canManage} value={draft.sort_order}
         onChange={event=>setDraft({...draft,sort_order:event.target.value})}/></label>
      </section>
      {selectedId&&canManage&&<section className="yfaq-card yfaq-danger">
       <h4>Delete question</h4>
       <p className="yfaq-help">Removes it for good. Hide it instead if you may want the wording back.</p>
       <button type="button" disabled={busy} onClick={()=>void remove()}><Trash size={16}/> Delete question</button>
      </section>}
     </aside>
    </div>
    <div className="yfaq-actions">
     <button type="button" onClick={()=>setOpen(false)}>Cancel</button>
     {canManage&&<button className="adm-primary" disabled={busy}>{busy?'Saving…':'Save'}</button>}
    </div>
   </form>
  </section>
 </div>;

 return <div className="yfaq">
  <div className="yfaq-head">
   <div><h2>FAQs</h2><p>The questions answered at the foot of your homepage.</p></div>
   {canManage&&<button className="adm-primary" onClick={()=>start()}><Plus size={17}/> Add question</button>}
  </div>
  {notice&&<p className="adm-success" role="status">{notice}</p>}
  {error&&<p className="adm-alert" role="alert">{error}</p>}

  {section&&<section className="yfaq-section">
   <div className="yfaq-section-head">
    <div>
     <h3>Section heading</h3>
     <p>The wording above the questions on your homepage.</p>
    </div>
    {canManage&&<button type="button" className="yfaq-text-button"
      onClick={()=>setSectionOpen(value=>!value)}>{sectionOpen?'Close':'Edit'}</button>}
   </div>
   {sectionOpen&&canManage
    ? <form onSubmit={saveSection}>
       <div className="yfaq-section-grid">
        <label>Eyebrow<input maxLength={80} value={section.faq_eyebrow}
          onChange={event=>setSection({...section,faq_eyebrow:event.target.value})} placeholder="FREQUENTLY ASKED"/></label>
        <label>Heading<input maxLength={160} value={section.faq_heading}
          onChange={event=>setSection({...section,faq_heading:event.target.value})} placeholder="Discover more in our FAQs"/></label>
        <label className="yfaq-wide">Intro<textarea rows={2} maxLength={320} value={section.faq_intro}
          onChange={event=>setSection({...section,faq_intro:event.target.value})}/></label>
        <label>Button label<input maxLength={60} value={section.faq_button_label}
          onChange={event=>setSection({...section,faq_button_label:event.target.value})} placeholder="Contact Us"/></label>
        <label>Button link<input maxLength={200} value={section.faq_button_url}
          onChange={event=>setSection({...section,faq_button_url:event.target.value})} placeholder="/contact"/></label>
       </div>
       <p className="yfaq-help">Leave the button label empty to drop the button from the section.</p>
       <div className="yfaq-actions">
        <button type="button" onClick={()=>setSectionOpen(false)}>Cancel</button>
        <button className="adm-primary" disabled={busy}>{busy?'Saving…':'Save heading'}</button>
       </div>
      </form>
    : <dl className="yfaq-section-read">
       <div><dt>Eyebrow</dt><dd>{section.faq_eyebrow||'—'}</dd></div>
       <div><dt>Heading</dt><dd>{section.faq_heading||'—'}</dd></div>
       <div><dt>Intro</dt><dd>{section.faq_intro||'—'}</dd></div>
       <div><dt>Button</dt><dd>{section.faq_button_label?`${section.faq_button_label} → ${section.faq_button_url||'/contact'}`:'None'}</dd></div>
      </dl>}
  </section>}

  <section className="yfaq-panel">
   <div className="yfaq-views" role="group" aria-label="FAQ views">
    {VIEWS.map(item=><button key={item.key} className={view===item.key?'active':''}
      onClick={()=>requery(()=>setView(item.key))}>
     {item.label}<span>{item.key==='all'?rows.length:rows.filter(row=>row.is_active===(item.key==='shown')).length}</span>
    </button>)}
   </div>

   <div className="yfaq-filters">
    <label className="yfaq-search">
     <MagnifyingGlass size={17}/>
     <input aria-label="Search questions" placeholder="Search questions and answers"
            value={search} onChange={event=>requery(()=>setSearch(event.target.value))}/>
    </label>
   </div>

   {picked.length>0&&canManage&&<div className="yfaq-bulk" role="status">
    <span>{picked.length} selected</span>
    <div>
     <button type="button" disabled={busy} onClick={()=>void bulkActive(true)}>Show</button>
     <button type="button" disabled={busy} onClick={()=>void bulkActive(false)}>Hide</button>
     <button type="button" disabled={busy} onClick={()=>setPicked([])}>Clear</button>
    </div>
   </div>}

   {visible.length?<div className="yfaq-table-wrap">
    <table>
     <thead><tr>
      {canManage&&<th className="yfaq-tick"><input type="checkbox" aria-label="Select all questions" checked={allShown} onChange={toggleAll}/></th>}
      <th>Question</th><th className="yfaq-num">Order</th><th>Status</th><th></th>
     </tr></thead>
     <tbody>{visible.map(item=>
      <tr key={item.id} className={picked.includes(item.id)?'yfaq-picked':undefined}>
       {canManage&&<td className="yfaq-tick"><input type="checkbox" aria-label={`Select ${item.question}`}
          checked={picked.includes(item.id)} onChange={()=>togglePick(item.id)}/></td>}
       <td>
        <button className="yfaq-title" onClick={()=>start(item)}>
         <strong>{item.question}</strong>
         <small>{item.answer}</small>
        </button>
       </td>
       <td className="yfaq-num">{item.sort_order}</td>
       <td><span className={`yfaq-state ${item.is_active?'on':'off'}`}>{item.is_active?'Shown':'Hidden'}</span></td>
       <td>{canManage&&<button className="yfaq-text-button" onClick={()=>void toggle(item)}>{item.is_active?'Hide':'Show'}</button>}</td>
      </tr>)}</tbody>
    </table>
   </div>:<div className="yfaq-empty">
    <Question size={29}/>
    <strong>{rows.length?'No questions match':'No questions yet'}</strong>
    <p>{rows.length?'Try another search or view.':'Add the questions shoppers ask and they appear on your homepage.'}</p>
   </div>}
  </section>
 </div>;
}
