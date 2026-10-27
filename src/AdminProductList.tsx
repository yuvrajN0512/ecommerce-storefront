import {useCallback,useEffect,useState,type FormEvent} from 'react';
import {ArrowClockwise,ArrowRight,ImageSquare,MagnifyingGlass,Package,Plus,X} from '@phosphor-icons/react';
import {SkeletonTable} from './components/Skeleton';
import './AdminProductList.css';

type Api=<T>(path:string,method?:string,body?:unknown)=>Promise<T>;
type Page<T>={count:number;next:string|null;results:T[]};
type Variant={sku:string;price_paise:number;stock_on_hand:number;available:number;committed:number;is_active:boolean;option_two?:string;color_hex?:string};
export type ListProduct={id:number;slug:string;name:string;category:string;brand:string;image:string|null;image_url:string;status:string;featured:boolean;is_preorder:boolean;variants:Variant[]};
type Props={api:Api;onOpen:(id:number|null)=>void};
const money=(paise:number)=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:0}).format(paise/100);

/** The colourways a product carries, as the storefront shows them.
 *
 *  Merging the colour siblings put a whole family behind one row, so a row
 *  reading "21 active variants" said nothing about which colours those were.
 *  Ten dots and a count is enough to recognise a family at a glance; the
 *  editor behind the row still holds every variant.
 *
 *  A colour with no swatch set, like a tri-colour whose name is three colours
 *  at once, is counted but has no dot to draw. */
function Colourways({variants}:{variants:Variant[]}){
 const colours:{name:string;hex:string}[]=[];
 for(const variant of variants){
  const name=(variant.option_two||'').trim();
  if(name&&!colours.some(colour=>colour.name===name))colours.push({name,hex:variant.color_hex||''});
 }
 if(!colours.length)return null;
 // Ten is as many dots as the column holds. The count beside them already
 // says how many there are, so a "+11" as well read as part of the number.
 const shown=colours.filter(colour=>colour.hex).slice(0,10);
 return <small className="yprod-colourways">
  {shown.map(colour=>
   <i key={colour.name} className="yprod-dot" style={{background:colour.hex}} title={colour.name}/>)}
  {/* One colourway is named outright: every product is a single colour now,
      so "1 colours" told staff nothing a dot and its name do not. */}
  <span>{colours.length===1?colours[0].name:`${colours.length} colours`}</span>
 </small>;
}

