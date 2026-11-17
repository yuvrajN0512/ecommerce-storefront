import {locationAddress,useLocations} from './hooks/useLocations';
import {FestivalPopup} from './components/FestivalPopup';
import {useCallback,useEffect,useMemo,useState} from 'react';
import {Link,Route,Routes,useLocation,useNavigate,useParams,useSearchParams} from 'react-router-dom';
import {usePageTitle} from './hooks/usePageTitle';
import {ArrowRight,CaretDown,CaretRight,Check,Handbag,List,MagnifyingGlass,MagnifyingGlassPlus,Minus,Plus,ShareNetwork,X} from '@phosphor-icons/react';
import type {BagLine,Product} from './types/catalog';
import {CategoryLanding} from './CategoryLanding';
import {useCategories} from './hooks/useCategories';
import {useStoreDetails} from './hooks/useStoreDetails';
import {useTuckNav} from './hooks/useTuckNav';
import {navigationCategories} from './services/categories';
import {getProducts} from './services/catalog';
import {PUBLIC_STAMP_KEY} from './services/api';
import {SHELVES,isShelfKey} from './shelves';
import {loadBag,saveBag,encodeBag,decodeBag,mergeBags} from './features/cart/storage';
import {AddToBagProvider} from './features/cart/context';
import {AccountProvider,useAccountContext} from './features/account/context';
import {useAccount} from './hooks/useAccount';
import {useScrollReveal} from './hooks/useScrollReveal';
import {formatPrice} from './utils/money';
import {ProductCard} from './components/ProductCard';
import {VariantPicker} from './components/VariantPicker';
import {readAxes,variantFor,openingAxes,colourSiblings,type Axes} from './utils/variants';
import {Home} from './components/Home';
import {OfferStrip} from './components/OfferStrip';
import {UTILITY_MENU} from './catalogue';
import {useServicePages,serviceMenu} from './hooks/useServicePages';
import {matchesBrandName} from './services/brands';
import {Checkout} from './components/Checkout';
import {PolicyPage} from './components/PolicyPage';
import {PageHero} from './components/PageHero';
import {LocationPage} from './components/LocationPage';
import {ContactPage} from './components/ContactPage';
import {BlogPage,BlogPostPage} from './components/BlogPage';
import {PrintCube} from './components/PrintCube';
import {WhatsAppButton} from './components/WhatsAppButton';
import {StorefrontSkeleton} from './components/StorefrontSkeleton';
import {Lightbox} from './components/Lightbox';
import {DeliveryEstimate,type Quote} from './components/DeliveryEstimate';
import {Account} from './components/Account';
import {SignIn} from './components/SignIn';
import {ServicePage} from './components/ServicePage';

const STORE='3D Evolution';

function ScrollReset(){
 const {pathname}=useLocation();
 useEffect(()=>{window.scrollTo(0,0)},[pathname]);
 return null;
}

/** Sign in, or who is signed in.
 *
 *  Ordering needs an account, so this is not decoration: a shopper who has not
 *  signed in is told here rather than at the end of checkout, where finding out
 *  costs them the whole form. Nothing is shown until the session check lands, so
 *  somebody already signed in never sees a "Sign in" button flash first.
 */
function AccountButton(){
 const {account,ready,busy,error,signOut}=useAccountContext();
 const [open,setOpen]=useState(false);
 // Signing in returns the shopper to the page they were on: the bag, a
 // product, the home page. The sign-in page itself is never a destination.
 const {pathname,search}=useLocation();
 const signInLink=pathname==='/signin'?'/signin':`/signin?next=${encodeURIComponent(pathname+search)}`;
 if(!ready)return <span className="account-slot" aria-hidden="true"/>;
 // A failure here used to be silent, which looked identical to the button not
 // working: the popup would close and nothing on the page would change.
 if(!account)return <div className="account-signin-wrap">
  <Link className="account-signin" to={signInLink}>Sign in</Link>
  {error&&<p className="account-signin-error" role="alert">{error}</p>}
 </div>;
 const initial=(account.name||account.email||'?').slice(0,1).toUpperCase();
 return <div className={`account-menu${open?' open':''}`}>
  <button type="button" className="account-chip" aria-expanded={open}
          aria-label={`Account, ${account.email}`} onClick={()=>setOpen(value=>!value)}>
   {account.photo_url
    ? <img src={account.photo_url} alt="" referrerPolicy="no-referrer"/>
    : <span className="account-initial">{initial}</span>}
  </button>
  <div className="account-panel">
   <p className="account-name">{account.name||'Signed in'}</p>
   <p className="account-email">{account.email}</p>
   <Link className="account-orders-link" to="/account" onClick={()=>setOpen(false)}>Your orders</Link>
   <button type="button" disabled={busy} onClick={()=>{setOpen(false);void signOut()}}>Sign out</button>
  </div>
 </div>;
}

/** One entry in the product-range menu, and whatever hangs beneath it. */
type NavNode={name:string;to:string;children:NavNode[]};

