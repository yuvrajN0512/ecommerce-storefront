import {useMemo,useState,type CSSProperties} from 'react';
import {Link} from 'react-router-dom';
import {ArrowRight} from '@phosphor-icons/react';
import type {Product} from '../types/catalog';
import {ProductCard} from './ProductCard';
import {HeroBanner} from './HeroBanner';
import {PromoSlot} from './PromoBanner';
import {usePromoBanners} from '../hooks/usePromoBanners';
import {useCategories} from '../hooks/useCategories';
import {categoryProducts} from '../services/categories';
import {ServiceSection,NumbersBand} from './HomeSections';
import {CATEGORY_IMAGES,CATEGORY_TINTS} from '../catalogue';
import {BRANDS,brandLogo,brandTint,isBrand} from '../brands';

/** The price cap for the "Printers under ..." shelf. Stated once: it was written
 *  into the filter and again into the heading, so changing one would have left
 *  the other advertising a different price. */
const AFFORDABLE_CAP=50000;
const AFFORDABLE_LABEL=new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:0}).format(AFFORDABLE_CAP);

const PROMISES=[
 {title:'Genuine stock',body:'Every printer, resin and filament comes from the authorised distributor.'},
 {title:'Shipped across India',body:'Dispatched from our own warehouse with tracking on every order.'},
 {title:'Help from makers',body:'Our team prints daily. Ask us what suits the job before you buy.'},
 {title:'Pay your way',body:'UPI, card and net banking through Razorpay, or cash on delivery.'},
];

const FAQ=[
 {q:'Which printer should I start with?',a:'For a first machine, an A1 mini or a Kobra sized to your desk prints reliably with very little setup. Tell us what you want to make and we will point you at the right one.'},
 {q:'Do you stock filament for my printer?',a:'TinkerX PLA, PETG, ABS and TPU fit every open-material printer we sell, and we carry Elegoo and JAMG HE alongside them.'},
 {q:'What happens if something arrives faulty?',a:'Tell us within the return window with a photo and we will arrange a replacement or a refund through the same payment method.'},
];

