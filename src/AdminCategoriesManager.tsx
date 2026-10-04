import {useCallback,useEffect,useMemo,useState,type FormEvent} from 'react';
import {ArrowLeft,Folder,MagnifyingGlass,Plus,Trash} from '@phosphor-icons/react';
import {AdminImageField} from './AdminImageField';
import {AdminDropdown} from './AdminDropdown';
import './AdminCategoriesManager.css';

type Api=<T>(path:string,method?:string,body?:unknown)=>Promise<T>;
type Page<T>={results:T[];next:string|null};
type Category={id:number;name:string;slug:string;parent:number|null;brand_filter:string;description:string;sort_order:number;is_active:boolean;show_in_navigation:boolean;image_url:string;headline:string;eyebrow:string;seo_title:string;seo_description:string;product_count:number;child_count:number};
type Draft={name:string;slug:string;parent:string;brand_filter:string;description:string;sort_order:string;is_active:boolean;show_in_navigation:boolean;image_url:string;headline:string;eyebrow:string;seo_title:string;seo_description:string};

const blank:Draft={name:'',slug:'',parent:'',brand_filter:'',description:'',sort_order:'0',is_active:true,show_in_navigation:false,image_url:'',headline:'',eyebrow:'',seo_title:'',seo_description:''};
const slugify=(value:string)=>value.toLowerCase().trim().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');

/** Saved views, as Shopify's resource lists carry them. */
const VIEWS=[
 {key:'all',label:'All'},
 {key:'active',label:'Active'},
 {key:'hidden',label:'Hidden'},
] as const;

const SORTS=[
 {key:'name',label:'Name A–Z'},
 {key:'name_desc',label:'Name Z–A'},
 {key:'products',label:'Most products'},
 {key:'order',label:'Display order'},
] as const;