function Header({count,products}:{count:number;products:Product[]}){
 const [menu,setMenu]=useState(false);
 // Which range is expanded in the drawer. Desktop opens on hover and ignores this.
 const [openRange,setOpenRange]=useState('');
 const [query,setQuery]=useState('');
 // The range row gets out of the way while the page is being read.
 const tucked=useTuckNav(menu);
 // Which range the search is pointed at. Empty means the whole catalogue.
 const [scope,setScope]=useState('');
 const navigate=useNavigate();
 const {pathname,search:queryString}=useLocation();
 // Which entry the visitor is inside, so the bar can mark it rather than looking
 // identical on every screen.
 const categories=useCategories();
 // Both ranges and their subcategories come from the admin's category tree,
 // to whatever depth it is nested: Filament holds TinkerX, which holds PLA.
 const ranges=useMemo(()=>{
  /** A level of the menu, and every level beneath it.
    *
    *  `rangeName` stays the top-level range all the way down, because that is
    *  what a product's own category reads -- a TinkerX PLA spool is filed under
    *  Filament, not under TinkerX. The brand is what narrows it, and the shop's
    *  brand filter claims the family, so TinkerX lists every TinkerX material
    *  and TinkerX PLA lists one.
    *
    *  `depth` only guards against a category made its own ancestor in the
    *  admin, which would otherwise recurse until the tab died. */
  const branch=(parentId:number,rangeName:string,depth=0):NavNode[]=>depth>3?[]:
   // "Show in navigation" decides a subcategory's place in the menu, exactly as
   // it already does for a top-level range. A child record can exist purely to
   // keep an old /shop?category=...&brand=... link resolving without also
   // having to appear under its parent, which is how Spare Parts carries Bambu
   // Lab with no dropdown of its own.
   categories.filter(child=>child.parent===parentId&&child.show_in_navigation).map(child=>{
    const children=branch(child.id,rangeName,depth+1);
    // Nothing nested below means this is the narrowest entry there is, so it
    // asks for its brand exactly. A brand that holds materials keeps the family
    // match, which is what makes TinkerX list all of them.
    const exact=children.length?'':'&exact=1';
    return {
     name:child.name,
     to:child.brand_filter
      ?`/shop?category=${encodeURIComponent(rangeName)}&brand=${encodeURIComponent(child.brand_filter)}${exact}`
      :`/category/${child.slug}`,
     children,
    };
   });
  return navigationCategories(categories).map(category=>({
   name:category.name,slug:category.slug,
   children:branch(category.id,category.name),
  }));
 },[categories]);
 const activeCategory=new URLSearchParams(queryString).get('category')||'';
 // Services and Support are written in the admin, so the bar is built from what
 // the server publishes; Blog and Contact are app routes and stay fixed.
 const {pages:servicePages}=useServicePages();
 const utilityMenu=useMemo(()=>[...serviceMenu(servicePages),...UTILITY_MENU],[servicePages]);
 const activeUtility=utilityMenu.find(item=>item.to===pathname||item.children.some(c=>c.to===pathname))?.name||'';
 function closeMenu(){setMenu(false);setOpenRange('')}
 // A clicked link keeps focus, and the panel opens on focus for keyboard users, so
 // without this the menu you just left stays open beside the one you move to.
 function leave(event:React.MouseEvent<HTMLAnchorElement>){closeMenu();event.currentTarget.blur()}
 /** What the box matches on. The same text the shop page searches, so a
  *  suggestion and the full results page can never disagree. */
 const haystack=(product:Product)=>
  `${product.name} ${product.brand} ${product.category} ${product.tags.join(' ')}`.toLowerCase();
 // Suggestions from the first character typed. The whole catalogue is already
 // in memory, so this costs nothing and saves pressing Enter to see whether a
 // product exists at all.
 const typed=query.trim().toLowerCase();
 const suggestions=typed
  ? products.filter(product=>
     (!scope||product.category===scope)&&haystack(product).includes(typed)).slice(0,6)
  : [];
 const [picking,setPicking]=useState(false);
 // Clicking anywhere else puts the list away, the same way the shop filters behave.
 useEffect(()=>{
  if(!picking)return;
  const away=(event:PointerEvent)=>{if(!(event.target as Element).closest('.header-search'))setPicking(false)};
  document.addEventListener('pointerdown',away);
  return ()=>document.removeEventListener('pointerdown',away);
 },[picking]);
 function go(to:string){setPicking(false);setQuery('');closeMenu();navigate(to)}
 function search(event:React.FormEvent){
  event.preventDefault();
  setPicking(false);
  // The scope is part of the search, so "resin" inside Filament does not drag
  // back every resin printer the shop sells.
  const params=new URLSearchParams();
  if(query.trim())params.set('q',query.trim());
  if(scope)params.set('category',scope);
  navigate(params.toString()?`/shop?${params}`:'/shop');
  closeMenu();
 }
 return <header className={`site-header${tucked?' nav-tucked':''}`}>
  <div className="header-top">
   <button className="menu-toggle" aria-label="Menu" aria-expanded={menu}
           onClick={()=>{setMenu(value=>!value);setOpenRange('')}}>
    {menu?<X size={21}/>:<List size={21}/>}
   </button>
   <Link className="wordmark" to="/" aria-label="3D Evolution, home"><img src="/3d-evolution-logo.png" alt="3D Evolution" width="830" height="252"/></Link>

   {/* One control, two parts: what to search in, and what to search for. */}
   <form className="header-search" onSubmit={search} role="search">
    <label className="header-scope">
     <span className="sr-only">Search within</span>
     <select value={scope} onChange={event=>setScope(event.target.value)}>
      <option value="">All categories</option>
      {ranges.map(range=><option key={range.slug} value={range.name}>{range.name}</option>)}
     </select>
     <CaretDown size={13} weight="bold" aria-hidden="true"/>
    </label>
    <input value={query} onChange={event=>{setQuery(event.target.value);setPicking(true)}}
           onFocus={()=>setPicking(true)}
           onKeyDown={event=>{if(event.key==='Escape')setPicking(false)}}
           placeholder="What are you looking for?" aria-label="Search products"
           role="combobox" aria-expanded={picking&&suggestions.length>0} aria-controls="header-suggestions"
           autoComplete="off"/>
    <button type="submit" className="header-search-go" aria-label="Search">
     <MagnifyingGlass size={18} weight="bold"/>
    </button>
    {/* Matches from the first character typed, so a shopper can see whether a
        thing exists without committing to a full results page. Enter still
        goes to the shop with the same query. */}
    {picking&&suggestions.length>0&&<ul className="header-suggestions" id="header-suggestions" role="listbox">
     {suggestions.map(item=><li key={item.id} role="option" aria-selected="false">
      <button type="button" onMouseDown={event=>event.preventDefault()}
              onClick={()=>go(`/product/${item.id}`)}>
       {item.image&&<img src={item.image} alt="" width="34" height="34" loading="lazy"/>}
       <span>
        <strong>{item.name}</strong>
        <small>{item.category}{item.in_stock?'':' · Sold out'}</small>
       </span>
       <b>{formatPrice(item.price)}</b>
      </button>
     </li>)}
     <li className="header-suggestions-all">
      <button type="button" onMouseDown={event=>event.preventDefault()}
              onClick={()=>go(`/shop?q=${encodeURIComponent(query.trim())}${scope?`&category=${encodeURIComponent(scope)}`:''}`)}>
       See all results for “{query.trim()}”
      </button>
     </li>
    </ul>}
   </form>

   <div className="header-actions">
    <AccountButton/>
    {/* Keyed on the count so React remounts them and the CSS animation replays
        on every change, not only when the badge first appears. */}
    <Link className="bag-link" to="/bag" aria-label={`Bag, ${count} ${count===1?'item':'items'}`}>
     <span className="bag-glyph" key={`glyph-${count}`}><Handbag size={20}/></span>
     {count>0&&<em key={count}>{count}</em>}
    </Link>
   </div>
  </div>

  <div className="header-nav-row">
   <nav className={`primary-nav${menu?' open':''}`} aria-label="Product ranges">
    <div className={`nav-range${pathname==='/'?' current':''} nav-home`}><Link to="/" onClick={leave}>Home</Link></div>
    <div className={`nav-range${pathname==='/shop'&&!activeCategory?' current':''}`}><Link to="/shop" onClick={leave}>All products</Link></div>
    {ranges.map(range=>{
     const open=openRange===range.slug;
     // Marked whether the visitor came via the range's landing page or the
     // shop filtered to it, since the dropdown still links to the latter.
     const current=activeCategory===range.name||pathname===`/category/${range.slug}`||range.children.some(child=>child.to===pathname);
     return <div key={range.slug} className={`nav-range${open?' open':''}${current?' current':''}`}>
      <Link to={`/category/${range.slug}`} onClick={leave}
            aria-current={current?'page':undefined}>{range.name}</Link>
      {range.children.length>0&&<>
       {/* Drawer-only control: the range name stays a link, this opens its subcategories.
           Desktop hides it and keeps the hover dropdown. */}
       <button className="nav-range-toggle" type="button" aria-expanded={open}
               aria-label={`${open?'Hide':'Show'} ${range.name} subcategories`}
               onClick={()=>setOpenRange(current=>current===range.slug?'':range.slug)}>
        <CaretDown size={14} weight="bold"/>
       </button>
       <div className="nav-submenu">
        {range.children.map(child=>child.children.length
         // A brand that holds materials opens them beside itself; its own link
         // still works and lists the whole brand.
         ? <div className="nav-subrange" key={child.to}>
            <Link onClick={leave} to={child.to}>{child.name}<CaretRight size={12} weight="bold" aria-hidden="true"/></Link>
            <div className="nav-subsubmenu">
             {child.children.map(item=>
              <Link key={item.to} onClick={leave} to={item.to}>{item.name}</Link>)}
            </div>
           </div>
         : <Link key={child.to} onClick={leave} to={child.to}>{child.name}</Link>)}
       </div>
      </>}
     </div>;
    })}
    {/* Not product ranges, so they sit apart on the right and stay out of the admin's categories. */}
    {utilityMenu.map(item=>{
     const open=openRange===item.name;
     const current=activeUtility===item.name;
     // A caret over an empty panel is a promise of nothing, so an entry with
     // no children renders as the plain link it is.
     const hasChildren=item.children.length>0;
     return <div key={item.name} className={`nav-range nav-utility${hasChildren?'':' nav-utility-plain'}${open?' open':''}${current?' current':''}`}>
      <Link to={item.to} onClick={leave} aria-current={current?'page':undefined}>{item.name}</Link>
      {hasChildren&&<>
       <button className="nav-range-toggle" type="button" aria-expanded={open}
               aria-label={`${open?'Hide':'Show'} ${item.name} links`}
               onClick={()=>setOpenRange(current=>current===item.name?'':item.name)}>
        <CaretDown size={14} weight="bold"/>
       </button>
       <div className="nav-submenu">
        {item.children.map(child=><Link key={child.to} to={child.to} onClick={leave}>{child.label}</Link>)}
       </div>
      </>}
     </div>;
    })}
   </nav>
  </div>
 </header>;
}

