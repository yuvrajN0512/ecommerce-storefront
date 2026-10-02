import {useCallback,useEffect,useMemo,useState,type FormEvent} from 'react';
import {ArrowLeft,MagnifyingGlass,Notebook,Plus,Trash} from '@phosphor-icons/react';
import {AdminImageField} from './AdminImageField';
import './AdminBlogManager.css';

type Api=<T>(path:string,method?:string,body?:unknown)=>Promise<T>;
type Page<T>={results:T[];next:string|null};
type Status='draft'|'published';
type Post={id:number;title:string;slug:string;excerpt:string;body:string;image_url:string;author:string;
 tags:string[];seo_title:string;seo_description:string;status:Status;published_at:string|null;
 created_at:string;updated_at:string};
type Draft={title:string;slug:string;excerpt:string;body:string;image_url:string;author:string;
 seo_title:string;seo_description:string;status:Status};

type Section={blog_eyebrow:string;blog_heading:string;blog_intro:string;blog_hero_url:string};

const blank:Draft={title:'',slug:'',excerpt:'',body:'',image_url:'',author:'',seo_title:'',seo_description:'',status:'draft'};
const slugify=(value:string)=>value.toLowerCase().trim().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const when=(value:string|null)=>value
 ? new Date(value).toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'})
 : '—';

/** Saved views, as the other resource lists in this admin carry them. */
const VIEWS=[
 {key:'all',label:'All'},
 {key:'published',label:'Published'},
 {key:'draft',label:'Drafts'},
] as const;

