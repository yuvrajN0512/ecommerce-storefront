import {useEffect,useRef,useState,type FormEvent} from 'react';
import {Archive,ArrowLeft,ArrowRight,CheckCircle,ImageSquare,Plus,Trash,UploadSimple,WarningCircle,X} from '@phosphor-icons/react';
import {AdminProductList} from './AdminProductList';
import './AdminProductEditor.css';
import {AdminImageField} from './AdminImageField';
import {AdminDropdown} from './AdminDropdown';
import {adminErrorMessage} from './adminErrors';

type Api=<T>(path:string,method?:string,body?:unknown)=>Promise<T>;
type Page<T>={results:T[];next?:string|null};
type Variant={id:number;product:number;sku:string;option_one:string;option_two:string;color_hex:string;image_url:string;gallery_urls:string[];price_paise:number;compare_at_paise:number|null;stock_on_hand:number;available:number;committed:number;weight_grams:number;length_cm:number;width_cm:number;height_cm:number;is_active:boolean};
type Product={id:number;slug:string;name:string;category:string;category_ref:number|null;brand:string;brand_ref:number|null;description:string;tags:string[];seo_title:string;seo_description:string;image:string|null;image_url:string;gallery_urls:string[];option_one_name:string;option_two_name:string;status:'active'|'draft'|'archived';featured:boolean;show_in_latest:boolean;show_in_affordable:boolean;is_preorder:boolean;is_reserve:boolean;variants:Variant[]};
type Category={id:number;name:string;parent:number|null;brand_filter:string};
type Brand={id:number;name:string;is_active:boolean};
type ProductForm=Pick<Product,'name'|'slug'|'category'|'category_ref'|'brand'|'brand_ref'|'description'|'tags'|'seo_title'|'seo_description'|'image_url'|'gallery_urls'|'option_one_name'|'option_two_name'|'status'|'featured'|'show_in_latest'|'show_in_affordable'|'is_preorder'|'is_reserve'>;
type VariantForm={sku:string;option_one:string;option_two:string;color_hex:string;image_url:string;gallery:string;price:string;compare:string;quantity:string;weight:string;length:string;width:string;height:string};
const empty:ProductForm={name:'',slug:'',category:'',category_ref:null,brand:'',brand_ref:null,description:'',tags:[],seo_title:'',seo_description:'',image_url:'',gallery_urls:[],option_one_name:'Size',option_two_name:'Colour',status:'draft',featured:false,show_in_latest:false,show_in_affordable:false,is_preorder:false,is_reserve:false};
const emptyVariant:VariantForm={sku:'',option_one:'',option_two:'',color_hex:'',image_url:'',gallery:'',price:'',compare:'',quantity:'0',weight:'0',length:'0',width:'0',height:'0'};
const variantFormOf=(item:Variant):VariantForm=>({sku:item.sku,option_one:item.option_one||'',option_two:item.option_two||'',color_hex:item.color_hex||'',image_url:item.image_url||'',gallery:((item.gallery_urls||[]).length?item.gallery_urls:(item.image_url?[item.image_url]:[])).join('\n'),price:String(item.price_paise/100),compare:item.compare_at_paise?String(item.compare_at_paise/100):'',quantity:String(item.stock_on_hand??0),weight:String(item.weight_grams),length:String(item.length_cm),width:String(item.width_cm),height:String(item.height_cm)});
const money=(paise:number)=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:0}).format(paise/100);
function csrf(){return decodeURIComponent(document.cookie.split('; ').find(part=>part.startsWith('csrftoken='))?.split('=')[1]||'')}
function readPreview(file:File){return new Promise<string>((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=()=>reject(new Error('Could not preview this photo. Try another file.'));reader.readAsDataURL(file)})}
function validPhoto(file:File){return ['image/jpeg','image/png','image/webp'].includes(file.type)&&file.size<=5*1024*1024}