function Footer(){
 // Written in the admin under Settings → Store details. The fallbacks are the
 // words that used to be in this template, so the footer never renders empty.
 const details=useStoreDetails();
 const tagline=details?.footer_tagline||'';
 const locations=useLocations();
 
 const payment=details?.footer_payment_note||'';

 const lines=(text:string)=>text.split('\n').map((line,index)=><span key={index}>{index>0&&<br/>}{line}</span>);
 return <footer className="site-footer">
  <div className="footer-inner">
   <div className="footer-brand">
    <Link className="wordmark" to="/" aria-label="3D Evolution, home"><img src="/3d-evolution-logo.png" alt="3D Evolution" width="830" height="252"/></Link>
    <p>{lines(tagline)}</p>
   </div>
   <div className="footer-note">
    <h3><Link to="/location">Location</Link></h3>
    {details?.store_address&&<div><address>{lines(details.store_address)}</address>{details.contact_phone&&<a href={`tel:${details.contact_phone.replace(/[^+\d]/g,'')}`}>{details.contact_phone}</a>}{details.contact_email&&<a href={`mailto:${details.contact_email}`}>{details.contact_email}</a>}</div>}
    {locations.map(location=><div key={location.id}><strong>{location.name}</strong>{locationAddress(location)&&<address>{locationAddress(location)}</address>}{location.contact_phone&&<a href={`tel:${location.contact_phone.replace(/[^+\d]/g,'')}`}>{location.contact_phone}</a>}{location.contact_email&&<a href={`mailto:${location.contact_email}`}>{location.contact_email}</a>}</div>)}
    <p>{lines(payment)}</p>
   </div>
  </div>
  <div className="footer-base">
   <small>© {new Date().getFullYear()}, {STORE}</small>
   <small><Link to="/policies/privacy-policy">Privacy policy</Link> · <Link to="/policies/terms">Terms</Link> · <Link to="/policies/shipping">Shipping</Link> · <Link to="/policies/returns">Returns</Link></small>
   <small>Designed and developed by <a href="https://wynstack.com" target="_blank" rel="noreferrer">Wynstack</a></small>
  </div>
 </footer>;
}

