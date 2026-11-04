import {useCallback,useEffect,useMemo,useState,type FormEvent} from 'react';
import {ArrowLeft,ArrowDown,ArrowUp,FileText,MagnifyingGlass,Plus,Trash} from '@phosphor-icons/react';
import {AdminImageField} from './AdminImageField';
import {SkeletonTable} from './components/Skeleton';
import {showAdminError} from './adminErrors';
import './AdminPagesManager.css';

type Api=<T>(path:string,method?:string,body?:unknown)=>Promise<T>;
type Page<T>={results:T[];next:string|null};
type Menu='services'|'support'|'about';
type Status='draft'|'published';
type Block={heading:string;body:string;points:string[];image:string;alt:string};
type Note={heading:string;body:string};
type ServicePage={id:number;menu:Menu;slug:string;nav_label:string;title:string;eyebrow:string;intro:string;
 hero_image_url:string;hero_alt:string;hero_kicker:string;points:string[];blocks:Block[];
 notes_heading:string;notes:Note[];contact_heading:string;contact_body:string;
 contact_email:string;contact_phone:string;contact_address:string;contact_map_url:string;
 seo_title:string;seo_description:string;status:Status;
 sort_order:number;created_at:string;updated_at:string};
type Draft=Omit<ServicePage,'id'|'created_at'|'updated_at'>;

const MENUS:{key:Menu;label:string}[]=[
 {key:'services',label:'Services'},
 {key:'support',label:'Support'},
 {key:'about',label:'About us'},
];
const VIEWS=[
 {key:'all',label:'All'},
 {key:'published',label:'Published'},
 {key:'draft',label:'Drafts'},
] as const;

const blankBlock=():Block=>({heading:'',body:'',points:[],image:'',alt:''});
const blankNote=():Note=>({heading:'',body:''});
const blank:Draft={menu:'services',slug:'',nav_label:'',title:'',eyebrow:'SERVICES',intro:'',
 hero_image_url:'',hero_alt:'',hero_kicker:'',points:[],blocks:[],notes_heading:'',notes:[],
 contact_heading:'',contact_body:'',contact_email:'',contact_phone:'',contact_address:'',contact_map_url:'',
 seo_title:'',seo_description:'',status:'draft',sort_order:0};

const slugify=(value:string)=>value.toLowerCase().trim().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
/** Bullet lists are edited as one textarea, a line each: it is how the owner
 *  thinks about them, and it saves a row of add/remove buttons per bullet. */
const toLines=(list:string[])=>list.join('\n');
const fromLines=(value:string)=>value.split('\n').map(line=>line.trim()).filter(Boolean);

/** Move an item within a list, for the up and down arrows on a section. */
function moved<T>(list:T[],from:number,to:number):T[]{
 if(to<0||to>=list.length)return list;
 const next=[...list];
 const [item]=next.splice(from,1);
 next.splice(to,0,item);
 return next;
}

type Contact={contact_email:string;contact_phone:string;store_address:string;map_url:string};