export function AdminProductList({api,onOpen}:Props){
 const [rows,setRows]=useState<ListProduct[]>([]),[count,setCount]=useState(0),[next,setNext]=useState(false),[page,setPage]=useState(1);
 const [view,setView]=useState('all'),[category,setCategory]=useState(''),[categories,setCategories]=useState<string[]>([]),[draftSearch,setDraftSearch]=useState(''),[search,setSearch]=useState('');
 const [loading,setLoading]=useState(false),[error,setError]=useState('');
 const load=useCallback(async()=>{setLoading(true);setError('');try{const params=new URLSearchParams({page:String(page)});if(view!=='all')params.set('status',view);if(category)params.set('category',category);if(search)params.set('search',search);const data=await api<Page<ListProduct>>(`products/?${params}`);setRows(data.results);setCategories(previous=>[...new Set([...previous,...data.results.map(row=>row.category).filter(Boolean)])].sort());setCount(data.count);setNext(Boolean(data.next))}catch(e){setError((e as Error).message)}finally{setLoading(false)}},[api,page,view,search,category]);
 useEffect(()=>{const timer=setTimeout(()=>void load(),0);return()=>clearTimeout(timer)},[load]);
 function submit(event:FormEvent){event.preventDefault();setPage(1);setSearch(draftSearch.trim())}
 function clearSearch(){setDraftSearch('');setSearch('');setView('all');setCategory('');setPage(1)}
 return <div className="yprod">
  <div className="yprod-head"><div><p className="yprod-kicker">YOUR CATALOGUE</p><h2>Products</h2><p>Keep every product ready for the storefront.</p></div><div><button className="yprod-refresh" disabled={loading} onClick={()=>void load()}><ArrowClockwise size={17}/> Refresh</button><button className="adm-primary" onClick={()=>onOpen(null)}><Plus size={17}/> Add product</button></div></div>
  <div className="yprod-tabs" role="group" aria-label="Product views">{[['all','All products'],['active','Active'],['draft','Draft'],['archived','Archived']].map(([value,label])=><button key={value} className={view===value?'active':''} onClick={()=>{setView(value);setPage(1)}}>{label}</button>)}</div>
  <section className="yprod-panel"><div className="yprod-filters"><form onSubmit={submit}><MagnifyingGlass size={18}/><input aria-label="Search products" placeholder="Search product, SKU, brand or category" value={draftSearch} onChange={event=>{if(event.target.value)setDraftSearch(event.target.value);else clearSearch()}}/>{(draftSearch||search)&&<button className="yprod-search-clear" type="button" aria-label="Clear product search" onClick={clearSearch}><X size={15}/></button>}<button>Search</button></form><select aria-label="Filter by category" value={category} onChange={event=>{setCategory(event.target.value);setPage(1)}}><option value="">All categories</option>{categories.map(name=><option key={name} value={name}>{name}</option>)}</select></div>
   {error&&<p className="adm-alert" role="alert">{error}</p>}<div className="yprod-count"><strong>{count.toLocaleString('en-IN')} products</strong><span>{loading?'Updating…':`Page ${page}`}</span></div>
   {loading&&!rows.length?<SkeletonTable wrapClassName="yprod-table-wrap" headings={['Product','Status','Brand','Category','Stock','Price','']}/>:rows.length?<div className="yprod-table-wrap"><table><thead><tr><th>Product</th><th>Status</th><th>Brand</th><th>Category</th><th>Stock</th><th>Price</th><th></th></tr></thead><tbody>{rows.map(product=>{const active=product.variants.filter(variant=>variant.is_active);// Available, not on hand. Placing an order commits units immediately and
          // only shipping takes them off the shelf, so showing on hand here made a
          // new order look as though it had changed nothing.
          const stock=active.reduce((sum,variant)=>sum+(variant.available??variant.stock_on_hand),0);
          const onHand=active.reduce((sum,variant)=>sum+variant.stock_on_hand,0);
          const committed=active.reduce((sum,variant)=>sum+(variant.committed??0),0);const prices=active.map(variant=>variant.price_paise);const price=prices.length?Math.min(...prices):null;const photo=product.image||product.image_url;return <tr key={product.id}><td><div className="yprod-product"><span className="yprod-photo">{photo?<img src={photo} alt=""/>:<ImageSquare size={21}/>}</span><span><button onClick={()=>onOpen(product.id)}>{product.name}</button><small>{product.slug}</small><small>{active.length} active variant{active.length===1?"":"s"}{product.featured?' · Featured':''}{product.is_preorder?' · Pre-order':''}</small><Colourways variants={active}/></span></div></td><td><span className={`yprod-status ${product.status}`}>{product.status}</span></td><td>{product.brand||"—"}</td><td>{product.category||'Uncategorised'}</td><td><span className={stock===0?'yprod-stock-empty':stock<=5?'yprod-stock-low':''}>{stock===0?'Out of stock':`${stock} available`}{committed>0&&<small className="yprod-committed">{onHand} on hand · {committed} committed</small>}</span></td><td>{price===null?'Set price':`From ${money(price)}`}</td><td><button className="yprod-open" aria-label={`Edit ${product.name}`} onClick={()=>onOpen(product.id)}><ArrowRight size={18}/></button></td></tr>})}</tbody></table></div>:<div className="yprod-empty"><Package size={31}/><strong>No products found</strong><p>{search||view!=='all'||category?'Try another search or filter.':'Add your first product to begin the catalogue.'}</p></div>}
   <div className="yprod-pagination"><span>Showing {rows.length?(page-1)*120+1:0}–{(page-1)*120+rows.length} of {count}</span><div><button disabled={page===1||loading} onClick={()=>setPage(value=>value-1)}>Previous</button><button disabled={!next||loading} onClick={()=>setPage(value=>value+1)}>Next</button></div></div>
  </section>
 </div>
}