/** A storefront filter with its menu anchored below the field at every width. */
function ShopFilter({label,value,options,onChange,isOpen,onToggle}:{label:string;value:string;options:[string,string][];onChange:(value:string)=>void;isOpen:boolean;onToggle:()=>void}){
 const selected=options.find(([key])=>key===value)?.[1]||options[0][1];
 return <details className="shop-filter" open={isOpen}>
  <summary aria-label={label} onClick={event=>{event.preventDefault();onToggle()}}>{selected}<CaretDown size={14} aria-hidden="true"/></summary>
  <div className="shop-filter-menu" role="group" aria-label={label}>
   {options.map(([key,name])=><button key={key} type="button" className={key===value?'selected':''}
    aria-current={key===value?'true':undefined}
    onClick={()=>onChange(key)}>{name}</button>)}
  </div>
 </details>;
}

/** Catalogue browsing: search, category, brand and price, all reflected in the URL. */
function Shop({products}:{products:Product[]}){
 const [params,setParams]=useSearchParams();
 const [openFilter,setOpenFilter]=useState<'price'|'sort'|null>(null);
 useEffect(()=>{
  if(!openFilter)return;
  const closeOutside=(event:PointerEvent)=>{if(!(event.target as Element).closest('.shop-filter'))setOpenFilter(null)};
  const closeEscape=(event:KeyboardEvent)=>{if(event.key==='Escape')setOpenFilter(null)};
  document.addEventListener('pointerdown',closeOutside);
  document.addEventListener('keydown',closeEscape);
  return()=>{document.removeEventListener('pointerdown',closeOutside);document.removeEventListener('keydown',closeEscape)};
 },[openFilter]);
 const category=params.get('category')||'';
 const brand=params.get('brand')||'';
 // "TinkerX PLA" and "TinkerX PLA Matte" are separate menu entries, and the
 // first is a prefix of the second, so family matching makes PLA swallow every
 // Matte spool. A menu entry with nothing nested under it asks for its brand
 // exactly; a link written by hand keeps claiming the family.
 const exactBrand=params.get('exact')==='1';
 // Where a home page row's "View all" lands. The row shows the first eight of
 // its products; this shows the rest of the same set, under the same title,
 // rather than a category that only approximates it.
 const shelfKey=params.get('shelf')||'';
 const shelf=isShelfKey(shelfKey)?SHELVES[shelfKey]:null;
 usePageTitle(`${shelf?.title||[brand,category].filter(Boolean).join(' ')||'All products'} | 3D Evolution`);
 const query=(params.get('q')||'').toLowerCase();
 const sort=params.get('sort')||'featured';
 const maxPrice=Number(params.get('max')||0);
 const requestedPage=Math.max(1,Number(params.get('page'))||1);

 const visible=useMemo(()=>{
  let list=products.filter(product=>
   (!shelf||shelf.match(product))&&
   (!category||product.category===category)&&
   // "TinkerX" has to bring back every TinkerX material, while "TinkerX PLA"
   // from the nav still narrows to just that one.
   (!brand||(exactBrand?product.brand===brand:matchesBrandName(brand,product.brand)))&&
   (!maxPrice||product.price<=maxPrice)&&
   (!query||`${product.name} ${product.brand} ${product.category} ${product.tags.join(' ')}`.toLowerCase().includes(query)));
  if(sort==='low')list=[...list].sort((a,b)=>a.price-b.price);
  if(sort==='high')list=[...list].sort((a,b)=>b.price-a.price);
  if(sort==='name')list=[...list].sort((a,b)=>a.name.localeCompare(b.name));
  // One tile per product: a family of colourways is one thing on the shelf,
  // and its colours are chosen on the product page.
  // A sold-out product is still worth showing, but not first.
  return [...list].sort((a,b)=>Number(b.in_stock)-Number(a.in_stock));
 },[products,shelf,category,brand,exactBrand,query,sort,maxPrice]);
 const pageCount=Math.max(1,Math.ceil(visible.length/24));
 const page=Math.min(requestedPage,pageCount);
 const pageProducts=visible.slice((page-1)*24,page*24);

 function set(key:string,value:string){
  setOpenFilter(null);
  const next=new URLSearchParams(params);
  if(value)next.set(key,value); else next.delete(key);
  next.delete('page');
  setParams(next,{replace:true});
 }
 function goToPage(nextPage:number){
  const next=new URLSearchParams(params);
  if(nextPage===1)next.delete('page');else next.set('page',String(nextPage));
  setParams(next);
  window.scrollTo({top:0,behavior:'smooth'});
 }

 return <main className="page-wrap shop-page">
  <p className="breadcrumb"><Link to="/">Home</Link> / {shelf?.title||category||brand||(query?`“${params.get('q')}”`:'All products')}</p>
  <div className="shop-head">
   <h1>{shelf?.title||category||brand||(query?`Results for “${params.get('q')}”`:'All products')}</h1>
   <span className="shop-count">{visible.length} {visible.length===1?'product':'products'}</span>
  </div>

  <div className="shop-filters">
   <ShopFilter label="Maximum price" value={String(maxPrice||'')} isOpen={openFilter==='price'} onToggle={()=>setOpenFilter(current=>current==='price'?null:'price')} options={[
    ['','Any price'],['2000','Under ₹2,000'],['10000','Under ₹10,000'],['50000','Under ₹50,000'],['100000','Under ₹1,00,000'],
   ]} onChange={value=>set('max',value)}/>
   <ShopFilter label="Sort by" value={sort} isOpen={openFilter==='sort'} onToggle={()=>setOpenFilter(current=>current==='sort'?null:'sort')} options={[
    ['featured','Featured'],['low','Price, low to high'],['high','Price, high to low'],['name','Name A–Z'],
   ]} onChange={value=>set('sort',value)}/>
   {/* maxPrice is a Number, so a bare && would render a literal 0 when unset */}
   {Boolean(category||brand||query||maxPrice)&&<button className="text-link" onClick={()=>setParams({},{replace:true})}>Clear all</button>}
  </div>

  {visible.length
   ? <><div className="product-grid">{pageProducts.map(product=><ProductCard key={product.id} product={product}/>)}</div>
      {pageCount>1&&<nav className="shop-pagination" aria-label="Product pages">
       <button type="button" disabled={page===1} onClick={()=>goToPage(page-1)}>Previous</button>
       <span>Page {page} of {pageCount}</span>
       <button type="button" disabled={page===pageCount} onClick={()=>goToPage(page+1)}>Next</button>
      </nav>}</>
   : <div className="empty-state"><h2>Nothing matches those filters.</h2><p>Try a wider price range or another category.</p>
      <button className="button" onClick={()=>setParams({},{replace:true})}>Clear filters</button></div>}
 </main>;
}