export function Home({products}:{products:Product[]}){
 const promos=usePromoBanners();
 const categories=useCategories();
 const shelves=useMemo(()=>{
  const inStock=products.filter(p=>p.in_stock);
  const byCategory=(name:string)=>inStock.filter(p=>p.category===name);
  return {
   // The owner's pick for "Browse our latest products". With nothing ticked it
   // falls back to the first eight in stock, which is what the shelf always was,
   // so the row is never empty on a store that has not chosen any.
   latest:(inStock.filter(p=>p.show_in_latest).length?inStock.filter(p=>p.show_in_latest):inStock).slice(0,8),
   hot:inStock.filter(p=>p.featured).slice(0,8),
   // Nothing to tick: a printer priced at or under the cap appears here as soon
   // as it is in stock. The categories are matched by name rather than a fixed
   // list of two, so a printer range added in the admin later qualifies without
   // an edit here.
   affordable:inStock.filter(p=>p.category.toLowerCase().includes('printer')&&p.price<=AFFORDABLE_CAP).slice(0,8),
   filament:byCategory('Filament').slice(0,8),
   // A brand is shown with one of its own products, never a stock photo.
   brandCounts:BRANDS.map(name=>({name,count:products.filter(p=>isBrand(name,p.brand)).length}))
    .filter(entry=>entry.count>0),
  };
 },[products]);

 /** The "Shop by category" tiles, straight from the admin.
  *
  *  These used to come from the `CATEGORIES` constant in catalogue.ts, so a
  *  category added, renamed or hidden in the admin changed nothing here. They
  *  are the active categories now, in the admin's own display order, and every
  *  tile opens that category's landing page — which is admin-managed too, and
  *  says so plainly when nothing has been assigned to it yet.
  *
  *  Artwork falls back the way it always did: the admin's own image first, then
  *  a local override, then a photograph of something in the category. */
 const categoryTiles=useMemo(()=>categories.map(category=>{
  const inRange=categoryProducts(category,products);
  const image=category.image_url||CATEGORY_IMAGES[category.name]
   ||(inRange.find(item=>item.in_stock&&item.image)||inRange[0])?.image||'';
  return {name:category.name,slug:category.slug,count:inRange.length,image};
 }),[categories,products]);

 return <main>
  {/* the banner carries artwork only, so the page heading lives here for search and screen readers */}
  <h1 className="sr-only">3D Evolution — 3D printers, resin, filament and maker supplies in India</h1>
  <HeroBanner/>


  <section className="band reveal">
   <div className="section-head">
    <h2>Shop by category</h2>
    <Link className="section-button" to="/shop">All products <ArrowRight size={15}/></Link>
   </div>
   <div className="range-grid">
    {categoryTiles.map(entry=>
     <Link key={entry.slug} className="range-tile" to={`/category/${entry.slug}`}
      style={CATEGORY_TINTS[entry.name]
       ? {'--tint':CATEGORY_TINTS[entry.name].ink,'--tint-wash':CATEGORY_TINTS[entry.name].wash} as CSSProperties
       : undefined}>
      {/* The circle is always drawn. A category the owner has just added has no
          artwork and may have no products to borrow a photograph from, and
          without this its tile collapsed to bare floating text that broke the
          row. Initials hold the shape until an image is set in the admin. */}
      <span className="tile-photo">
       {entry.image
        ? <img src={entry.image} alt="" loading="lazy"/>
        : <span className="tile-initial" aria-hidden="true">{initials(entry.name)}</span>}
      </span>
      <span className="tile-text">
       <span className="range-name">{entry.name}</span>
      </span>
     </Link>)}
   </div>
  </section>

  <PromoSlot slot="categories" promos={promos}/>

  <Shelf title="Browse our latest products" link="/shop" items={shelves.latest}/>

  <PromoSlot slot="latest" promos={promos}/>

  <Shelf title="Hot selling" link="/shop?category=3D+Printer" items={shelves.hot}/>

  <PromoSlot slot="hot" promos={promos}/>

  <section className="band reveal brand-band">
   <div className="section-head"><h2>Shop by brand</h2></div>
   <div className="maker-grid">
    {shelves.brandCounts.map(entry=>
     <Link key={entry.name} className="maker-tile" to={`/shop?brand=${encodeURIComponent(entry.name)}`}
      style={brandTint(entry.name) ? {'--tint':brandTint(entry.name)!.ink} as CSSProperties : undefined}>
      <BrandLogo name={entry.name}/>
     </Link>)}
   </div>
  </section>

  <PromoSlot slot="brands" promos={promos}/>

  {shelves.affordable.length>0&&<Shelf title={`Printers under ${AFFORDABLE_LABEL}`} link="/shop?category=3D+Printer" items={shelves.affordable}/>}

  <PromoSlot slot="affordable" promos={promos}/>

  <ServiceSection/>

  <PromoSlot slot="services" promos={promos}/>

  <section className="feature reveal">
   <div className="feature-copy">
    <p className="eyebrow">TinkerX</p>
    <h2>The widest range of premium filament.</h2>
    <p>PLA, PLA Matte, PETG, ABS and TPU, wound consistently and priced for people who print every week.</p>
    <Link className="button" to="/shop?brand=TinkerX">Shop TinkerX <ArrowRight size={17}/></Link>
   </div>
   {shelves.filament[0]&&<img className="feature-image" src={shelves.filament[0].image} alt="" loading="lazy"/>}
  </section>

  <PromoSlot slot="feature" promos={promos}/>

  <Shelf title="Filament shop" link="/shop?category=Filament" items={shelves.filament}/>

  <PromoSlot slot="filament" promos={promos}/>

  <NumbersBand products={shelves.latest.length?products.filter(p=>p.in_stock).length:0}
   brands={shelves.brandCounts.length} categories={categoryTiles.length}/>

  <PromoSlot slot="numbers" promos={promos}/>

  <section className="band promises reveal">
   <div className="section-head"><h2>Why buy from 3D Evolution</h2></div>
   <div className="promise-grid">
    {PROMISES.map(item=><article key={item.title}><h3>{item.title}</h3><p>{item.body}</p></article>)}
   </div>
  </section>

  <PromoSlot slot="promises" promos={promos}/>

  <section className="band faq reveal">
   <div className="section-head"><h2>Before you buy</h2></div>
   <div className="faq-list">
    {FAQ.map(item=><details key={item.q}><summary>{item.q}</summary><p>{item.a}</p></details>)}
   </div>
  </section>
 </main>;
}

/** Up to two initials for a category with no artwork yet. */
function initials(name:string):string{
 return name.split(/\s+/).filter(Boolean).slice(0,2).map(word=>word[0]).join('').toUpperCase();
}

function Shelf({title,link,items}:{title:string;link:string;items:Product[]}){
 if(!items.length)return null;
 return <section className="shelf reveal">
  <div className="section-head">
   <h2>{title}</h2>
   <Link className="section-button" to={link}>View all <ArrowRight size={15}/></Link>
  </div>
  <div className="product-grid">{items.map(product=><ProductCard key={product.id} product={product} compact/>)}</div>
 </section>;
}

/** The maker's own logo when we hold one, a typeset wordmark when we do not. */
function BrandLogo({name}:{name:string}){
 const [missing,setMissing]=useState(false);
 const file=brandLogo(name);
 if(!file||missing)return <span className="maker-word">{name}</span>;
 return <img className="maker-logo" src={file} alt={name} loading="lazy" onError={()=>setMissing(true)}/>;
}