export function AdminPagesManager({api,canManage=true,canEditContact=false}:{
 api:Api;canManage?:boolean;canEditContact?:boolean;
}){
 const [rows,setRows]=useState<ServicePage[]>([]);
 const [loading,setLoading]=useState(true);
 const [selectedId,setSelectedId]=useState<number|null>(null),[draft,setDraft]=useState<Draft>(blank);
 const [open,setOpen]=useState(false);
 const [view,setView]=useState<string>('all'),[search,setSearch]=useState('');
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 // The shop's details, read only, so the per-page fields can show what each
 // one falls back to when it is left empty. Changing them is Settings' job.
 const [contact,setContact]=useState<Contact|null>(null);


 const load=useCallback(async()=>{
  setLoading(true);
  try{
   const items:ServicePage[]=[];
   for(let page=1;page<=100;page++){
    const data=await api<Page<ServicePage>>(`pages/?page=${page}`);
    items.push(...data.results);
    if(!data.next)break;
   }
   setRows(items);
  }catch(e){setError((e as Error).message)}finally{setLoading(false)}
 },[api]);
 useEffect(()=>{const timer=setTimeout(()=>void load(),0);return()=>clearTimeout(timer)},[load]);
 useEffect(()=>{
  if(!canEditContact)return;
  let live=true;
  // Needs settings.manage, which this screen does not; a refusal simply leaves
  // the panel out rather than showing an error for something optional here.
  api<Contact>('settings/').then(row=>{if(live)setContact(row)}).catch(()=>{});
  return()=>{live=false};
 },[api,canEditContact]);

 const visible=useMemo(()=>{
  const term=search.trim().toLowerCase();
  return rows.filter(item=>
   (view==='all'||item.status===view)&&
   (!term||item.title.toLowerCase().includes(term)||item.slug.includes(term)
    ||item.intro.toLowerCase().includes(term)));
 },[rows,view,search]);

 function start(item?:ServicePage){
  setSelectedId(item?.id??null);
  setDraft(item
   ? {menu:item.menu,slug:item.slug,nav_label:item.nav_label||'',title:item.title,eyebrow:item.eyebrow||'',
      intro:item.intro||'',hero_image_url:item.hero_image_url||'',hero_alt:item.hero_alt||'',
      hero_kicker:item.hero_kicker||'',points:item.points||[],blocks:item.blocks||[],
      notes_heading:item.notes_heading||'',notes:item.notes||[],
      contact_heading:item.contact_heading||'',contact_body:item.contact_body||'',
      contact_email:item.contact_email||'',contact_phone:item.contact_phone||'',
      contact_address:item.contact_address||'',contact_map_url:item.contact_map_url||'',
      seo_title:item.seo_title||'',
      seo_description:item.seo_description||'',status:item.status,sort_order:item.sort_order}
   : blank);
  setOpen(true);setError('');setNotice('');window.scrollTo(0,0);
 }

 function patch(change:Partial<Draft>){setDraft(current=>({...current,...change}))}
 function patchBlock(index:number,change:Partial<Block>){
  setDraft(current=>({...current,
   blocks:current.blocks.map((block,at)=>at===index?{...block,...change}:block)}));
 }
 function patchNote(index:number,change:Partial<Note>){
  setDraft(current=>({...current,
   notes:current.notes.map((note,at)=>at===index?{...note,...change}:note)}));
 }

 async function save(event:FormEvent){
  event.preventDefault();setError('');
  if(draft.points.length>12){const message='Reduce summary points to 12 or fewer.';setError(message);showAdminError(message,'points');return}
  const longPoint=draft.points.findIndex(point=>Array.from(point.trim()).length>240);
  if(longPoint!==-1){const message=`Summary point ${longPoint+1} is too long. Shorten it to 240 characters or fewer.`;setError(message);showAdminError(message,'points');return}
  setBusy(true);
  try{
   await api(`pages/${selectedId?`${selectedId}/`:''}`,selectedId?'PATCH':'POST',{
    ...draft,
    slug:slugify(draft.slug||draft.title),
    title:draft.title.trim(),
    nav_label:draft.nav_label.trim(),
    intro:draft.intro.trim(),
    // Sections left entirely empty are dropped rather than saved as blanks the
    // storefront would then have to skip over.
    blocks:draft.blocks.filter(block=>block.heading.trim()||block.body.trim()||block.image),
    notes:draft.notes.filter(note=>note.heading.trim()||note.body.trim()),
   });
   setOpen(false);setNotice(selectedId?'Page saved.':'Page created.');
   await load();
  }catch(e){setError((e as Error).message)}finally{setBusy(false)}
 }

 async function toggle(item:ServicePage){
  setError('');
  try{
   await api(`pages/${item.id}/`,'PATCH',{status:item.status==='published'?'draft':'published'});
   setNotice(item.status==='published'
    ? 'Page unpublished. It has left the menu.'
    : 'Page published. It is in the menu now.');
   await load();
  }catch(e){setError((e as Error).message)}
 }

 /** Delete from the list, without opening the page first.
  *
  *  Same confirmation as the editor's: unpublishing is the reversible option
  *  and the wording says so, because a row in a table is an easy thing to
  *  delete by accident.
  */
 async function removeRow(item:ServicePage){
  if(!window.confirm(`Delete “${item.title}”? This cannot be undone — unpublish it instead if you may want it back.`))return;
  setBusy(true);setError('');
  try{
   await api(`pages/${item.id}/`,'DELETE');
   setNotice(`“${item.title}” deleted.`);
   await load();
  }catch(e){setError((e as Error).message)}finally{setBusy(false)}
 }

 /** Confirmed first: unlike unpublishing, this cannot be undone. */
 async function remove(){
  if(!window.confirm(`Delete “${draft.title}”? This cannot be undone — unpublish it instead if you may want it back.`))return;
  setBusy(true);setError('');
  try{
   await api(`pages/${selectedId}/`,'DELETE');
   setOpen(false);setNotice('Page deleted.');
   await load();
  }catch(e){setError((e as Error).message)}finally{setBusy(false)}
 }

 if(open)return <div className="ypage">
  <section className="ypage-editor-shell" aria-label={selectedId?'Edit page':'Add page'}>
   <button type="button" className="ypage-back" onClick={()=>setOpen(false)}>
    <ArrowLeft size={16}/> Pages
   </button>
   <div className="ypage-editor-head">
    <h3>{selectedId?draft.title||'Edit page':'Write a page'}</h3>
    <code>{draft.menu==='about'?'/about':`/${draft.menu}/${slugify(draft.slug||draft.title)||'handle'}`}</code>
   </div>
   {error&&<p className="adm-alert" role="alert">{error}</p>}

   <form onSubmit={save}>
    <div className="ypage-editor">
     <div className="ypage-main">
      <section className="ypage-card">
       <h4>Page</h4>
       <label>Title<input required maxLength={160} disabled={!canManage} value={draft.title}
         onChange={event=>patch({title:event.target.value,
           slug:selectedId?draft.slug:slugify(event.target.value)})}
         placeholder="3D printing service"/></label>
       <label>Intro<textarea maxLength={320} rows={2} disabled={!canManage} value={draft.intro}
         onChange={event=>patch({intro:event.target.value})}
         placeholder="One line under the picture, saying what the page offers."/></label>
       <label>Summary points<textarea rows={4} disabled={!canManage} value={toLines(draft.points)}
         onChange={event=>patch({points:fromLines(event.target.value)})}
         placeholder={'One per line.\nThey appear as the list under the intro.'}/></label>
       <p className="ypage-help">One point per line, up to 12 points and 240 characters per point. Blank lines are ignored.</p>
      </section>

      <section className="ypage-card">
       <div className="ypage-card-head">
        <h4>Sections</h4>
        {canManage&&<button type="button" className="ypage-text-button"
          onClick={()=>patch({blocks:[...draft.blocks,blankBlock()]})}>
         <Plus size={15}/> Add section
        </button>}
       </div>
       <p className="ypage-help">Each one is a photograph beside a block of text. They alternate left and right down the page.</p>
       {draft.blocks.length===0&&<p className="ypage-none">No sections yet.</p>}
       {draft.blocks.map((block,index)=>
        <fieldset className="ypage-block" key={index}>
         <legend>Section {index+1}</legend>
         {canManage&&<div className="ypage-block-tools">
          <button type="button" aria-label={`Move section ${index+1} up`} disabled={index===0}
            onClick={()=>patch({blocks:moved(draft.blocks,index,index-1)})}><ArrowUp size={14}/></button>
          <button type="button" aria-label={`Move section ${index+1} down`} disabled={index===draft.blocks.length-1}
            onClick={()=>patch({blocks:moved(draft.blocks,index,index+1)})}><ArrowDown size={14}/></button>
          <button type="button" aria-label={`Remove section ${index+1}`} className="ypage-block-remove"
            onClick={()=>patch({blocks:draft.blocks.filter((_item,at)=>at!==index)})}><Trash size={14}/></button>
         </div>}
         <label>Heading<input maxLength={160} disabled={!canManage} value={block.heading}
           onChange={event=>patchBlock(index,{heading:event.target.value})}
           placeholder="Resin, for detail you can read"/></label>
         <label>Body<textarea rows={4} maxLength={1600} disabled={!canManage} value={block.body}
           onChange={event=>patchBlock(index,{body:event.target.value})}/></label>
         <label>Points<textarea rows={3} disabled={!canManage} value={toLines(block.points)}
           onChange={event=>patchBlock(index,{points:fromLines(event.target.value)})}
           placeholder="One per line, up to 8."/></label>
         {canManage
          ? <AdminImageField label="Photograph" folder="pages" value={block.image}
              onChange={url=>patchBlock(index,{image:url})}/>
          : block.image&&<img src={block.image} alt="" className="ypage-preview"/>}
         <label>Photo description<input maxLength={200} disabled={!canManage} value={block.alt}
           onChange={event=>patchBlock(index,{alt:event.target.value})}
           placeholder="What the photograph shows, for screen readers"/></label>
        </fieldset>)}
      </section>

      <section className="ypage-card">
       <div className="ypage-card-head">
        <h4>Closing notes</h4>
        {canManage&&<button type="button" className="ypage-text-button"
          onClick={()=>patch({notes:[...draft.notes,blankNote()]})}>
         <Plus size={15}/> Add note
        </button>}
       </div>
       <p className="ypage-help">The grid of short answers at the foot of the page. No photographs.</p>
       <label>Heading<input maxLength={160} disabled={!canManage} value={draft.notes_heading}
         onChange={event=>patch({notes_heading:event.target.value})}
         placeholder="What we need from you"/></label>
       {draft.notes.length===0&&<p className="ypage-none">No notes yet.</p>}
       {draft.notes.map((note,index)=>
        <div className="ypage-note" key={index}>
         <label>Heading<input maxLength={120} disabled={!canManage} value={note.heading}
           onChange={event=>patchNote(index,{heading:event.target.value})}/></label>
         <label>Body<textarea rows={2} maxLength={400} disabled={!canManage} value={note.body}
           onChange={event=>patchNote(index,{body:event.target.value})}/></label>
         {canManage&&<button type="button" className="ypage-note-remove" aria-label={`Remove note ${index+1}`}
           onClick={()=>patch({notes:draft.notes.filter((_item,at)=>at!==index)})}><Trash size={14}/></button>}
        </div>)}
      </section>

      <section className="ypage-card">
       <h4>Closing contact block</h4>
       <p className="ypage-help">The &ldquo;talk to us&rdquo; panel at the foot of the page. Only the wording is set here &mdash; the email, phone and address under it come from Settings &rarr; Store details, so they are written once for the whole site.</p>
       <label>Heading<input maxLength={160} disabled={!canManage} value={draft.contact_heading}
         onChange={event=>patch({contact_heading:event.target.value})} placeholder="Talk to us"/></label>
       <label>Body<textarea rows={2} maxLength={320} disabled={!canManage} value={draft.contact_body}
         onChange={event=>patch({contact_body:event.target.value})}
         placeholder="Send the details and we will reply with what it costs and how long it takes."/></label>

       <p className="ypage-help ypage-contact-note">Below are <strong>this page&rsquo;s own</strong> contact details. Services and support are often answered by different people, so each page can name its own. Leave a field empty and the page falls back to the shop&rsquo;s, set under Settings &rarr; Store details &mdash; editing one page never changes another.</p>
       <label>Email<input type="email" maxLength={200} disabled={!canManage} value={draft.contact_email}
         onChange={event=>patch({contact_email:event.target.value})}
         placeholder={contact?.contact_email||'Falls back to the store email'}/></label>
       <label>Phone<input maxLength={20} disabled={!canManage} value={draft.contact_phone}
         onChange={event=>patch({contact_phone:event.target.value})}
         placeholder={contact?.contact_phone||'Falls back to the store phone'}/></label>
       <label>Address<textarea rows={3} disabled={!canManage} value={draft.contact_address}
         onChange={event=>patch({contact_address:event.target.value})}
         placeholder={contact?.store_address||'Falls back to the store address'}/>
        <small>One line per line. Leave empty to print the shop&rsquo;s address.</small></label>
       <label>Location link<input type="url" maxLength={500} disabled={!canManage} value={draft.contact_map_url}
         onChange={event=>patch({contact_map_url:event.target.value})}
         placeholder={contact?.map_url||'Falls back to the store location link'}/>
        <small>A Google Maps link. With one set the address becomes &ldquo;Open in Maps&rdquo;; without one it stays plain text.</small></label>
      </section>

      <section className="ypage-card">
       <h4>Search engine listing</h4>
       <label>URL handle<input required disabled={!canManage} value={draft.slug||slugify(draft.title)}
         onChange={event=>patch({slug:event.target.value})}/></label>
       <p className="ypage-help">{draft.menu==='about'?'/about — About is one page, so it answers on /about rather than on its handle.':`/${draft.menu}/${slugify(draft.slug||draft.title)||'handle'}`}</p>
       <label>Page title<input maxLength={180} disabled={!canManage} value={draft.seo_title}
         onChange={event=>patch({seo_title:event.target.value})} placeholder="Falls back to the page title"/></label>
       <label>Meta description<textarea maxLength={320} rows={2} disabled={!canManage} value={draft.seo_description}
         onChange={event=>patch({seo_description:event.target.value})}/></label>
      </section>
     </div>

     <aside className="ypage-side">
      <section className="ypage-card">
       <h4>Status</h4>
       <label>Visibility
        <select disabled={!canManage} value={draft.status}
          onChange={event=>patch({status:event.target.value as Status})}>
         <option value="draft">Draft</option>
         <option value="published">Published</option>
        </select>
       </label>
       <p className="ypage-help">A draft stays in the admin. Publishing puts the page in the storefront menu straight away.</p>
      </section>

      <section className="ypage-card">
       <h4>Where it sits</h4>
       <label>Menu
        <select disabled={!canManage} value={draft.menu}
          onChange={event=>{
           const menu=event.target.value as Menu;
           // The eyebrow is the menu's name in capitals on every page we ship,
           // so it follows the menu unless the owner has typed their own.
           const followed=MENUS.some(item=>item.label.toUpperCase()===draft.eyebrow);
           patch({menu,eyebrow:followed||!draft.eyebrow
            ? (MENUS.find(item=>item.key===menu)?.label.toUpperCase()||'')
            : draft.eyebrow});
          }}>
         {MENUS.map(item=><option key={item.key} value={item.key}>{item.label}</option>)}
        </select>
       </label>
       <label>Menu label<input maxLength={40} disabled={!canManage} value={draft.nav_label}
         onChange={event=>patch({nav_label:event.target.value})} placeholder="3D Print"/>
        <small>Short. Falls back to the title, which is usually too long for a menu.</small></label>
       <label>Order<input type="number" min={0} step={1} disabled={!canManage} value={draft.sort_order}
         onChange={event=>patch({sort_order:Number(event.target.value)||0})}/>
        <small>Lower numbers come first in the menu.</small></label>
      </section>

      <section className="ypage-card">
       <h4>Header picture</h4>
       {canManage
        ? <AdminImageField label="Picture" folder="pages" value={draft.hero_image_url}
            onChange={url=>patch({hero_image_url:url})}/>
        : draft.hero_image_url
         ? <img src={draft.hero_image_url} alt="" className="ypage-preview"/>
         : <p className="ypage-help">No picture</p>}
       <label>Eyebrow<input maxLength={40} disabled={!canManage} value={draft.eyebrow}
         onChange={event=>patch({eyebrow:event.target.value})} placeholder="SERVICES"/></label>
       <label>Caption<input maxLength={200} disabled={!canManage} value={draft.hero_kicker}
         onChange={event=>patch({hero_kicker:event.target.value})}
         placeholder="The line laid over the picture"/></label>
       <label>Photo description<input maxLength={200} disabled={!canManage} value={draft.hero_alt}
         onChange={event=>patch({hero_alt:event.target.value})}
         placeholder="What the picture shows, for screen readers"/></label>
      </section>

      {selectedId&&canManage&&<section className="ypage-card ypage-danger">
       <h4>Delete page</h4>
       <p className="ypage-help">Removes it for good, and takes it out of the menu. Unpublish it instead if you may want it back.</p>
       <button type="button" disabled={busy} onClick={()=>void remove()}><Trash size={16}/> Delete page</button>
      </section>}
     </aside>
    </div>

    <div className="ypage-actions">
     <button type="button" onClick={()=>setOpen(false)}>Cancel</button>
     {canManage&&<button className="adm-primary" disabled={busy}>{busy?'Saving…':'Save'}</button>}
    </div>
   </form>
  </section>
 </div>;

 return <div className="ypage">
  <div className="ypage-head">
   <div>
    <h2>Pages</h2>
    <p>The service and support pages behind the Services and Support menus on your storefront.</p>
   </div>
   {canManage&&<button className="adm-primary" onClick={()=>start()}><Plus size={17}/> Add page</button>}
  </div>
  {notice&&<p className="adm-success" role="status">{notice}</p>}
  {error&&<p className="adm-alert" role="alert">{error}</p>}

  <section className="ypage-panel">
   <div className="ypage-views" role="group" aria-label="Page views">
    {VIEWS.map(item=><button key={item.key} className={view===item.key?'active':''}
      onClick={()=>setView(item.key)}>
     {item.label}<span>{item.key==='all'?rows.length:rows.filter(row=>row.status===item.key).length}</span>
    </button>)}
   </div>

   <div className="ypage-filters">
    <label className="ypage-search">
     <MagnifyingGlass size={17}/>
     <input aria-label="Search pages" placeholder="Search title, handle or intro"
            value={search} onChange={event=>setSearch(event.target.value)}/>
    </label>
   </div>

   {loading&&!rows.length
    ? <SkeletonTable wrapClassName="ypage-table-wrap" rows={4}
                     headings={['Page','Menu','Address','Status','']}/>
    : visible.length?<div className="ypage-table-wrap">
     <table>
      <thead><tr><th>Page</th><th>Menu</th><th>Address</th><th>Status</th><th></th></tr></thead>
      <tbody>{visible.map(item=>
       <tr key={item.id}>
        <td>
         <button className="ypage-title" onClick={()=>start(item)}>
          <span className="ypage-thumb">
           {item.hero_image_url?<img src={item.hero_image_url} alt=""/>:<FileText size={16}/>}
          </span>
          <span><strong>{item.title}</strong>{item.intro&&<small>{item.intro}</small>}</span>
         </button>
        </td>
        <td>{MENUS.find(menu=>menu.key===item.menu)?.label||item.menu}</td>
        <td><code>{item.menu==='about'?'/about':`/${item.menu}/${item.slug}`}</code></td>
        <td><span className={`ypage-state ${item.status}`}>{item.status==='published'?'Published':'Draft'}</span></td>
        <td className="ypage-row-actions">{canManage&&<>
         <button className="ypage-text-button" onClick={()=>void toggle(item)}>
          {item.status==='published'?'Unpublish':'Publish'}</button>
         <button className="ypage-text-button ypage-row-delete" disabled={busy}
           aria-label={`Delete ${item.title}`} onClick={()=>void removeRow(item)}>
          <Trash size={14}/> Delete</button>
        </>}</td>
       </tr>)}</tbody>
     </table>
    </div>:<div className="ypage-empty">
     <FileText size={29}/>
     <strong>{rows.length?'No pages match':'No pages yet'}</strong>
     <p>{rows.length
      ? 'Try another search or view.'
      : 'Add a page and it appears under Services or Support once published.'}</p>
    </div>}
  </section>
 </div>;
}