/** Keyed by the URL so a new product starts with its own selection. The
 *  colourway is part of that key: a shelf tile links to one colour, and two
 *  tiles of the same product must not reuse each other's selection. */
function DetailRoute(props:{products:Product[];onAdd:(line:BagLine)=>void}){
 const {id}=useParams();
 const [params]=useSearchParams();
 const wanted=params.get('variant')||'';
 return <Detail key={`${id}:${wanted}`} id={id} wanted={wanted} {...props}/>;
}

function Detail({id,wanted,products,onAdd}:{id?:string;wanted?:string;products:Product[];onAdd:(line:BagLine)=>void}){
 const product=products.find(item=>item.id===id);
 usePageTitle(product?`${product.name} | 3D Evolution`:undefined);
 const [axes,setAxes]=useState<Axes|null>(null);
 const [quantity,setQuantity]=useState(1);
 const [shot,setShot]=useState('');
 const [zoom,setZoom]=useState(false);
 // Holds the button in its confirmed state long enough to read, then releases it.
 const [added,setAdded]=useState(false);
 useEffect(()=>{
  if(!added)return;
  const timer=window.setTimeout(()=>setAdded(false),1800);
  return ()=>window.clearTimeout(timer);
 },[added]);
 if(!product)return <main className="page-wrap"><div className="empty-state"><h1>We could not find that product.</h1>
  <Link className="button" to="/shop">Back to all products</Link></div></main>;

 // The opening selection is derived, not stored, so a product that loads after
 // first paint still lands on a buyable variant without an effect to sync it.
 // A tile on the shelf names the colourway it stood for, so the page opens on
 // it rather than on whatever the product's first variant happens to be. An
 // unknown or stale sku falls back to the usual opening selection.
 const asked=wanted?product.options.find(option=>option.id===wanted):undefined;
 const chosen=axes||(asked?{one:asked.option_one,two:asked.option_two}:openingAxes(product));
 const {hasChoice}=readAxes(product);
 const selected=variantFor(product,chosen);
 // The strip belongs to the colour on show, not to the product: one product
 // now carries a whole family, and listing every colourway turned the page
 // into a wall of spools that said nothing about the one being bought.
 // A product with no colourways keeps its own gallery.
 const gallery=[...new Set((selected?.gallery?.length
   ? selected.gallery
   : [product.image,...product.gallery]).filter(Boolean))];
 // A thumbnail the customer picked wins, but only while it belongs to the
 // colour on show — choosing a new colour clears it.
 const shown=(shot&&gallery.includes(shot))?shot:(gallery[0]||'');
 const shownAlt=selected?.option_two?`${product.name} in ${selected.option_two}`:product.name;
 // The chosen shot and the lightbox share one index, so paging in one moves the other.
 const current=Math.max(0,gallery.indexOf(shown));
 const price=selected?selected.price:product.price;
 // Colours live on sibling products rather than on this one.
 const siblings=colourSiblings(product,products);
 const thisColour=siblings.find(item=>item.current);

 return <main className="page-wrap detail-page">
  <p className="breadcrumb">
   <Link to="/">Home</Link> / <Link to={`/shop?category=${encodeURIComponent(product.category)}`}>{product.category}</Link> / {product.name}
  </p>
  <div className="detail-layout">
   <div className="detail-gallery">
    <button className="detail-photo-button" onClick={()=>setZoom(true)} aria-label={`Zoom into ${product.name}`}>
     {/* the picture changes with the colour, so the alt text has to say which */}
     <img className="detail-photo" src={gallery[current]} alt={shownAlt}/>
     <span className="detail-zoom-badge"><MagnifyingGlassPlus size={16}/></span>
    </button>
    {/* Uncapped: every thumbnail is now a colourway, so trimming the strip
        would hide colours and leave the chosen one with nothing highlighted. */}
    {gallery.length>1&&<div className="detail-thumbs">
     {gallery.map(src=>
      <button key={src} className={gallery[current]===src?'active':''} onClick={()=>setShot(src)} aria-label="Show photo">
       <img src={src} alt="" loading="lazy"/>
      </button>)}
    </div>}
   </div>
   {zoom&&<Lightbox
    images={gallery}
    index={current}
    alt={shownAlt}
    onIndex={next=>setShot(gallery[next])}
    onClose={()=>setZoom(false)}/>}

   <div className="detail-info">
    {product.brand&&<p className="eyebrow">{product.brand}</p>}
    <h1>{product.name}</h1>
    <p className="detail-price">
     <strong>{formatPrice(price)}</strong>
     {product.compare_at&&product.compare_at>price&&<s>{formatPrice(product.compare_at)}</s>}
    </p>
    {product.is_reserve?<p className="detail-preorder detail-reserve">Reserve</p>
     :product.is_preorder&&<p className="detail-preorder">Pre-order</p>}
    {/* A reserved product is ordered ahead of the stock, so saying "In stock"
        would overstate what is on the shelf. It says what it is instead. */}
    <p className={`detail-stock${product.in_stock?'':' out'}`}>{product.is_reserve?'Available to reserve':product.in_stock?'In stock':'Sold out'}</p>

    {/* Every colour in the family, each its own product. Picking one opens
        that product, so the row reads like a colour choice even though the
        colours are not variants of this record. */}
    {siblings.length>1&&<div className="variant-picker">
     <div className="variant-axis">
      <span className="variant-label">Colour{thisColour&&<em>{thisColour.colour}</em>}</span>
      <div className="variant-values as-swatches" role="list" aria-label="Colour">
       {siblings.map(item=>item.current
        ? <span key={item.slug} role="listitem" aria-current="true" aria-label={`Colour ${item.colour}`}
                title={item.colour} className="variant-value active"
                style={{['--swatch' as string]:item.hex||'#d9d9d9'}}><span className="variant-swatch"/></span>
        : <Link key={item.slug} role="listitem" to={`/product/${item.slug}`} title={item.colour}
                aria-label={`Colour ${item.colour}`}
                className={`variant-value${item.in_stock?'':' out'}`}
                style={{['--swatch' as string]:item.hex||'#d9d9d9'}}><span className="variant-swatch"/></Link>)}
      </div>
     </div>
    </div>}
    {hasChoice&&<VariantPicker product={product} axes={chosen} hideColour={siblings.length>1}
      onChange={next=>{setAxes(next);setShot('')}}/>}

    <div className="detail-buy">
     {/* Ten is the ceiling the order API enforces per product and option. */}
     <div className="quantity-stepper">
      <button type="button" aria-label="One fewer" disabled={quantity<=1}
              onClick={()=>setQuantity(q=>Math.max(1,q-1))}><Minus size={15}/></button>
      <span aria-live="polite">{quantity}</span>
      <button type="button" aria-label="One more" disabled={quantity>=10}
              onClick={()=>setQuantity(q=>Math.min(10,q+1))}><Plus size={15}/></button>
     </div>

     <button className={`button detail-add${added?' is-added':''}`} disabled={!product.in_stock||!selected||!selected.in_stock}
            onClick={()=>{if(!selected)return;onAdd({productId:product.id,option:selected.id,quantity});setAdded(true)}}>
     <span className="detail-add-label">
      {product.in_stock?(selected?.in_stock?(product.is_reserve?'Reserve this item':'Add to bag'):(selected?'Sold out':'Choose an option')):'Sold out'}
     </span>
     {/* The live region is the toast, so this confirmation is decorative only. */}
     <span className="detail-add-done" aria-hidden="true"><Check size={19} weight="bold"/> Added</span>
     </button>
    </div>

    {product.description&&<div className="detail-description"><h2>About this product</h2><p>{product.description}</p></div>}
    <dl className="detail-facts">
     <div><dt>Category</dt><dd>{product.category}</dd></div>
     {product.brand&&<div><dt>Brand</dt><dd>{product.brand}</dd></div>}
     {selected&&<div><dt>SKU</dt><dd>{selected.sku}</dd></div>}
    </dl>
   </div>
  </div>
 </main>;
}