export function AdminCategoriesManager({api,canManage=true}:{api:Api;canManage?:boolean}){
 const [categories,setCategories]=useState<Category[]>([]);
 const [selectedId,setSelectedId]=useState<number|null>(null),[draft,setDraft]=useState<Draft>(blank);
 const [open,setOpen]=useState(false);
 const [showCategoryImage,setShowCategoryImage]=useState(false);
 const [view,setView]=useState<string>('all'),[sort,setSort]=useState<string>('name');
 const [search,setSearch]=useState('');
 const [picked,setPicked]=useState<number[]>([]);
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');

 const load=useCallback(async()=>{
  try{
   const items:Category[]=[];
   for(let page=1;page<=100;page++){
    const data=await api<Page<Category>>(`categories/?page=${page}`);
    items.push(...data.results);
    if(!data.next)break;
   }
   setCategories(items);
  }catch(e){setError((e as Error).message)}
 },[api]);
 useEffect(()=>{const timer=setTimeout(()=>void load(),0);return()=>clearTimeout(timer)},[load]);

 /** "Printers / Resin printers" for a child, and just the name for a top-level
  *  row — the old trail repeated the name of every top-level category. */
 const path=useCallback((item:Category)=>{
  const seen=new Set<number>(),names=[item.name];
  let parent=categories.find(cat=>cat.id===item.parent);
  while(parent&&!seen.has(parent.id)){
   seen.add(parent.id);
   names.unshift(parent.name);
   parent=categories.find(cat=>cat.id===parent?.parent);
  }
  return names.join(' / ');
 },[categories]);

 const visible=useMemo(()=>{
  const term=search.trim().toLowerCase();
  const rows=categories.filter(item=>
   (view==='all'||(view==='active')===item.is_active)&&
   (!term||path(item).toLowerCase().includes(term)||item.slug.includes(term)));
  const by:Record<string,(a:Category,b:Category)=>number>={
   name:(a,b)=>path(a).localeCompare(path(b)),
   name_desc:(a,b)=>path(b).localeCompare(path(a)),
   products:(a,b)=>(b.product_count??0)-(a.product_count??0)||path(a).localeCompare(path(b)),
   order:(a,b)=>a.sort_order-b.sort_order||path(a).localeCompare(path(b)),
  };
  return [...rows].sort(by[sort]??by.name);
 },[categories,view,search,sort,path]);

 // A tick must never act on a row that is no longer listed, so the selection is
 // dropped whenever the view, search or sort changes what is on screen.
 function requery(apply:()=>void){setPicked([]);apply()}

 const allShown=visible.length>0&&picked.length===visible.length;
 function toggleAll(){setPicked(allShown?[]:visible.map(item=>item.id))}
 function togglePick(id:number){setPicked(current=>current.includes(id)?current.filter(value=>value!==id):[...current,id])}

 function start(item?:Category,parentId?:number){
  setSelectedId(item?.id??null);
  setShowCategoryImage(Boolean(item?.image_url));
  setDraft(item?{name:item.name,slug:item.slug,parent:item.parent?String(item.parent):'',brand_filter:item.brand_filter||'',description:item.description,sort_order:String(item.sort_order),is_active:item.is_active,show_in_navigation:item.show_in_navigation,image_url:item.image_url||'',headline:item.headline||'',eyebrow:item.eyebrow||'',seo_title:item.seo_title||'',seo_description:item.seo_description||''}:{...blank,parent:parentId?String(parentId):''});
  setOpen(true);setError('');setNotice('');window.scrollTo(0,0);
 }

 // Keep parent choices in the same branch of the tree. The API also rejects
 // cycles, but excluding descendants makes invalid choices impossible here.
 const parentChoices=useMemo(()=>{
  if(selectedId===null)return categories;
  const excluded=new Set<number>([selectedId]);
  let changed=true;
  while(changed){
   changed=false;
   for(const item of categories)if(item.parent!==null&&excluded.has(item.parent)&&!excluded.has(item.id)){
    excluded.add(item.id);changed=true;
   }
  }
  return categories.filter(item=>!excluded.has(item.id));
 },[categories,selectedId]);

 async function save(event:FormEvent){
  event.preventDefault();setBusy(true);setError('');
  try{
   await api(`categories/${selectedId?`${selectedId}/`:''}`,selectedId?'PATCH':'POST',{
    name:draft.name.trim(),slug:slugify(draft.slug||draft.name),
    parent:draft.parent?Number(draft.parent):null,
    brand_filter:draft.parent?draft.brand_filter.trim():'',
    description:draft.description.trim(),sort_order:Number(draft.sort_order),
    is_active:draft.is_active,show_in_navigation:draft.show_in_navigation,
    image_url:draft.image_url.trim(),headline:draft.headline.trim(),eyebrow:draft.eyebrow.trim(),
    seo_title:draft.seo_title.trim(),seo_description:draft.seo_description.trim(),
   });
   setOpen(false);setNotice(selectedId?'Category updated.':'Category created.');
   await load();
  }catch(e){setError((e as Error).message)}finally{setBusy(false)}
 }

 async function toggle(item:Category){
  setError('');
  try{
   await api(`categories/${item.id}/`,'PATCH',{is_active:!item.is_active});
   setNotice(item.is_active?'Category hidden.':'Category activated.');
   await load();
  }catch(e){setError((e as Error).message)}
 }

 /** Delete for good. The server refuses a category that still holds products
  *  or sub-categories and names what is in the way, so hiding stays the route
  *  for one that is merely out of season. */
 async function remove(target?:Category){
  const item=target??categories.find(row=>row.id===selectedId);
  if(!item)return;
  if(!window.confirm(`Delete “${item.name}”? This cannot be undone — hide it instead if you may want it back.`))return;
  setBusy(true);setError('');
  try{
   await api(`categories/${item.id}/`,'DELETE');
   setOpen(false);setNotice('Category deleted.');
   await load();
  }catch(e){setError((e as Error).message)}finally{setBusy(false)}
 }

 async function bulkDelete(){
  const chosen=categories.filter(item=>picked.includes(item.id));
  if(!chosen.length||!window.confirm(`Delete ${chosen.length} selected categor${chosen.length===1?'y':'ies'}? Categories with products or subcategories will be kept.`))return;
  setBusy(true);setError('');setNotice('');
  const failures:string[]=[];let deleted=0;
  for(const item of chosen){
   try{await api(`categories/${item.id}/`,'DELETE');deleted++}
   catch(e){failures.push(`${item.name}: ${(e as Error).message}`)}
  }
  setPicked([]);setBusy(false);
  if(failures.length)setError(failures.join(' '));
  if(deleted)setNotice(`${deleted} categor${deleted===1?'y':'ies'} deleted.`);
  await load();
 }

 /** Bulk activate or hide. Reports per category what did not happen and why
  *  rather than claiming a clean sweep. */
 async function bulkActive(next:boolean){
  setBusy(true);setError('');setNotice('');
  const chosen=categories.filter(item=>picked.includes(item.id));
  const failures:string[]=[];
  let changed=0;
  for(const item of chosen){
   if(item.is_active===next)continue;
   try{await api(`categories/${item.id}/`,'PATCH',{is_active:next});changed+=1}
   catch(e){failures.push(`${item.name}: ${(e as Error).message}`)}
  }
  setBusy(false);setPicked([]);
  if(failures.length)setError(`${failures.length} of ${chosen.length} could not be changed. ${failures.join(' ')}`);
  else setNotice(`${changed} categor${changed===1?'y':'ies'} ${next?'activated':'hidden'}.`);
  await load();
 }

 if(open)return <div className="ycat">
  <section className="ycat-page" aria-label={selectedId?'Edit category':'Add category'}>
   <button type="button" className="ycat-back" onClick={()=>setOpen(false)}><ArrowLeft size={16}/> Categories</button>
   <div className="ycat-dialog-head"><div><h3>{selectedId?draft.name||'Edit category':draft.parent?'Add subcategory':'Add category'}</h3>{draft.parent&&<p className="ycat-parent-note">Under {categories.find(item=>item.id===Number(draft.parent))?.name||'category'}</p>}</div></div>
   {error&&<p className="adm-alert" role="alert">{error}</p>}
   <form onSubmit={save}>
    {/* Shopify's editor shape: the record's own fields in the main column,
        the decisions about it in cards down the side. */}
    <div className="ycat-editor">
     <div className="ycat-main">
      <section className="ycat-card">
       <h4>Category</h4>
       <label>Name<input required maxLength={100} disabled={!canManage} value={draft.name} onChange={event=>setDraft({...draft,name:event.target.value})} placeholder="Resin printers"/></label>
       <label>Description<textarea disabled={!canManage} value={draft.description} onChange={event=>setDraft({...draft,description:event.target.value})} rows={4}/></label>
      </section>
      {selectedId!==null&&<section className="ycat-card"><div className="ycat-card-heading"><h4>Subcategories</h4>{canManage&&<button type="button" onClick={()=>start(undefined,selectedId)}><Plus size={15}/> Add subcategory</button>}</div>
       {categories.filter(item=>item.parent===selectedId).length? <div className="ycat-children">{categories.filter(item=>item.parent===selectedId).map(item=><button type="button" key={item.id} onClick={()=>start(item)}><span>{item.name}</span><small>{item.product_count??0} products · {item.is_active?'Active':'Hidden'}</small></button>)}</div>:<p className="ycat-help">No subcategories yet.</p>}
      </section>}
      <section className="ycat-card">
       <h4>Storefront page</h4>
       {/* These three were model fields the admin never exposed, so the tile on
           the homepage and the hero on /category/<handle> could not be changed
           without editing the database. */}
       <label>Eyebrow<input maxLength={80} disabled={!canManage} value={draft.eyebrow} onChange={event=>setDraft({...draft,eyebrow:event.target.value})} placeholder="3D EVOLUTION"/></label>
       <label>Headline<input maxLength={180} disabled={!canManage} value={draft.headline} onChange={event=>setDraft({...draft,headline:event.target.value})} placeholder="Falls back to the category name"/></label>
      </section>
      <section className="ycat-card">
       <h4>Search engine listing</h4>
       <label>URL handle<input required disabled={!canManage} value={draft.slug||slugify(draft.name)} onChange={event=>setDraft({...draft,slug:event.target.value})}/></label>
       <p className="ycat-help">/category/{slugify(draft.slug||draft.name)||'handle'}</p>
       <label>Page title<input maxLength={180} disabled={!canManage} value={draft.seo_title} onChange={event=>setDraft({...draft,seo_title:event.target.value})}/></label>
       <label>Meta description<textarea maxLength={320} disabled={!canManage} value={draft.seo_description} onChange={event=>setDraft({...draft,seo_description:event.target.value})} rows={2}/></label>
      </section>
     </div>
     <aside className="ycat-side">
      <section className="ycat-card">
       <h4>Status</h4>
       <label className="ycat-check"><input type="checkbox" disabled={!canManage} checked={draft.is_active} onChange={event=>setDraft({...draft,is_active:event.target.checked})}/> Active</label>
       <p className="ycat-help">A hidden category stays in the admin but its storefront page 404s.</p>
       <label className="ycat-check"><input type="checkbox" disabled={!canManage} checked={draft.show_in_navigation} onChange={event=>setDraft({...draft,show_in_navigation:event.target.checked})}/> Show in navigation</label>
      </section>
      <section className="ycat-card">
       <h4>Category image {draft.parent&&<span className="ycat-optional">optional</span>}</h4>
       {canManage
        ? !draft.parent||showCategoryImage||draft.image_url
         ? <AdminImageField label="Image" folder="categories" value={draft.image_url} onChange={url=>setDraft({...draft,image_url:url})}/>
         : <button type="button" className="ycat-add-image" onClick={()=>setShowCategoryImage(true)}>Add image (optional)</button>
        : draft.image_url
         ? <img src={draft.image_url} alt={draft.name} style={{maxWidth:'100%',borderRadius:8}}/>
         : <p className="ycat-help">No image</p>}
       <p className="ycat-help">{draft.parent?'Subcategories can be saved without an image.':'Used for the homepage tile and the category page. Without one the tile falls back to a photograph of something in the category.'}</p>
      </section>
      <section className="ycat-card">
       <h4>Organization</h4>
       <div className="ycat-dropdown-field"><span>Parent category</span><AdminDropdown label="Parent category" disabled={!canManage} value={draft.parent} onChange={parent=>setDraft({...draft,parent})}
        options={[{value:'',label:'Top level'},...parentChoices.map(item=>({value:String(item.id),label:path(item)}))]}/></div>
       {draft.parent&&<><label>Products with brand (optional)
        <input disabled={!canManage} value={draft.brand_filter} onChange={event=>setDraft({...draft,brand_filter:event.target.value})} placeholder="e.g. TinkerX PLA"/>
       </label><p className="ycat-help">Existing storefront submenu entries use this to show the matching products under their parent. Leave blank for a subcategory whose products you assign directly.</p></>}
       <label>Display order<input type="number" min="0" disabled={!canManage} value={draft.sort_order} onChange={event=>setDraft({...draft,sort_order:event.target.value})}/></label>
      </section>
     </aside>
    </div>
    <div className="ycat-actions">
     {selectedId&&canManage&&<button type="button" className="ycat-delete" disabled={busy}
       onClick={()=>void remove()}><Trash size={15}/> Delete</button>}
     <button type="button" onClick={()=>setOpen(false)}>Cancel</button>
     {canManage&&<button className="adm-primary" disabled={busy}>{busy?'Saving…':'Save'}</button>}
    </div>
   </form>
  </section>
 </div>;

 return <div className="ycat">
  <div className="ycat-head">
   <div><h2>Categories</h2><p>Organize the product catalogue into a clear hierarchy.</p></div>
   {canManage&&<button className="adm-primary" onClick={()=>start()}><Plus size={17}/> Add category</button>}
  </div>
  {notice&&<p className="adm-success" role="status">{notice}</p>}
  {error&&<p className="adm-alert" role="alert">{error}</p>}

  <section className="ycat-panel">
   <div className="ycat-views" role="group" aria-label="Category views">
    {VIEWS.map(item=><button key={item.key} className={view===item.key?'active':''}
      onClick={()=>requery(()=>setView(item.key))}>
     {item.label}<span>{item.key==='all'?categories.length:categories.filter(row=>row.is_active===(item.key==='active')).length}</span>
    </button>)}
   </div>

   <div className="ycat-filters">
    <label className="ycat-search">
     <MagnifyingGlass size={17}/>
     <input aria-label="Search categories" placeholder="Search and filter categories" value={search} onChange={event=>requery(()=>setSearch(event.target.value))}/>
    </label>
    <AdminDropdown label="Sort categories" value={sort} onChange={value=>requery(()=>setSort(value))} options={SORTS.map(item=>({value:item.key,label:item.label}))}/>
   </div>

   {picked.length>0&&canManage&&<div className="ycat-bulk" role="status">
    <span>{picked.length} selected</span>
    <div>
     <button type="button" disabled={busy} onClick={()=>void bulkActive(true)}>Activate</button>
     <button type="button" disabled={busy} onClick={()=>void bulkActive(false)}>Hide</button>
     <button type="button" disabled={busy} onClick={()=>void bulkDelete()}><Trash size={15}/> Delete selected</button>
     <button type="button" disabled={busy} onClick={()=>setPicked([])}>Clear</button>
    </div>
   </div>}

   {visible.length?<div className="ycat-table-wrap">
    <table>
     <thead><tr>
      {canManage&&<th className="ycat-tick"><input type="checkbox" aria-label="Select all categories" checked={allShown} onChange={toggleAll}/></th>}
      <th>Category</th><th>Handle</th><th>Parent</th>
      <th className="ycat-num">Products</th><th className="ycat-num">Subcategories</th><th>Navigation</th><th>Status</th><th></th>
     </tr></thead>
     <tbody>{visible.map(item=>{
      const parent=categories.find(cat=>cat.id===item.parent);
      return <tr key={item.id} className={picked.includes(item.id)?'ycat-picked':undefined}>
       {canManage&&<td className="ycat-tick"><input type="checkbox" aria-label={`Select ${item.name}`} checked={picked.includes(item.id)} onChange={()=>togglePick(item.id)}/></td>}
       <td>
        <button className="ycat-title" onClick={()=>start(item)}>
         <span className="ycat-icon"><Folder size={18}/></span>
         <strong>{item.name}</strong>{item.parent!==null&&<small className="ycat-type">Subcategory</small>}
        </button>
       </td>
       <td><code>/{item.slug}</code></td>
       <td className="ycat-muted">{parent?parent.name:'—'}</td>
       <td className="ycat-num">{item.product_count??0}</td>
       <td className="ycat-num">{item.child_count??0}</td>
       <td className="ycat-muted">{item.show_in_navigation?'Shown':'—'}</td>
       <td><span className={`ycat-state ${item.is_active?'active':'draft'}`}>{item.is_active?'Active':'Hidden'}</span></td>
       <td>{canManage&&<div className="ycat-row-actions"><button className="ycat-text-button" onClick={()=>start(undefined,item.id)}><Plus size={14}/> Add subcategory</button><button className="ycat-text-button" onClick={()=>void toggle(item)}>{item.is_active?'Hide':'Show'}</button><button className="ycat-text-button" disabled={busy} onClick={()=>void remove(item)}><Trash size={14}/> Delete</button></div>}</td>
      </tr>;
     })}</tbody>
    </table>
   </div>:<div className="ycat-empty">
    <Folder size={29}/>
    <strong>No categories found</strong>
    <p>Add a category or try another search.</p>
   </div>}
  </section>
 </div>;
}
