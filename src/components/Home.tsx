import {useMemo,useState,type CSSProperties} from 'react';
import {Link} from 'react-router-dom';
import {ArrowRight} from '@phosphor-icons/react';
import type {Product} from '../types/catalog';
import {ProductCard} from './ProductCard';
import {HeroBanner} from './HeroBanner';
import {PromoSlot} from './PromoBanner';
import {usePromoBanners} from '../hooks/usePromoBanners';
import {ServiceSection,NumbersBand} from './HomeSections';
import {formatPrice} from '../utils/money';
import {CATEGORIES,CATEGORY_IMAGES,CATEGORY_TINTS} from '../catalogue';
import {BRANDS,brandLogo,isBrand} from '../brands';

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
 const shelves=useMemo(()=>{
  const inStock=products.filter(p=>p.in_stock);
  const byCategory=(name:string)=>inStock.filter(p=>p.category===name);
  return {
   latest:inStock.slice(0,8),
   hot:inStock.filter(p=>p.featured).slice(0,8),
   affordable:inStock.filter(p=>['3D Printer','Resin Printer'].includes(p.category)&&p.price<=50000).slice(0,8),
   filament:byCategory('Filament').slice(0,8),
   // A range or brand is shown with one of its own products, never a stock photo.
   categoryCounts:CATEGORIES.map(name=>{
    const inRange=products.filter(p=>p.category===name);
    const picked=CATEGORY_IMAGES[name]||(inRange.find(p=>p.in_stock&&p.image)||inRange[0])?.image||'';
    return {name,count:inRange.length,image:picked};
   }).filter(entry=>entry.count>0),
   brandCounts:BRANDS.map(name=>({name,count:products.filter(p=>isBrand(name,p.brand)).length}))
    .filter(entry=>entry.count>0),
   cheapestPrinter:Math.min(...inStock.filter(p=>p.category==='3D Printer').map(p=>p.price),Infinity),
  };
 },[products]);

 return <main>
  {/* the banner carries artwork only, so the page heading lives here for search and screen readers */}
  <h1 className="sr-only">3D Evolution — 3D printers, resin, filament and maker supplies in India</h1>
  <HeroBanner/>

  {Number.isFinite(shelves.cheapestPrinter)&&
   <p className="hero-note">{products.filter(p=>p.in_stock).length} products in stock · printers from {formatPrice(shelves.cheapestPrinter)}</p>}

  <section className="band reveal">
   <div className="section-head">
    <h2>Shop by category</h2>
    <Link className="section-button" to="/shop">All products <ArrowRight size={15}/></Link>
   </div>
   <div className="range-grid">
    {shelves.categoryCounts.map(entry=>
     <Link key={entry.name} className="range-tile" to={`/shop?category=${encodeURIComponent(entry.name)}`}
      style={CATEGORY_TINTS[entry.name]
       ? {'--tint':CATEGORY_TINTS[entry.name].ink,'--tint-wash':CATEGORY_TINTS[entry.name].wash} as CSSProperties
       : undefined}>
      {entry.image&&<span className="tile-photo"><img src={entry.image} alt="" loading="lazy"/></span>}
      <span className="tile-text">
       <span className="range-name">{entry.name}</span>
       <span className="range-count">{entry.count} {entry.count===1?'product':'products'}</span>
      </span>
     </Link>)}
   </div>
  </section>

  <PromoSlot slot="categories" promos={promos}/>

  <Shelf title="Browse our latest products" link="/shop" items={shelves.latest}/>

  <PromoSlot slot="latest" promos={promos}/>

  <Shelf title="Hot selling" link="/shop?category=3D+Printer" items={shelves.hot}/>

  <PromoSlot slot="hot" promos={promos}/>

  <section className="band reveal">
   <div className="section-head"><h2>Shop by brand</h2></div>
   <div className="maker-grid">
    {shelves.brandCounts.map(entry=>
     <Link key={entry.name} className="maker-tile" to={`/shop?brand=${encodeURIComponent(entry.name)}`}>
      <BrandLogo name={entry.name}/>
      <small>{entry.count} products</small>
     </Link>)}
   </div>
  </section>

  <PromoSlot slot="brands" promos={promos}/>

  {shelves.affordable.length>0&&<Shelf title="Printers under ₹50,000" link="/shop?category=3D+Printer" items={shelves.affordable}/>}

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
   brands={shelves.brandCounts.length} categories={shelves.categoryCounts.length}/>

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