/** Send this bag to someone.
 *
 *  Uses the device share sheet where there is one — phones, mostly — and falls
 *  back to copying the link, which is what a desktop browser can actually do.
 *  The link carries the lines only; prices are read from the catalogue when it
 *  is opened, so a shared bag cannot quote a price that has since moved. */
function ShareBag({bag}:{bag:BagLine[]}){
 const [said,setSaid]=useState('');
 const [shown,setShown]=useState(false);
 useEffect(()=>{
  if(!said)return;
  const timer=window.setTimeout(()=>setSaid(''),2600);
  return ()=>window.clearTimeout(timer);
 },[said]);
 if(!bag.length)return null;
 const url=`${window.location.origin}/bag?items=${encodeBag(bag)}`;
 async function share(){
  const data={title:`${STORE} bag`,text:'Here is my bag at 3D Evolution.',url};
  if(navigator.share){
   try{await navigator.share(data);return}
   catch(error){
    // Dismissing the share sheet is a decision, not a failure.
    if((error as Error)?.name==='AbortError')return;
    // Anything else falls through to copying rather than dead-ending.
   }
  }
  try{
   await navigator.clipboard.writeText(url);
   setSaid('Link copied');
  }catch{
   // Clipboard access can be refused outright. Show the link so it can still
   // be copied by hand instead of leaving the customer with nothing.
   setShown(true);
  }
 }
 return <div className="bag-share">
  <button type="button" className="bag-share-button" onClick={()=>void share()}>
   <ShareNetwork size={16}/> Share bag
  </button>
  <span className="bag-share-said" role="status" aria-live="polite">{said}</span>
  {shown&&<input className="bag-share-link" readOnly value={url} aria-label="Link to this bag"
                 onFocus={event=>event.currentTarget.select()}/>}
 </div>;
}

