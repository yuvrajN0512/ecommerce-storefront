import {useCallback,useEffect,useMemo,useState,type FormEvent} from 'react';
import {ArrowLeft,ChatCircleText,EnvelopeSimple,MagnifyingGlass,Phone,Trash} from '@phosphor-icons/react';
import './AdminEnquiriesManager.css';

type Api=<T>(path:string,method?:string,body?:unknown)=>Promise<T>;
type Page<T>={results:T[];next:string|null};
type Status='new'|'open'|'done';
type Enquiry={id:number;name:string;mobile:string;email:string;subject:string;subject_label:string;
 message:string;status:Status;staff_note:string;created_at:string;updated_at:string};

const STATUSES:{key:Status;label:string}[]=[
 {key:'new',label:'New'},
 {key:'open',label:'In progress'},
 {key:'done',label:'Answered'},
];
const statusLabel=(value:Status)=>STATUSES.find(item=>item.key===value)?.label??value;

/** Saved views, as the other resource lists in this admin carry them. */
const VIEWS=[
 {key:'all',label:'All'},
 {key:'new',label:'New'},
 {key:'open',label:'In progress'},
 {key:'done',label:'Answered'},
] as const;

const when=(value:string)=>new Date(value).toLocaleString('en-IN',
 {day:'numeric',month:'short',year:'numeric',hour:'numeric',minute:'2-digit'});