export function AdminBlogManager({api,canManage=true}:{api:Api;canManage?:boolean}){
 const [rows,setRows]=useState<Post[]>([]);
 const [selectedId,setSelectedId]=useState<number|null>(null),[draft,setDraft]=useState<Draft>(blank);
 const [tags,setTags]=useState('');
 const [open,setOpen]=useState(false);
 const [view,setView]=useState<string>('all'),[search,setSearch]=useState('');
 const [picked,setPicked]=useState<number[]>([]);
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 // The blog index's own wording, which lives on the store settings row.
 const [section,setSection]=useState<Section|null>(null),[sectionOpen,setSectionOpen]=useState(false);

 const load=useCallback(async()=>{
  try{
   const items:Post[]=[];
   for(let page=1;page<=100;page++){
    const data=await api<Page<Post>>(`blog/?page=${page}`);
    items.push(...data.results);
    if(!data.next)break;
   }
   setRows(items);
  }catch(e){setError((e as Error).message)}
 },[api]);
 useEffect(()=>{const timer=setTimeout(()=>void load(),0);return()=>clearTimeout(timer)},[load]);
 useEffect(()=>{
  let live=true;
  // A staffer without blog.manage never reaches this screen, so a failure
  // here means the request itself failed; the panel stays closed.
  api<Section>('blog-section/').then(row=>{if(live)setSection(row)}).catch(()=>{});
  return()=>{live=false};
 },[api]);

 const visible=useMemo(()=>{
  const term=search.trim().toLowerCase();
  return rows.filter(item=>
   (view==='all'||item.status===view)&&
   (!term||item.title.toLowerCase().includes(term)||item.slug.includes(term)
    ||item.excerpt.toLowerCase().includes(term)));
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
   setSection(await api<Section>('blog-section/','PATCH',section));
   setSectionOpen(false);setNotice('Page heading saved.');
  }catch(e){setError((e as Error).message)}finally{setBusy(false)}
 }

 function start(item?:Post){
  setSelectedId(item?.id??null);
  setDraft(item?{title:item.title,slug:item.slug,excerpt:item.excerpt,body:item.body,image_url:item.image_url||'',
   author:item.author||'',seo_title:item.seo_title||'',seo_description:item.seo_description||'',status:item.status}:blank);
  setTags(item?.tags.join(', ')||'');
  setOpen(true);setError('');setNotice('');window.scrollTo(0,0);
 }

 async function save(event:FormEvent){
  event.preventDefault();setBusy(true);setError('');
  try{
   await api(`blog/${selectedId?`${selectedId}/`:''}`,selectedId?'PATCH':'POST',{
    title:draft.title.trim(),slug:slugify(draft.slug||draft.title),
    excerpt:draft.excerpt.trim(),body:draft.body,
    image_url:draft.image_url.trim(),author:draft.author.trim(),
    tags:tags.split(',').map(value=>value.trim()).filter(Boolean),
    seo_title:draft.seo_title.trim(),seo_description:draft.seo_description.trim(),
    status:draft.status,
   });
   setOpen(false);setNotice(selectedId?'Post saved.':'Post created.');
   await load();
  }catch(e){setError((e as Error).message)}finally{setBusy(false)}
 }

 async function toggle(item:Post){
  setError('');
  try{
   await api(`blog/${item.id}/`,'PATCH',{status:item.status==='published'?'draft':'published'});
   setNotice(item.status==='published'?'Post moved back to draft.':'Post published.');
   await load();
  }catch(e){setError((e as Error).message)}
 }

 /** Confirmed first: unlike moving a post back to draft, this cannot be undone. */
 async function remove(){
  if(!window.confirm(`Delete “${draft.title}”? This cannot be undone — move it to draft if you may want it back.`))return;
  setBusy(true);setError('');
  try{
   await api(`blog/${selectedId}/`,'DELETE');
   setOpen(false);setNotice('Post deleted.');
   await load();
  }catch(e){setError((e as Error).message)}finally{setBusy(false)}
 }

 /** Reports per post what did not happen rather than claiming a clean sweep. */
 async function bulkStatus(next:Status){
  setBusy(true);setError('');setNotice('');
  const chosen=rows.filter(item=>picked.includes(item.id));
  const failures:string[]=[];
  let changed=0;
  for(const item of chosen){
   if(item.status===next)continue;
   try{await api(`blog/${item.id}/`,'PATCH',{status:next});changed+=1}
   catch(e){failures.push(`${item.title}: ${(e as Error).message}`)}
  }
  setBusy(false);setPicked([]);
  if(failures.length)setError(`${failures.length} of ${chosen.length} could not be changed. ${failures.join(' ')}`);
  else setNotice(`${changed} post${changed===1?'':'s'} ${next==='published'?'published':'moved to draft'}.`);
  await load();
 }

 if(open)return <div className="yblog">
  <section className="yblog-page" aria-label={selectedId?'Edit post':'Add post'}>
   <button type="button" className="yblog-back" onClick={()=>setOpen(false)}><ArrowLeft size={16}/> Blog</button>
   <div className="yblog-page-head"><h3>{selectedId?draft.title||'Edit post':'Write a post'}</h3></div>
   {error&&<p className="adm-alert" role="alert">{error}</p>}
   <form onSubmit={save}>
    <div className="yblog-editor">
     <div className="yblog-main">
      <section className="yblog-card">
       <h4>Post</h4>
       <label>Title<input required maxLength={180} disabled={!canManage} value={draft.title}
         onChange={event=>setDraft({...draft,title:event.target.value,
           slug:selectedId?draft.slug:slugify(event.target.value)})}
         placeholder="Choosing your first 3D printer"/></label>
       <label>Summary<textarea maxLength={320} disabled={!canManage} rows={2} value={draft.excerpt}
         onChange={event=>setDraft({...draft,excerpt:event.target.value})}
         placeholder="One or two lines, shown on the blog index."/></label>
       <label>Body<textarea disabled={!canManage} rows={18} value={draft.body}
         onChange={event=>setDraft({...draft,body:event.target.value})}
         placeholder={'Write in plain paragraphs, one blank line between them.\n\n## A heading\nStart a line with ## to make it a heading.'}/></label>
       <p className="yblog-help">Leave a blank line between paragraphs. A line starting with <code>##</code> becomes a heading — the same way the policy pages are written.</p>
      </section>
      <section className="yblog-card">
       <h4>Search engine listing</h4>
       <label>URL handle<input required disabled={!canManage} value={draft.slug||slugify(draft.title)}
         onChange={event=>setDraft({...draft,slug:event.target.value})}/></label>
       <p className="yblog-help">/blog/{slugify(draft.slug||draft.title)||'handle'}</p>
       <label>Page title<input maxLength={180} disabled={!canManage} value={draft.seo_title}
         onChange={event=>setDraft({...draft,seo_title:event.target.value})} placeholder="Falls back to the post title"/></label>
       <label>Meta description<textarea maxLength={320} rows={2} disabled={!canManage} value={draft.seo_description}
         onChange={event=>setDraft({...draft,seo_description:event.target.value})}/></label>
      </section>
     </div>
     <aside className="yblog-side">
      <section className="yblog-card">
       <h4>Status</h4>
       <label>Visibility
        <select disabled={!canManage} value={draft.status}
          onChange={event=>setDraft({...draft,status:event.target.value as Status})}>
         <option value="draft">Draft</option>
         <option value="published">Published</option>
        </select>
       </label>
       <p className="yblog-help">A draft stays in the admin. Publishing dates the post the first time, and editing it afterwards does not change that date.</p>
      </section>
      <section className="yblog-card">
       <h4>Cover image</h4>
       {canManage
        ? <AdminImageField label="Image" folder="blog" value={draft.image_url} onChange={url=>setDraft({...draft,image_url:url})}/>
        : draft.image_url
         ? <img src={draft.image_url} alt="" style={{maxWidth:'100%',borderRadius:8}}/>
         : <p className="yblog-help">No image</p>}
       <p className="yblog-help">Shown on the index card and at the head of the post. A post without one still reads fine.</p>
      </section>
      <section className="yblog-card">
       <h4>Details</h4>
       <label>Author<input maxLength={120} disabled={!canManage} value={draft.author}
         onChange={event=>setDraft({...draft,author:event.target.value})} placeholder="3D Evolution"/></label>
       <label>Tags<input disabled={!canManage} value={tags} onChange={event=>setTags(event.target.value)}
         placeholder="filament, beginners"/><small>Separate tags with commas</small></label>
      </section>
      {selectedId&&canManage&&<section className="yblog-card yblog-danger">
       <h4>Delete post</h4>
       <p className="yblog-help">Removes it for good. Move it to draft instead if you may want it back.</p>
       <button type="button" disabled={busy} onClick={()=>void remove()}><Trash size={16}/> Delete post</button>
      </section>}
     </aside>
    </div>
    <div className="yblog-actions">
     <button type="button" onClick={()=>setOpen(false)}>Cancel</button>
     {canManage&&<button className="adm-primary" disabled={busy}>{busy?'Saving…':'Save'}</button>}
    </div>
   </form>
  </section>
 </div>;

 return <div className="yblog">
  <div className="yblog-head">
   <div><h2>Blog</h2><p>Write and publish the posts that appear on your storefront.</p></div>
   {canManage&&<button className="adm-primary" onClick={()=>start()}><Plus size={17}/> Write a post</button>}
  </div>
  {notice&&<p className="adm-success" role="status">{notice}</p>}
  {error&&<p className="adm-alert" role="alert">{error}</p>}

  {section&&<section className="yblog-section">
   <div className="yblog-section-head">
    <div>
     <h3>Blog page heading</h3>
     <p>The picture and wording visitors land on at /blog, above the posts.</p>
    </div>
    {canManage&&<button type="button" className="yblog-text-button"
      onClick={()=>setSectionOpen(value=>!value)}>{sectionOpen?'Close':'Edit'}</button>}
   </div>
   {sectionOpen&&canManage
    ? <form onSubmit={saveSection}>
       <div className="yblog-section-grid">
        <label>Eyebrow<input maxLength={80} value={section.blog_eyebrow}
          onChange={event=>setSection({...section,blog_eyebrow:event.target.value})} placeholder="BLOG"/></label>
        <label>Heading<input maxLength={160} value={section.blog_heading}
          onChange={event=>setSection({...section,blog_heading:event.target.value})} placeholder="From the workshop."/></label>
        <label className="yblog-wide">Intro<textarea rows={2} maxLength={320} value={section.blog_intro}
          onChange={event=>setSection({...section,blog_intro:event.target.value})}/></label>
        <div className="yblog-wide">
         <AdminImageField label="Header picture" folder="blog" value={section.blog_hero_url}
           onChange={url=>setSection({...section,blog_hero_url:url})}/>
        </div>
       </div>
       <div className="yblog-actions">
        <button type="button" onClick={()=>setSectionOpen(false)}>Cancel</button>
        <button className="adm-primary" disabled={busy}>{busy?'Saving…':'Save heading'}</button>
       </div>
      </form>
    : <dl className="yblog-section-read">
       <div><dt>Eyebrow</dt><dd>{section.blog_eyebrow||'—'}</dd></div>
       <div><dt>Heading</dt><dd>{section.blog_heading||'—'}</dd></div>
       <div><dt>Intro</dt><dd>{section.blog_intro||'—'}</dd></div>
       <div><dt>Header picture</dt><dd>{section.blog_hero_url?'Set':'Using the default'}</dd></div>
      </dl>}
  </section>}

  <section className="yblog-panel">
   <div className="yblog-views" role="group" aria-label="Post views">
    {VIEWS.map(item=><button key={item.key} className={view===item.key?'active':''}
      onClick={()=>requery(()=>setView(item.key))}>
     {item.label}<span>{item.key==='all'?rows.length:rows.filter(row=>row.status===item.key).length}</span>
    </button>)}
   </div>

   <div className="yblog-filters">
    <label className="yblog-search">
     <MagnifyingGlass size={17}/>
     <input aria-label="Search posts" placeholder="Search title, handle or summary"
            value={search} onChange={event=>requery(()=>setSearch(event.target.value))}/>
    </label>
   </div>

   {picked.length>0&&canManage&&<div className="yblog-bulk" role="status">
    <span>{picked.length} selected</span>
    <div>
     <button type="button" disabled={busy} onClick={()=>void bulkStatus('published')}>Publish</button>
     <button type="button" disabled={busy} onClick={()=>void bulkStatus('draft')}>Move to draft</button>
     <button type="button" disabled={busy} onClick={()=>setPicked([])}>Clear</button>
    </div>
   </div>}

   {visible.length?<div className="yblog-table-wrap">
    <table>
     <thead><tr>
      {canManage&&<th className="yblog-tick"><input type="checkbox" aria-label="Select all posts" checked={allShown} onChange={toggleAll}/></th>}
      <th>Post</th><th>Handle</th><th>Published</th><th>Status</th><th></th>
     </tr></thead>
     <tbody>{visible.map(item=>
      <tr key={item.id} className={picked.includes(item.id)?'yblog-picked':undefined}>
       {canManage&&<td className="yblog-tick"><input type="checkbox" aria-label={`Select ${item.title}`}
          checked={picked.includes(item.id)} onChange={()=>togglePick(item.id)}/></td>}
       <td>
        <button className="yblog-title" onClick={()=>start(item)}>
         <span className="yblog-thumb">
          {item.image_url?<img src={item.image_url} alt=""/>:<Notebook size={16}/>}
         </span>
         <span><strong>{item.title}</strong>{item.excerpt&&<small>{item.excerpt}</small>}</span>
        </button>
       </td>
       <td><code>/{item.slug}</code></td>
       <td className="yblog-muted">{when(item.published_at)}</td>
       <td><span className={`yblog-state ${item.status}`}>{item.status==='published'?'Published':'Draft'}</span></td>
       <td>{canManage&&<button className="yblog-text-button" onClick={()=>void toggle(item)}>
        {item.status==='published'?'Unpublish':'Publish'}</button>}</td>
      </tr>)}</tbody>
    </table>
   </div>:<div className="yblog-empty">
    <Notebook size={29}/>
    <strong>{rows.length?'No posts match':'No posts yet'}</strong>
    <p>{rows.length?'Try another search or view.':'Write your first post and it will appear on the storefront once published.'}</p>
   </div>}
  </section>
 </div>;
}