function Bag({products,bag,onChange}:{products:Product[];bag:BagLine[];onChange:(bag:BagLine[])=>void}){
 // A shared bag arrives as ?items=... It is folded into whatever is here
 // rather than replacing it, so opening a friend's link never throws away
 // what you had already chosen. The parameter is dropped once it is read, so
 // a reload does not add the same lines twice.
 const [params,setParams]=useSearchParams();
 const shared=params.get('items')||'';
 useEffect(()=>{
  if(!shared)return;
  const incoming=decodeBag(shared);
  if(incoming.length)onChange(mergeBags(bag,incoming));
  const next=new URLSearchParams(params);
  next.delete('items');
  setParams(next,{replace:true});
  // bag is deliberately not a dependency: this runs once per shared link.
  // eslint-disable-next-line react-hooks/exhaustive-deps
 },[shared]);
 // The quote is stored with the bag it was worked out for. Changing a quantity
 // after checking makes the figure stale, so it is compared during render rather
 // than cleared from an effect: there is no frame where an old price is shown
 // against a new bag.
 const signature=bag.map(line=>`${line.productId}:${line.option}:${line.quantity}`).join('|');
 const [priced,setPriced]=useState<{signature:string;quote:Quote}|null>(null);
 const quote=priced?.signature===signature?priced.quote:null;
 const lines=bag.map(line=>({line,product:products.find(item=>item.id===line.productId)}))
                .filter((entry):entry is {line:BagLine;product:Product}=>Boolean(entry.product));
 const total=lines.reduce((sum,{line,product})=>{
  const option=product.options.find(item=>item.id===line.option);
  return sum+(option?option.price:product.price)*line.quantity;
 },0);

 function setQuantity(target:BagLine,quantity:number){
  onChange(quantity<1
   ? bag.filter(line=>!(line.productId===target.productId&&line.option===target.option))
   : bag.map(line=>line.productId===target.productId&&line.option===target.option?{...line,quantity}:line));
 }

 if(!lines.length)return <main className="page-wrap"><div className="empty-state">
  <PrintCube/><h1>Your bag is empty.</h1>
  <p>Printers, filament and resin are a click away.</p>
  <Link className="button" to="/shop">Browse the shop <ArrowRight size={17}/></Link>
 </div></main>;

 const count=lines.reduce((sum,{line})=>sum+line.quantity,0);

 return <main className="page-wrap bag-page">
  <header className="bag-head">
   <div>
    <h1>Your bag</h1>
    <p>{count} {count===1?'item':'items'}</p>
   </div>
   <ShareBag bag={bag}/>
  </header>
  <div className="bag-grid">
   <section className="bag-lines" aria-label="Items in your bag">
    {lines.map(({line,product},position)=>{
     const option=product.options.find(item=>item.id===line.option);
     const unit=option?option.price:product.price;
     return <article
      key={`${line.productId}-${line.option}`}
      className="bag-line reveal"
      style={{'--stagger':`${Math.min(position,6)*55}ms`} as React.CSSProperties}>
      {/* The colourway in the bag, not the product's cover shot. One product
          now carries a whole family, so every line showed the same spool and a
          bag of four colours looked like four of the same thing. */}
      <Link className="bag-line-photo" to={`/product/${product.id}`}>
       <img src={option?.image||product.image} alt="" width="96" height="96" loading="lazy"/>
      </Link>
      <div className="bag-line-info">
       {product.brand&&<span className="bag-line-brand">{product.brand}</span>}
       <Link to={`/product/${product.id}`}>{product.name}</Link>
       {option&&option.label!==product.name&&<small className="bag-line-option">
        {option.color_hex&&<i className="bag-line-swatch" style={{background:option.color_hex}} aria-hidden="true"/>}
        {option.label}
       </small>}
       <span className="bag-line-unit">{formatPrice(unit)} each</span>
      </div>
      <div className="bag-line-controls">
       <div className="bag-line-quantity">
        <button aria-label="Reduce quantity" onClick={()=>setQuantity(line,line.quantity-1)}><Minus size={14}/></button>
        {/* Keyed like the header badge, so the figure pops on every change. */}
        <span key={line.quantity}>{line.quantity}</span>
        <button aria-label="Increase quantity" onClick={()=>setQuantity(line,line.quantity+1)}><Plus size={14}/></button>
       </div>
       <strong className="bag-line-total" key={unit*line.quantity}>{formatPrice(unit*line.quantity)}</strong>
      </div>
      <button className="bag-line-remove" onClick={()=>setQuantity(line,0)} aria-label={`Remove ${product.name}`}><X size={15}/></button>
     </article>;
    })}
   </section>

   <aside className="bag-summary" aria-label="Order summary">
    <h2>Order summary</h2>
    <p className="bag-row"><span>Subtotal</span><span>{formatPrice(total)}</span></p>
    {/* Until a PIN is checked there is no honest figure to show: delivery is
        priced by the destination, which the bag does not know yet. */}
    {quote
     ? <p className="bag-row"><span>Shipping</span><span>{quote.shipping_paise===0?'Free':formatPrice(quote.shipping_paise/100)}</span></p>
     : <p className="bag-row muted"><span>Shipping</span><span>Calculated at checkout</span></p>}
    <DeliveryEstimate bag={bag} onQuote={next=>setPriced(next?{signature,quote:next}:null)}/>
    <p className="bag-total"><span>Total</span><strong>{formatPrice((quote?quote.total_paise/100:total))}</strong></p>
    <Link className="button bag-checkout" to="/checkout">Checkout <ArrowRight size={17}/></Link>
    <Link className="bag-continue" to="/shop">Continue shopping</Link>
    <ul className="bag-trust">
     <li><Check size={14}/> UPI, card and net banking via Razorpay</li>
     <li><Check size={14}/> Pay later by bank transfer or UPI</li>
     <li><Check size={14}/> Tracked dispatch from our own warehouse</li>
    </ul>
   </aside>
  </div>

  {/* Mobile only: the summary sits below a long list of items, so the CTA is
      pinned instead. The one inside the summary is hidden at this width so the
      page never shows two identical Checkout buttons. */}
  <div className="bag-sticky">
   <div className="bag-sticky-total">
    <span>Total</span>
    <strong>{formatPrice(total)}</strong>
   </div>
   <Link className="button bag-sticky-checkout" to="/checkout">Checkout <ArrowRight size={17}/></Link>
  </div>
 </main>;
}