export function ProductManager({api}:{api:Api}){
 const [categories,setCategories]=useState<Category[]>([]),[brands,setBrands]=useState<Brand[]>([]),[editing,setEditing]=useState<Product|null|undefined>(undefined);
 const [form,setForm]=useState<ProductForm>(empty),[tags,setTags]=useState(''),[gallery,setGallery]=useState(''),[imageFile,setImageFile]=useState<File|null>(null),[galleryFiles,setGalleryFiles]=useState<File[]>([]);
 const [primaryPreview,setPrimaryPreview]=useState(''),[galleryPreviews,setGalleryPreviews]=useState<string[]>([]);
 const [clearImage,setClearImage]=useState(false);
 const [dragging,setDragging]=useState(false);
 const [variant,setVariant]=useState<VariantForm>(emptyVariant),[variantEdit,setVariantEdit]=useState<number|null>(null);
 /** The inline Pricing/Inventory/Shipping cards. Kept apart from `variant`,
  *  which belongs to the Add-variant form: on a product sold in one finish
  *  both are on screen at once, and sharing one object meant opening Add
  *  variant wiped the price above it. */
 const [single,setSingle]=useState<VariantForm>(emptyVariant);
 // The variant form is a long one. It stays shut until asked for, so the page
 // opens on the product rather than on fifteen empty fields.
 const [variantOpen,setVariantOpen]=useState(false);
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const categoryRoot=(item:Category):Category=>{
  let current=item;
  const seen=new Set<number>();
  while(current.brand_filter&&current.parent!==null&&!seen.has(current.id)){
   seen.add(current.id);
   const parent=categories.find(candidate=>candidate.id===current.parent);
   if(!parent)break;
   current=parent;
  }
  return current;
 };
 const categoryTree=(parent:number|null,depth=0,seen=new Set<number>()):{value:string;label:string;depth?:number}[]=>
  categories.filter(item=>item.parent===parent&&!seen.has(item.id)).sort((a,b)=>a.name.localeCompare(b.name)).flatMap(item=>[
   {value:String(item.id),label:depth>1?`${categories.find(candidate=>candidate.id===item.parent)?.name} → ${item.name}`:item.name,depth},
   ...categoryTree(item.id,depth+1,new Set([...seen,item.id])),
  ]);
 const categoryOptions=[{value:'',label:'Choose category'},...categoryTree(null)];
 const selectedCategory=categories.find(item=>item.brand_filter&&categoryRoot(item).id===form.category_ref&&item.brand_filter.toLowerCase()===form.brand.toLowerCase());
 function chooseCategory(value:string){
  const chosen=categories.find(item=>item.id===Number(value));
  if(!chosen){setForm(previous=>({...previous,category_ref:null,category:''}));return}
  const root=categoryRoot(chosen);
  const brand=chosen.brand_filter.trim();
  const brandRecord=brand?brands.find(item=>item.name.toLowerCase()===brand.toLowerCase()):undefined;
  setForm(previous=>({...previous,category_ref:root.id,category:root.name,
   ...(brand?{brand,brand_ref:brandRecord?.id??null}:{})}));
 }
 useEffect(()=>{let active=true;async function loadCategories(){try{const items:Category[]=[];for(let page=1;page<=100;page++){const data=await api<Page<Category>>(`categories/?page=${page}`);items.push(...data.results);if(!data.next)break}if(active)setCategories(items)}catch(e){if(active)setError((e as Error).message)}}void loadCategories();return()=>{active=false}},[api]);
 useEffect(()=>{api<Page<Brand>>('brands/').then(data=>setBrands(data.results)).catch(e=>setError((e as Error).message))},[api]);
 function open(product:Product|null){setEditing(product);setForm(product?{name:product.name,slug:product.slug,category:product.category,category_ref:product.category_ref,brand:product.brand,brand_ref:product.brand_ref,description:product.description,tags:product.tags,seo_title:product.seo_title,seo_description:product.seo_description,image_url:product.image_url,gallery_urls:product.gallery_urls,option_one_name:product.option_one_name||'Size',option_two_name:product.option_two_name||'Colour',status:product.status,featured:product.featured,show_in_latest:product.show_in_latest,show_in_affordable:product.show_in_affordable||false,is_preorder:product.is_preorder||false,is_reserve:product.is_reserve||false}:{...empty});setTags(product?.tags.join(', ')||'');setGallery(product?.gallery_urls.join('\n')||'');setImageFile(null);setGalleryFiles([]);setPrimaryPreview('');setGalleryPreviews([]);setClearImage(false);setSingle(product&&product.variants.length===1&&!product.variants[0].option_one&&!product.variants[0].option_two?variantFormOf(product.variants[0]):emptyVariant);setVariant(emptyVariant);setVariantEdit(null);setVariantOpen(false);setError('');setNotice('')}
 async function chooseMedia(files:File[]){if(!files.length)return;if(files.some(file=>!validPhoto(file))){setError('Choose JPG, PNG or WebP photos under 5 MB each.');return}if(galleryFiles.length+(imageFile?1:0)+files.length>8){setError('Choose up to 8 new photos at a time.');return}setError('');try{const previews=await Promise.all(files.map(readPreview));const hasPrimary=Boolean(imageFile||(!clearImage&&editing?.image)||form.image_url);if(!hasPrimary){setImageFile(files[0]);setPrimaryPreview(previews[0]);setGalleryFiles(previous=>[...previous,...files.slice(1)]);setGalleryPreviews(previous=>[...previous,...previews.slice(1)])}else{setGalleryFiles(previous=>[...previous,...files]);setGalleryPreviews(previous=>[...previous,...previews])}}catch(e){setError((e as Error).message)}}
 function removePendingGallery(index:number){setGalleryFiles(previous=>previous.filter((_,position)=>position!==index));setGalleryPreviews(previous=>previous.filter((_,position)=>position!==index))}
  /* Taking the primary photograph off the product. A pending file is simply
    dropped; a saved one has to be cleared on the server as well, which the
    `image: null` in save() below does once the owner presses Save. */
 function removePrimary(){if(imageFile){if(!(!clearImage&&editing?.image)&&!form.image_url&&galleryFiles.length){setImageFile(galleryFiles[0]);setPrimaryPreview(galleryPreviews[0]);removePendingGallery(0)}else{setImageFile(null);setPrimaryPreview('')}return}setClearImage(true);setForm(previous=>({...previous,image_url:''}))}
 /* A saved gallery photograph. `gallery` is what save() writes, so both it and
    the list the grid renders from have to lose the same entry. */
 function removeSavedGallery(index:number){setForm(previous=>{const next=previous.gallery_urls.filter((_,position)=>position!==index);setGallery(next.join('\n'));return {...previous,gallery_urls:next}})}
 function makePrimary(index:number){const file=galleryFiles[index],preview=galleryPreviews[index];if(!file||!preview)return;const nextFiles=galleryFiles.filter((_,position)=>position!==index),nextPreviews=galleryPreviews.filter((_,position)=>position!==index);if(imageFile&&primaryPreview){nextFiles.unshift(imageFile);nextPreviews.unshift(primaryPreview)}setImageFile(file);setPrimaryPreview(preview);setGalleryFiles(nextFiles);setGalleryPreviews(nextPreviews)}
 async function openById(id:number|null){if(id===null){open(null);return}try{open(await api<Product>(`products/${id}/`))}catch(e){setError((e as Error).message)}}
 async function uploadImage(id:number){if(!imageFile)return;const payload=new FormData();payload.append('image',imageFile);const response=await fetch(`/api/v1/staff/products/${id}/`,{method:'PATCH',credentials:'include',headers:{'X-CSRFToken':csrf()},body:payload});if(!response.ok){const data=await response.json().catch(()=>({}));throw new Error(`Product saved, but its photo upload failed. ${adminErrorMessage(data,'Choose the photo and save again.')}`)}}
 async function uploadGallery(id:number){if(!galleryFiles.length)return;const payload=new FormData();galleryFiles.forEach(file=>payload.append('images',file));const response=await fetch(`/api/v1/staff/products/${id}/upload-gallery/`,{method:'POST',credentials:'include',headers:{'X-CSRFToken':csrf()},body:payload});if(!response.ok){const data=await response.json().catch(()=>({}));throw new Error(`Product saved, but gallery photos could not be uploaded. ${adminErrorMessage(data,'Try again.')}`)} }
 /** A product sold in one finish needs a price and nothing else: colour, size
 *  and SKU are all optional, and a SKU is generated when left blank because
 *  the column is unique and cannot be empty. Adding a variant to a product
 *  that already has one still asks for both, so two variants can be told
 *  apart on the shelf and in the warehouse. */
 function variantPayload(first=false,src:VariantForm=variant){const shots=src.gallery.split('\n').map(value=>value.trim()).filter(Boolean);const price=Math.round(Number(src.price)*100);const compare=src.compare?Math.round(Number(src.compare)*100):null;if(!Number.isFinite(price)||price<=0)throw new Error('Enter a price above ₹0. Compare-at price is optional and can be left blank.');if(!first&&(!src.sku.trim()||!src.option_one.trim()))throw new Error(`Enter a SKU and ${(form.option_one_name||'size').toLowerCase()} for the variant.`);if(compare!==null&&compare<price)throw new Error('Original price must be at least the selling price.');return {sku:src.sku.trim()||`3DE-${Date.now()}${Math.floor(Math.random()*900+100)}`,option_one:src.option_one.trim(),option_two:src.option_two.trim(),color_hex:src.color_hex.trim(),image_url:shots[0]||'',gallery_urls:shots,price_paise:price,compare_at_paise:compare,weight_grams:Number(src.weight),length_cm:Number(src.length),width_cm:Number(src.width),height_cm:Number(src.height),is_active:true}}
 async function save(event:FormEvent){event.preventDefault();setBusy(true);setError('');setNotice('');/* Pricing or stock filled in with no price: say so before the product is   created, rather than creating it and quietly dropping those details. */if(!editing&&Number(single.price)<=0&&(single.compare||single.sku.trim()||single.option_one.trim()||single.option_two.trim()||single.gallery.trim()||single.quantity!=='0')){setError('Enter a price above ₹0. Compare-at price is optional and can be left blank.');setBusy(false);return}let saved:Product|null=null;try{const body={...form,name:form.name.trim(),slug:form.slug.trim(),category:form.category.trim(),tags:tags.split(',').map(value=>value.trim()).filter(Boolean),gallery_urls:gallery.split('\n').map(value=>value.trim()).filter(Boolean),/* Clearing a stored photograph. Skipped when a new file is waiting,   because uploadImage below overwrites it anyway. */...(clearImage&&!imageFile&&editing?.image?{image:null}:{})};saved=await api<Product>(editing?`products/${editing.id}/`:'products/',editing?'PATCH':'POST',body);setEditing(saved);await uploadImage(saved.id);await uploadGallery(saved.id);if(!editing&&Number(single.price)>0){const row=await api<Variant>('variants/','POST',{product:saved.id,...variantPayload(true,single)});/* Stock is read-only on the variant endpoint so every movement leaves a   trail, which means the quantity typed here has to go through adjust —   without it a product created with 9 in stock arrived holding none. */const wanted=Number(single.quantity);if(Number.isFinite(wanted)&&wanted>0&&row){await api(`variants/${row.id}/adjust/`,'POST',{delta:wanted,reason:'correction',note:'Set when the product was created'})}setSingle(emptyVariant)}else if(editing&&unpriced&&Number(single.price)>0){const row=await api<Variant>('variants/','POST',{product:saved.id,...variantPayload(true,single)});const wanted=Number(single.quantity);if(Number.isFinite(wanted)&&wanted>0&&row){await api(`variants/${row.id}/adjust/`,'POST',{delta:wanted,reason:'correction',note:'Set from the product editor'})}}else if(editing&&simpleVariant){/* A product sold in one finish edits its price and stock in the cards above, so Save product has to carry them through to the variant that holds them. */const row=await api<Variant>(`variants/${simpleVariant.id}/`,'PATCH',variantPayload(true,single));const wanted=Number(single.quantity);if(Number.isFinite(wanted)&&wanted>=0&&row&&wanted!==row.stock_on_hand){await api(`variants/${row.id}/adjust/`,'POST',{delta:wanted-row.stock_on_hand,reason:'correction',note:'Set from the product editor'})}}const fresh=await api<Product>(`products/${saved.id}/`);open(fresh);setNotice(editing?'Product saved.':'The product was created successfully.')}catch(e){if(saved){setEditing(saved)}setError((e as Error).message)}finally{setBusy(false)}}
 /** Delete for good. The server refuses a product that is on an order or has
  *  stock movements, and says which, so archiving stays the route for
  *  anything with history. */
 async function removeProduct(){
  if(!editing)return;
  if(!window.confirm(`Delete ${editing.name}? This cannot be undone — archive it instead to keep its history.`))return;
  setBusy(true);setError('');
  try{await api(`products/${editing.id}/`,'DELETE');setEditing(undefined)}
  catch(e){setError((e as Error).message)}finally{setBusy(false)}
 }
 async function removeVariant(item:Variant){
  if(!window.confirm(`Delete variant ${item.sku}? This cannot be undone — pause it instead to keep its history.`))return;
  setBusy(true);setError('');
  try{await api(`variants/${item.id}/`,'DELETE');setEditing(await api<Product>(`products/${item.product}/`))}
  catch(e){setError((e as Error).message)}finally{setBusy(false)}
 }
 async function archive(){if(!editing||!window.confirm(`Archive ${editing.name}? It will be hidden from the storefront.`))return;setBusy(true);setError('');try{await api(`products/${editing.id}/`,'PATCH',{status:'archived'});setEditing(undefined)}catch(e){setError((e as Error).message)}finally{setBusy(false)}}
 async function saveVariant(event?:FormEvent){event?.preventDefault();if(!editing)return;setBusy(true);setError('');setNotice('');try{const payload=variantPayload();const row=await api<Variant>(variantEdit?`variants/${variantEdit}/`:'variants/',variantEdit?'PATCH':'POST',variantEdit?payload:{product:editing.id,...payload});// Stock is deliberately read-only on the variant: a quantity change goes through
   // the adjust endpoint so it leaves a stock movement behind.
   const wanted=Number(variant.quantity);
   if(Number.isFinite(wanted)&&wanted>=0&&row&&wanted!==row.stock_on_hand){
    await api(`variants/${row.id}/adjust/`,'POST',{delta:wanted-row.stock_on_hand,reason:'correction',note:'Set from the product editor'});
   }
   setEditing(await api<Product>(`products/${editing.id}/`));setVariant(emptyVariant);setVariantEdit(null);setVariantOpen(false);setNotice('Variant saved.')}catch(e){setError((e as Error).message)}finally{setBusy(false)}}
 async function toggleVariant(item:Variant){setBusy(true);setError('');try{await api(`variants/${item.id}/`,'PATCH',{is_active:!item.is_active});setEditing(await api<Product>(`products/${item.product}/`))}catch(e){setError((e as Error).message)}finally{setBusy(false)}}
 function editVariant(item:Variant){setVariantEdit(item.id);setVariantOpen(true);setVariant(variantFormOf(item));document.getElementById('yeditor-variant-form')?.scrollIntoView({behavior:'smooth',block:'center'})}
 const photo=primaryPreview||(clearImage?'':editing?.image)||form.image_url;
 /** A product sold in one finish: its single variant carries no colour and no
  *  size. Shopify shows such a product plain pricing and stock rather than a
  *  variant list, and so does this — a lone row reading "Default" under a
  *  heading called Variants explains nothing to whoever has to price it. */
 const simpleVariant=editing&&editing.variants.length===1
  &&!editing.variants[0].option_one&&!editing.variants[0].option_two
  ?editing.variants[0]:null;
 /** Nothing priced yet. Saved without a price, a product has no variant at
  *  all, and sending its owner off to Add variant to type one number was a
  *  detour: the price fields belong on the page, exactly as when creating. */
 const unpriced=!!editing&&editing.variants.length===0;
 return editing===undefined?<AdminProductList api={api} onOpen={id=>void openById(id)}/>:<div className="yeditor">
  <div className="yeditor-head"><button className="yeditor-back" onClick={()=>setEditing(undefined)}><ArrowLeft size={17}/> Products</button><div><h2>{editing?editing.name:'Add product'}</h2><span className={`yeditor-status ${form.status}`}>{form.status}</span></div><p>{editing?'Edit the information shoppers see on your store.':'Create a style, add its first size, then save it to your catalogue.'}</p></div>
  {error&&<p className="adm-alert" role="alert"><WarningCircle size={18}/>{error}</p>}{notice&&<p className="adm-success" role="status"><CheckCircle size={18}/>{notice}</p>}
  <form id="yeditor-product-form" onSubmit={save} className="yeditor-grid"><div className="yeditor-main">
   <section className="yeditor-card"><h3>Product information</h3><label>Title<input required maxLength={180} placeholder="e.g. Relaxed Linen Shirt" value={form.name} onChange={event=>setForm({...form,name:event.target.value,slug:editing?form.slug:event.target.value.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')})}/></label><label>Description<textarea rows={7} placeholder="Describe the fabric, fit, and care details" value={form.description} onChange={event=>setForm({...form,description:event.target.value})}/></label></section>
   <section className="yeditor-card"><h3>Media</h3><p className="yeditor-help">Select several photos at once or drag them below. The first new photo becomes primary when the product has none.</p><div className="yeditor-media">{photo&&<figure className={imageFile?'yeditor-pending-photo':'yeditor-saved-photo'}><img src={photo} alt="Primary product preview"/><button type="button" className={imageFile?undefined:'yeditor-photo-remove'} aria-label={imageFile?'Remove pending primary photo':'Remove primary photo'} onClick={removePrimary}><X size={13}/></button><figcaption>{imageFile?'Primary · Pending':'Primary'}</figcaption></figure>}{form.gallery_urls.map((url,index)=><figure className="yeditor-saved-photo" key={`${url}-${index}`}><img src={url} alt={`Saved product view ${index+1}`}/><button type="button" className="yeditor-photo-remove" aria-label={`Remove gallery photo ${index+1}`} onClick={()=>removeSavedGallery(index)}><X size={13}/></button><figcaption>Gallery {index+1}</figcaption></figure>)}{galleryPreviews.map((preview,index)=><figure className="yeditor-pending-photo" key={`${galleryFiles[index]?.name}-${index}`}><img src={preview} alt={`New gallery photo ${index+1} preview`}/><button type="button" aria-label={`Remove ${galleryFiles[index]?.name}`} onClick={()=>removePendingGallery(index)}><X size={13}/></button><button type="button" className="yeditor-make-primary" onClick={()=>makePrimary(index)}>Set as primary</button><figcaption>Pending upload</figcaption></figure>)}</div><label className={`yeditor-media-drop ${dragging?'dragging':''}`} onDragOver={event=>{event.preventDefault();setDragging(true)}} onDragLeave={()=>setDragging(false)} onDrop={event=>{event.preventDefault();setDragging(false);void chooseMedia(Array.from(event.dataTransfer.files))}}><UploadSimple size={26}/><strong>Add media</strong><small>Choose multiple images or drop them here</small><small>JPG, PNG or WebP · 5 MB each</small><input type="file" multiple accept="image/jpeg,image/png,image/webp" onChange={event=>{void chooseMedia(Array.from(event.target.files||[]));event.target.value=''}}/></label>{(galleryFiles.length>0||imageFile)&&<p className="yeditor-file-note">{galleryFiles.length+(imageFile?1:0)} new photo{galleryFiles.length+(imageFile?1:0)===1?'':'s'} ready to upload when you save.</p>}<details><summary>Use image URLs instead</summary><AdminImageField label="Primary image" folder="products" value={form.image_url} onChange={url=>setForm({...form,image_url:url})} hint="The photo customers see first."/><label>Gallery image URLs, one per line<textarea rows={4} value={gallery} onChange={event=>setGallery(event.target.value)}/></label></details></section>
   {editing&&!simpleVariant&&!unpriced?<section className="yeditor-card"><div className="yeditor-card-head"><div><h3>{simpleVariant?'Stock and price':'Variants'}</h3><p className="yeditor-help">{simpleVariant?'This product is sold in a single finish. Its price and stock are above; add a variant to give it colours or sizes.':'Each colour or size carries its own price and stock. Quantities are tracked in Inventory.'}</p></div></div>{!!editing?.variants.length&&!simpleVariant&&<div className="yeditor-grid"><label>First option name<input placeholder="Material" value={form.option_one_name} onChange={event=>setForm({...form,option_one_name:event.target.value})}/></label></div>}{editing?.variants.length?<div className="yeditor-variants"><div className="yeditor-variant-head"><span>{simpleVariant?'ITEM':'VARIANT'}</span><span>PRICE</span><span>AVAILABLE</span><span></span></div>{editing.variants.map(item=><div key={item.id}><span className="yeditor-variant-name">{item.color_hex&&<i className="yeditor-swatch" style={{background:item.color_hex}} aria-hidden="true"/>}<span><strong>{[item.option_one,item.option_two].filter(Boolean).join(' · ')||'Default'}</strong><small>{item.sku}</small></span></span><span>{money(item.price_paise)}{item.compare_at_paise&&<small className="yeditor-strike">{money(item.compare_at_paise)}</small>}</span><span>{item.available??item.stock_on_hand}{(item.committed??0)>0&&<small className="yeditor-committed">{item.stock_on_hand} on hand · {item.committed} committed</small>}</span><span><button type="button" onClick={()=>editVariant(item)}>Edit</button><button type="button" onClick={()=>void toggleVariant(item)}>{item.is_active?'Pause':'Activate'}</button><button type="button" className="yeditor-row-delete" onClick={()=>void removeVariant(item)}>Delete</button></span></div>)}</div>:editing?<p className="yeditor-no-variants"><ImageSquare size={18}/> This product has no price yet. Use Add variant below to set one.</p>:null}</section>:<VariantInputs value={single} onChange={setSingle} optionOneName={form.option_one_name} optionTwoName={form.option_two_name} firstVariant/>}
   {editing&&<section className="yeditor-card yeditor-add-variant" id="yeditor-variant-form">
   <div className="yeditor-variant-toggle">
    <h3>{variantEdit?'Edit variant':'Add another variant'}</h3>
    <button type="button" className={variantOpen?'yeditor-variant-close':'adm-primary'}
            aria-expanded={variantOpen} aria-controls="yeditor-variant-body"
            onClick={()=>{if(variantOpen){setVariantOpen(false);setVariantEdit(null);setVariant(emptyVariant)}else setVariantOpen(true)}}>
     {variantOpen?<>Close</>:<><Plus size={16}/> Add variant</>}
    </button>
   </div>
   {!variantOpen&&<p className="yeditor-help">Add another colour or size to this product.</p>}
   {variantOpen&&<div id="yeditor-variant-body"><VariantInputs value={variant} onChange={setVariant} optionOneName={form.option_one_name} optionTwoName={form.option_two_name}/><div className="yeditor-variant-actions"><button type="button" className="adm-primary" disabled={busy} onClick={()=>void saveVariant()}><Plus size={16}/>{variantEdit?'Save variant':'Add variant'}</button>{variantEdit&&<button type="button" onClick={()=>{setVariantEdit(null);setVariant(emptyVariant);setVariantOpen(false)}}>Cancel</button>}</div></div>}</section>}<section className="yeditor-card"><h3>Search engine listing</h3><label>Page title<input maxLength={70} value={form.seo_title} onChange={event=>setForm({...form,seo_title:event.target.value})}/><small>{form.seo_title.length}/70 characters</small></label><label>Meta description<textarea rows={3} maxLength={320} value={form.seo_description} onChange={event=>setForm({...form,seo_description:event.target.value})}/><small>{form.seo_description.length}/320 characters</small></label><label>URL handle<input required value={form.slug} onChange={event=>setForm({...form,slug:event.target.value})}/></label></section>
  </div><aside className="yeditor-side"><section className="yeditor-card"><h3>Product category</h3><div className="yeditor-dropdown-field yeditor-category-field"><span>Category</span><AdminDropdown label="Product category" value={String(selectedCategory?.id??form.category_ref??'')} onChange={chooseCategory} options={categoryOptions}/></div><label>Category label<input required placeholder="e.g. Shirts" value={form.category} onChange={event=>setForm({...form,category:event.target.value})}/></label></section><section className="yeditor-card"><h3>Status</h3><label className="yeditor-check"><input type="checkbox" checked={form.is_preorder} onChange={event=>setForm({...form,is_preorder:event.target.checked})}/> Show Pre-order badge</label><p className="yeditor-help">Displays a Pre-order label on the storefront. Stock limits still apply; sold-out variants cannot be ordered.</p><label className="yeditor-check"><input type="checkbox" checked={form.is_reserve} onChange={event=>setForm({...form,is_reserve:event.target.checked})}/> Reserve</label><p className="yeditor-help">Held for the customer and paid by hand. Any basket holding this product is offered Pay later only, and online payment is withdrawn — including when pay-later is switched off for the rest of the shop. It is never shown as sold out and can be ordered with no stock on hand, so check the count before you promise a date.</p><div className="yeditor-dropdown-field"><span>Publishing status</span><AdminDropdown label="Publishing status" value={form.status} onChange={value=>setForm({...form,status:value as Product['status']})} options={[{value:"draft",label:"Draft"},{value:"active",label:"Active"},{value:"archived",label:"Archived"}]}/></div><p className="yeditor-help">Active products with available variants appear on the storefront.</p></section><section className="yeditor-card"><h3>Product organization</h3><div className="yeditor-dropdown-field"><span>Brand</span><AdminDropdown label="Product brand" value={String(form.brand_ref??'')} onChange={value=>{const id=value?Number(value):null;setForm({...form,brand_ref:id,brand:brands.find(item=>item.id===id)?.name??''})}} options={[{value:"",label:"No brand"},...brands.filter(item=>item.is_active||item.id===form.brand_ref).map(item=>({value:String(item.id),label:`${item.name}${item.is_active?"":" (hidden)"}`}))]}/></div>{form.brand&&form.brand_ref===null&&<p className="yeditor-help">Filed as “{form.brand}”, which is not one of the managed brands. Choosing one above replaces it.</p>}<p className="yeditor-help">Brands are managed under Products → Brands.</p><label>Tags<input placeholder="summer, linen, everyday" value={tags} onChange={event=>setTags(event.target.value)}/><small>Separate tags with commas</small></label><label className="yeditor-check"><input type="checkbox" checked={form.featured} onChange={event=>setForm({...form,featured:event.target.checked})}/> Show in Hot selling</label><label className="yeditor-check"><input type="checkbox" checked={form.show_in_latest} onChange={event=>setForm({...form,show_in_latest:event.target.checked})}/> Show in Browse our latest products</label><label className="yeditor-check"><input type="checkbox" checked={form.show_in_affordable} onChange={event=>setForm({...form,show_in_affordable:event.target.checked})}/> Show in Printers under ₹50,000</label><p className="yeditor-help">Each row on the home page shows exactly what is ticked for it, in stock or not. With nothing ticked across the catalogue, that row is left off the home page.</p></section>{editing&&<section className="yeditor-card yeditor-archive"><h3>Archive or delete</h3><p className="yeditor-help">Archiving hides this style and keeps its order and stock history. Deleting removes it for good, and is refused once it has either.</p><button type="button" disabled={busy} onClick={()=>void archive()}><Archive size={16}/> Archive product</button><button type="button" className="yeditor-delete" disabled={busy} onClick={()=>void removeProduct()}><Trash size={16}/> Delete product</button></section>}</aside></form>
  {/* Shut by default: the form underneath is the longest on the page, and a
      product that already has its colours does not need it open. The button
      is the way in; editing a row above opens it on that variant. */}
  
  <div className="yeditor-savebar"><span><CheckCircle size={17}/> {editing?'Changes update this product after saving.':'Save as a draft or publish when ready.'}</span><button className="adm-primary" form="yeditor-product-form" disabled={busy}>{busy?'Saving…':editing?'Save product':'Create product'} <ArrowRight size={16}/></button></div>
 </div>
}

/** The extra photographs for one colourway.
 *
 *  The list is still URLs, because that is what the variant stores and a photo
 *  already hosted should stay typeable. The browse button uploads from this
 *  computer and appends what it gets, so nobody has to find a URL for a file
 *  sitting in a folder. */
function VariantGallery({value,onChange}:{value:string;onChange:(next:string)=>void}){
 const input=useRef<HTMLInputElement>(null);
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 const urls=value.split('\n').map(line=>line.trim()).filter(Boolean);

 async function upload(files:File[]){
  if(!files.length)return;
  if(files.some(file=>!validPhoto(file))){setError('Choose JPG, PNG or WebP photos under 5 MB each.');return}
  setBusy(true);setError('');
  try{
   const added:string[]=[];
   for(const file of files){
    const body=new FormData();
    body.append('image',file);
    body.append('folder','products');
    const response=await fetch('/api/v1/staff/uploads/',{method:'POST',credentials:'include',
     headers:{'X-CSRFToken':csrf()},body});
    const data=await response.json().catch(()=>({detail:'The server did not return a response.'}));
    if(!response.ok)throw new Error(adminErrorMessage(data,`Upload failed (${response.status}).`));
    added.push(data.url);
   }
   onChange([...urls,...added].join('\n'));
  }catch(e){setError((e as Error).message)}finally{
   setBusy(false);
   if(input.current)input.current.value='';
  }
 }

 return <label>Photos for this option <span className="yeditor-private">optional</span>
  <textarea rows={3} value={value} placeholder="One URL per line" onChange={event=>onChange(event.target.value)}/>
  <span className="yeditor-variant-shots">
   <input ref={input} type="file" multiple accept="image/jpeg,image/png,image/webp"
          aria-label="Upload more photos for this option"
          onChange={event=>void upload([...(event.target.files||[])])}/>
   <button type="button" disabled={busy} onClick={()=>input.current?.click()}>
    <UploadSimple size={15}/> {busy?'Uploading…':'Add photos…'}
   </button>
   {urls.length>0&&<em>{urls.length} photo{urls.length===1?'':'s'}</em>}
  </span>
  <small className="yeditor-help">{error||'The first photo is the one shown when a customer picks this option. One URL per line.'}</small>
 </label>;
}

function VariantInputs({value,onChange,optionOneName,optionTwoName,firstVariant}:{value:VariantForm;onChange:(next:VariantForm)=>void;optionOneName?:string;optionTwoName?:string;firstVariant?:boolean}){function set(key:keyof VariantForm,next:string){onChange({...value,[key]:next})}return firstVariant
  ? <><section className="yeditor-card"><h3>Pricing</h3><div className="yeditor-variant-fields">
  <label>Price ₹<input type="number" min="0.01" step="0.01" placeholder="1499" value={value.price} onChange={event=>set('price',event.target.value)}/></label>
  <label>Compare-at price ₹<input type="number" min="0.01" step="0.01" placeholder="1999" value={value.compare} onChange={event=>set('compare',event.target.value)}/></label>
  

  </div></section><section className="yeditor-card"><h3>Inventory</h3><div className="yeditor-variant-fields">
  <label>SKU<input placeholder="3DE-000000" value={value.sku} onChange={event=>set('sku',event.target.value)}/></label>
  
  <label>Quantity<input type="number" min="0" value={value.quantity} onChange={event=>set('quantity',event.target.value)}/>
   <small className="yeditor-help">A change here is recorded as a stock movement.</small></label>

  </div></section><section className="yeditor-card"><h3>Shipping</h3><div className="yeditor-variant-fields">
  <label>Product weight g<input type="number" min="0" value={value.weight} onChange={event=>set('weight',event.target.value)}/></label>
  <label>Length cm<input type="number" min="0" value={value.length} onChange={event=>set('length',event.target.value)}/></label>
  <label>Width cm<input type="number" min="0" value={value.width} onChange={event=>set('width',event.target.value)}/></label>
  <label>Height cm<input type="number" min="0" value={value.height} onChange={event=>set('height',event.target.value)}/></label>
 </div></section><section className="yeditor-card"><h3>Variants</h3><p className="yeditor-help">Optional. Give this product a colour and swatch, or a size, if it comes in more than one. Leave blank for a product sold in a single finish — you can add variants later.</p><div className="yeditor-variant-fields">
  <label>{optionOneName||'Size'}<input placeholder="1kg" value={value.option_one} onChange={event=>set('option_one',event.target.value)}/></label>
  <label>{optionTwoName||'Colour'}<input placeholder="Black" value={value.option_two} onChange={event=>set('option_two',event.target.value)}/></label>
  {/* The storefront draws this colour as the swatch a customer picks. Left
      empty, the option falls back to a named pill — which is what a
      colourway like "Black Purple Gold" wants, since it is not one colour. */}
  <label>Swatch colour <span className="yeditor-private">optional</span>
   <span className="yeditor-swatch-field">
    {/* A colourway that is several colours at once holds a CSS gradient, which
        a colour input cannot show: it would report black and overwrite the
        gradient on the first click. Such a value gets a read-only preview. */}
    {/^#[0-9a-fA-F]{6}$/.test(value.color_hex)||!value.color_hex
     ? <input type="color" value={value.color_hex||'#dddddd'} aria-label="Swatch colour"
              onChange={event=>set('color_hex',event.target.value)}/>
     : <span className="yeditor-swatch-preview" style={{background:value.color_hex}}
             role="img" aria-label="Current swatch"/>}
    <input placeholder="#111111 or a gradient" value={value.color_hex}
           onChange={event=>set('color_hex',event.target.value)}/>
    {value.color_hex&&<button type="button" onClick={()=>set('color_hex','')}>Clear</button>}
   </span>
   <small className="yeditor-help">Leave empty to show this option as a named button instead. A colourway that is several colours at once can hold a CSS gradient.</small>
  </label>
  {/* One product carries the whole family, so the photographs belong to the
      colourway rather than the product: these are what the page shows once
      this option is chosen. */}
  
  <VariantGallery value={value.gallery} onChange={next=>set('gallery',next)}/>

  </div></section></>
  : <div className="yeditor-variant-fields"><p className="yeditor-group">{firstVariant?'Colour and photo':'Variants'}</p>
  <label>{optionOneName||'Size'}<input placeholder="1kg" value={value.option_one} onChange={event=>set('option_one',event.target.value)}/></label>
  <label>{optionTwoName||'Colour'}<input placeholder="Black" value={value.option_two} onChange={event=>set('option_two',event.target.value)}/></label>
  {/* The storefront draws this colour as the swatch a customer picks. Left
      empty, the option falls back to a named pill — which is what a
      colourway like "Black Purple Gold" wants, since it is not one colour. */}
  <label>Swatch colour <span className="yeditor-private">optional</span>
   <span className="yeditor-swatch-field">
    {/* A colourway that is several colours at once holds a CSS gradient, which
        a colour input cannot show: it would report black and overwrite the
        gradient on the first click. Such a value gets a read-only preview. */}
    {/^#[0-9a-fA-F]{6}$/.test(value.color_hex)||!value.color_hex
     ? <input type="color" value={value.color_hex||'#dddddd'} aria-label="Swatch colour"
              onChange={event=>set('color_hex',event.target.value)}/>
     : <span className="yeditor-swatch-preview" style={{background:value.color_hex}}
             role="img" aria-label="Current swatch"/>}
    <input placeholder="#111111 or a gradient" value={value.color_hex}
           onChange={event=>set('color_hex',event.target.value)}/>
    {value.color_hex&&<button type="button" onClick={()=>set('color_hex','')}>Clear</button>}
   </span>
   <small className="yeditor-help">Leave empty to show this option as a named button instead. A colourway that is several colours at once can hold a CSS gradient.</small>
  </label>
  {/* One product carries the whole family, so the photographs belong to the
      colourway rather than the product: these are what the page shows once
      this option is chosen. */}
  
  <VariantGallery value={value.gallery} onChange={next=>set('gallery',next)}/>

  <p className="yeditor-group">Pricing</p>
  <label>Price ₹<input type="number" min="0.01" step="0.01" placeholder="1499" value={value.price} onChange={event=>set('price',event.target.value)}/></label>
  <label>Compare-at price ₹<input type="number" min="0.01" step="0.01" placeholder="1999" value={value.compare} onChange={event=>set('compare',event.target.value)}/></label>
  

  <p className="yeditor-group">Inventory</p>
  <label>SKU<input placeholder="3DE-000000" value={value.sku} onChange={event=>set('sku',event.target.value)}/></label>
  
  <label>Quantity<input type="number" min="0" value={value.quantity} onChange={event=>set('quantity',event.target.value)}/>
   <small className="yeditor-help">A change here is recorded as a stock movement.</small></label>

  <p className="yeditor-group">Shipping</p>
  <label>Product weight g<input type="number" min="0" value={value.weight} onChange={event=>set('weight',event.target.value)}/></label>
  <label>Length cm<input type="number" min="0" value={value.length} onChange={event=>set('length',event.target.value)}/></label>
  <label>Width cm<input type="number" min="0" value={value.width} onChange={event=>set('width',event.target.value)}/></label>
  <label>Height cm<input type="number" min="0" value={value.height} onChange={event=>set('height',event.target.value)}/></label>
 </div>;
}