export function AdminEnquiriesManager({api,canManage=true}:{api:Api;canManage?:boolean}){
 const [rows,setRows]=useState<Enquiry[]>([]);
 const [openId,setOpenId]=useState<number|null>(null);
 const [draftStatus,setDraftStatus]=useState<Status>('new'),[draftNote,setDraftNote]=useState('');
 const [view,setView]=useState<string>('all'),[search,setSearch]=useState('');
 const [picked,setPicked]=useState<number[]>([]);
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');

 const load=useCallback(async()=>{
  try{
   const items:Enquiry[]=[];
   for(let page=1;page<=100;page++){
    const data=await api<Page<Enquiry>>(`enquiries/?page=${page}`);
    items.push(...data.results);
    if(!data.next)break;
   }
   setRows(items);
  }catch(e){setError((e as Error).message)}
 },[api]);
 useEffect(()=>{const timer=setTimeout(()=>void load(),0);return()=>clearTimeout(timer)},[load]);

 const visible=useMemo(()=>{
  const term=search.trim().toLowerCase();
  return rows.filter(item=>
   (view==='all'||item.status===view)&&
   (!term||item.name.toLowerCase().includes(term)||item.mobile.includes(term)
    ||item.message.toLowerCase().includes(term)||item.subject_label.toLowerCase().includes(term)));
 },[rows,view,search]);

 // A tick must never act on a row that is no longer listed, so the selection
 // is dropped whenever the view or search changes what is on screen.
 function requery(apply:()=>void){setPicked([]);apply()}

 const allShown=visible.length>0&&picked.length===visible.length;
 function toggleAll(){setPicked(allShown?[]:visible.map(item=>item.id))}
 function togglePick(id:number){setPicked(current=>current.includes(id)?current.filter(value=>value!==id):[...current,id])}

 const open=rows.find(item=>item.id===openId);

 function start(item:Enquiry){
  setOpenId(item.id);setDraftStatus(item.status);setDraftNote(item.staff_note||'');
  setError('');setNotice('');window.scrollTo(0,0);
 }

 async function save(event:FormEvent){
  event.preventDefault();setBusy(true);setError('');
  try{
   await api(`enquiries/${openId}/`,'PATCH',{status:draftStatus,staff_note:draftNote.trim()});
   setOpenId(null);setNotice('Enquiry updated.');
   await load();
  }catch(e){setError((e as Error).message)}finally{setBusy(false)}
 }

 async function remove(){
  setBusy(true);setError('');
  try{
   await api(`enquiries/${openId}/`,'DELETE');
   setOpenId(null);setNotice('Enquiry deleted.');
   await load();
  }catch(e){setError((e as Error).message)}finally{setBusy(false)}
 }

 /** Bulk status change. Reports per enquiry what did not happen and why
  *  rather than claiming a clean sweep. */
 async function bulkStatus(next:Status){
  setBusy(true);setError('');setNotice('');
  const chosen=rows.filter(item=>picked.includes(item.id));
  const failures:string[]=[];
  let changed=0;
  for(const item of chosen){
   if(item.status===next)continue;
   try{await api(`enquiries/${item.id}/`,'PATCH',{status:next});changed+=1}
   catch(e){failures.push(`${item.name}: ${(e as Error).message}`)}
  }
  setBusy(false);setPicked([]);
  if(failures.length)setError(`${failures.length} of ${chosen.length} could not be changed. ${failures.join(' ')}`);
  else setNotice(`${changed} enquir${changed===1?'y':'ies'} marked ${statusLabel(next).toLowerCase()}.`);
  await load();
 }

 if(open)return <div className="yenq">
  <section className="yenq-page" aria-label="Enquiry">
   <button type="button" className="yenq-back" onClick={()=>setOpenId(null)}><ArrowLeft size={16}/> Enquiries</button>
   <div className="yenq-head">
    <div><h2>{open.name}</h2><p>{open.subject_label} · {when(open.created_at)}</p></div>
    <span className={`yenq-state ${open.status}`}>{statusLabel(open.status)}</span>
   </div>
   {error&&<p className="adm-alert" role="alert">{error}</p>}

   <div className="yenq-editor">
    <div className="yenq-main">
     <section className="yenq-card">
      <h3>Their message</h3>
      {/* Whitespace preserved: someone who laid out a list of part numbers
          should not have it collapsed into a paragraph. */}
      <p className="yenq-message">{open.message}</p>
     </section>
     {canManage&&<form className="yenq-card" onSubmit={save}>
      <h3>Your answer</h3>
      <label>Status
       <select value={draftStatus} onChange={event=>setDraftStatus(event.target.value as Status)}>
        {STATUSES.map(item=><option key={item.key} value={item.key}>{item.label}</option>)}
       </select>
      </label>
      <label>Note
       <textarea rows={5} value={draftNote} onChange={event=>setDraftNote(event.target.value)}
                 placeholder="What you told them, and anything the next person needs to know."/>
      </label>
      <p className="yenq-help">This note stays in the admin. It is never shown to the sender.</p>
      <div className="yenq-actions">
       <button type="button" onClick={()=>setOpenId(null)}>Cancel</button>
       <button className="adm-primary" disabled={busy}>{busy?'Saving…':'Save'}</button>
      </div>
     </form>}
    </div>

    <aside className="yenq-side">
     <section className="yenq-card">
      <h3>Reply to</h3>
      <a className="yenq-contact" href={`tel:${open.mobile}`}><Phone size={17}/> {open.mobile}</a>
      {open.email
       ? <a className="yenq-contact" href={`mailto:${open.email}`}><EnvelopeSimple size={17}/> {open.email}</a>
       : <p className="yenq-help">No email given — reply on the mobile number.</p>}
     </section>
     {canManage&&<section className="yenq-card yenq-danger">
      <h3>Delete enquiry</h3>
      <p className="yenq-help">Removes the message for good. Use it for spam, not for enquiries you have answered — mark those Answered instead.</p>
      <button type="button" disabled={busy} onClick={()=>void remove()}><Trash size={16}/> Delete enquiry</button>
     </section>}
    </aside>
   </div>
  </section>
 </div>;

 return <div className="yenq">
  <div className="yenq-head">
   <div><h2>Enquiries</h2><p>Messages sent from the contact page on the storefront.</p></div>
  </div>
  {notice&&<p className="adm-success" role="status">{notice}</p>}
  {error&&<p className="adm-alert" role="alert">{error}</p>}

  <section className="yenq-panel">
   <div className="yenq-views" role="group" aria-label="Enquiry views">
    {VIEWS.map(item=><button key={item.key} className={view===item.key?'active':''}
      onClick={()=>requery(()=>setView(item.key))}>
     {item.label}<span>{item.key==='all'?rows.length:rows.filter(row=>row.status===item.key).length}</span>
    </button>)}
   </div>

   <div className="yenq-filters">
    <label className="yenq-search">
     <MagnifyingGlass size={17}/>
     <input aria-label="Search enquiries" placeholder="Search name, mobile or message"
            value={search} onChange={event=>requery(()=>setSearch(event.target.value))}/>
    </label>
   </div>

   {picked.length>0&&canManage&&<div className="yenq-bulk" role="status">
    <span>{picked.length} selected</span>
    <div>
     <button type="button" disabled={busy} onClick={()=>void bulkStatus('open')}>Mark in progress</button>
     <button type="button" disabled={busy} onClick={()=>void bulkStatus('done')}>Mark answered</button>
     <button type="button" disabled={busy} onClick={()=>setPicked([])}>Clear</button>
    </div>
   </div>}

   {visible.length?<div className="yenq-table-wrap">
    <table>
     <thead><tr>
      {canManage&&<th className="yenq-tick"><input type="checkbox" aria-label="Select all enquiries" checked={allShown} onChange={toggleAll}/></th>}
      <th>From</th><th>About</th><th>Message</th><th>Received</th><th>Status</th>
     </tr></thead>
     <tbody>{visible.map(item=>
      <tr key={item.id} className={picked.includes(item.id)?'yenq-picked':undefined}>
       {canManage&&<td className="yenq-tick"><input type="checkbox" aria-label={`Select the enquiry from ${item.name}`}
                                                    checked={picked.includes(item.id)} onChange={()=>togglePick(item.id)}/></td>}
       <td>
        <button className="yenq-title" onClick={()=>start(item)}>
         <strong>{item.name}</strong>
         <small>{item.mobile}</small>
        </button>
       </td>
       <td className="yenq-muted">{item.subject_label}</td>
       <td className="yenq-excerpt">{item.message}</td>
       <td className="yenq-muted">{when(item.created_at)}</td>
       <td><span className={`yenq-state ${item.status}`}>{statusLabel(item.status)}</span></td>
      </tr>)}</tbody>
    </table>
   </div>:<div className="yenq-empty">
    <ChatCircleText size={29}/>
    <strong>{rows.length?'No enquiries match':'No enquiries yet'}</strong>
    <p>{rows.length?'Try another search or view.':'Messages sent from the contact page arrive here.'}</p>
   </div>}
  </section>
 </div>;
}