function NotFound(){
 usePageTitle('Page not found | 3D Evolution');
 return <main className="page-wrap">
  <PageHero image={18296466} alt="A 3D printer part-way through a print, lit in red"
            eyebrow="404" title="That page does not exist."
            kicker="The link may be old, or the page may have moved. Everything we stock is still in the shop." short/>
  <div className="empty-state tight">
   <Link className="button" to="/">Back to the shop</Link>
  </div>
 </main>;
}

export default function App(){
 const [products,setProducts]=useState<Product[]>([]);
 const [bag,setBag]=useState<BagLine[]>(loadBag);
 // One session check for the whole app; the header and checkout share it.
 const accountState=useAccount();
 const [loading,setLoading]=useState(true);
 const [error,setError]=useState('');
 const [notice,setNotice]=useState('');

 const fetchCatalogue=useCallback((signal?:AbortSignal)=>
  getProducts()
   .then(list=>{if(!signal?.aborted){setProducts(list);setError('')}})
   .catch((e:Error)=>{if(!signal?.aborted&&e.name!=='AbortError')setError(e.message)})
   .finally(()=>{if(!signal?.aborted)setLoading(false)}),[]);
 useEffect(()=>{
  const controller=new AbortController();
  void fetchCatalogue(controller.signal);
  return ()=>controller.abort();
 },[fetchCatalogue]);
 // Staff saved something in another tab. localStorage fires this across tabs,
 // so a storefront left open picks the change up instead of showing what it
 // loaded before the edit.
 useEffect(()=>{
  const onBump=(event:StorageEvent)=>{if(event.key===PUBLIC_STAMP_KEY)void fetchCatalogue()};
  window.addEventListener('storage',onBump);
  return ()=>window.removeEventListener('storage',onBump);
 },[fetchCatalogue]);
 function retry(){setLoading(true);setError('');void fetchCatalogue()}
 useEffect(()=>{saveBag(bag)},[bag]);
 // Sections fade up as they come into view; re-scan when the route or the catalogue changes.
 const {pathname}=useLocation();
 useScrollReveal([pathname,products.length,bag.length]);

 // Drop anything whose product or option has left the catalogue.
 const validBag=useMemo(()=>bag.filter(line=>{
  const product=products.find(item=>item.id===line.productId);
  return !products.length||(product&&product.options.some(option=>option.id===line.option));
 }),[bag,products]);

 const add=useCallback((line:BagLine)=>{
  setBag(current=>{
   const existing=current.find(item=>item.productId===line.productId&&item.option===line.option);
   return existing
    ? current.map(item=>item===existing?{...item,quantity:Math.min(10,item.quantity+line.quantity)}:item)
    : [...current,line];
  });
  setNotice('Added to your bag');
  window.setTimeout(()=>setNotice(''),2600);
 },[]);

 return <AccountProvider value={accountState}>
  <AddToBagProvider value={add}>
  <a className="skip-link" href="#content">Skip to content</a>
  <ScrollReset/>
  {pathname!=='/signin'&&<FestivalPopup/>}
  {pathname!=='/signin'&&<OfferStrip/>}
  <Header count={validBag.reduce((total,line)=>total+line.quantity,0)} products={products}/>
  <div id="content">
   {pathname!=='/signin'&&loading&&!products.length
    ? <StorefrontSkeleton pathname={pathname}/>
    : pathname!=='/signin'&&error&&!products.length
     ? <div className="empty-state" role="alert"><h1>We couldn’t load the shop.</h1><p>{error}</p>
        <button className="button" onClick={retry}>Try again</button></div>
     : <Routes>
        <Route path="/" element={<Home products={products}/>}/>
        <Route path="/shop" element={<Shop products={products}/>}/>
        <Route path="/product/:id" element={<DetailRoute products={products} onAdd={add}/>}/>
        <Route path="/bag" element={<Bag products={products} bag={validBag} onChange={setBag}/>}/>
        <Route path="/checkout/*" element={<Checkout products={products} bag={validBag} onPlaced={()=>setBag([])}/>}/>
        <Route path="/signin" element={<SignIn/>}/>
        <Route path="/account" element={<Account/>}/>
        <Route path="/policies/:slug" element={<PolicyPage/>}/>
        {/* Written in the admin like the service pages, not in this file. */}
        <Route path="/about" element={<ServicePage/>}/>
        <Route path="/location" element={<LocationPage/>}/>
        <Route path="/contact" element={<ContactPage/>}/>
        <Route path="/blog" element={<BlogPage/>}/>
        <Route path="/blog/:slug" element={<BlogPostPage/>}/>
        <Route path="/services/:slug" element={<ServicePage/>}/>
        <Route path="/support/:slug" element={<ServicePage/>}/>
        {/* The admin publishes category landing pages at this path and links to them,
            so the storefront has to answer it. */}
        <Route path="/category/:slug" element={<CategoryLanding products={products}/>}/>
        <Route path="*" element={<NotFound/>}/>
       </Routes>}
  </div>
  <Footer/>
  {/* Outside the routes: the way to ask a question belongs on every page. */}
  <WhatsAppButton/>
  <div className={`toast${notice?' visible':''}`} role="status">
   {notice&&<><Check size={18}/>{notice}<Link to="/bag">View bag</Link></>}
  </div>
 </AddToBagProvider>
 </AccountProvider>;
}
