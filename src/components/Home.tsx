import {useMemo,useState,type CSSProperties} from 'react';
import {Link} from 'react-router-dom';
import {ArrowRight} from '@phosphor-icons/react';
import type {Product} from '../types/catalog';
import {ProductCard} from './ProductCard';
import {HeroBanner} from './HeroBanner';
import {PromoSlot} from './PromoBanner';
import {usePromoBanners} from '../hooks/usePromoBanners';
import {useCategories} from '../hooks/useCategories';
import {useFaqs} from '../hooks/useFaqs';
import {useStoreDetails} from '../hooks/useStoreDetails';
import {categoryProducts} from '../services/categories';
import {CATEGORY_IMAGES,CATEGORY_TINTS} from '../catalogue';
import {useBrands} from '../hooks/useBrands';
import {isBrand,type Brand} from '../services/brands';
import {usePageTitle} from '../hooks/usePageTitle';

/** The price cap for the "Printers under ..." shelf. Stated once: it was written
 *  into the filter and again into the heading, so changing one would have left
 *  the other advertising a different price. */
const AFFORDABLE_CAP=50000;
const AFFORDABLE_LABEL=new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:0}).format(AFFORDABLE_CAP);

export function Home({products}:{products:Product[]}){
 usePageTitle('3D Evolution | 3D printers, filament and resin in India');
 const promos=usePromoBanners();
 const brands=useBrands();
 const faqs=useFaqs();
 // The wording around the questions, written in the admin beside them.
 const store=useStoreDetails();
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
   // The owner's pick for the under-cap shelf. With nothing ticked it falls
   // back to any in-stock printer at or under the cap, which is what the row
   // always was, so it is never empty on a store that has not chosen any.
   affordable:(()=>{
    const picked=inStock.filter(p=>p.show_in_affordable);
    const under=inStock.filter(p=>p.category.toLowerCase().includes('printer')&&p.price<=AFFORDABLE_CAP);
    return (picked.length?picked:under).slice(0,8);
   })(),
   filament:byCategory('Filament').slice(0,8),
   // Straight from the admin, in the owner's display order. A maker with
   // nothing in stock keeps its tile off the wall rather than linking to an
   // empty shelf.
   brandCounts:brands.map(brand=>({brand,count:products.filter(p=>isBrand(brand,p.brand)).length}))
    .filter(entry=>entry.count>0),
  };
 },[products,brands]);

 /** The "Shop by category" tiles, straight from the admin.
  *
  *  These used to come from the `CATEGORIES` constant in catalogue.ts, so a
  *  category added, renamed or hidden in the admin changed nothing here. They
  *  are the active parent categories now, in the admin's own display order, and every
  *  tile opens that category's landing page — which is admin-managed too, and
  *  says so plainly when nothing has been assigned to it yet.
  *
  *  Artwork falls back the way it always did: the admin's own image first, then
  *  a local override, then a photograph of something in the category. */
 const categoryTiles=useMemo(()=>categories.filter(category=>category.parent===null).map(category=>{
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
   <div className="section-head"><h2>Shop by category</h2></div>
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
   <div className="section-foot"><Link className="section-button" to="/shop">All products <ArrowRight size={15}/></Link></div>
  </section>

  <PromoSlot slot="categories" promos={promos}/>

  <Shelf title="Browse our latest products" link="/shop" items={shelves.latest}/>

  <PromoSlot slot="latest" promos={promos}/>

  <Shelf title="Hot selling" link="/shop?category=3D+Printer" items={shelves.hot}/>

  <PromoSlot slot="hot" promos={promos}/>

  {shelves.brandCounts.length>0&&<section className="band reveal brand-band">
   <div className="section-head"><h2>Shop by brand</h2></div>
   <div className="maker-grid">
    {shelves.brandCounts.map(entry=>
     <Link key={entry.brand.slug} className="maker-tile" to={`/shop?brand=${encodeURIComponent(entry.brand.name)}`}
      style={entry.brand.ink ? {'--tint':entry.brand.ink} as CSSProperties : undefined}>
      <BrandLogo brand={entry.brand}/>
     </Link>)}
   </div>
  </section>}

  <PromoSlot slot="brands" promos={promos}/>

  {shelves.affordable.length>0&&<Shelf title={`Printers under ${AFFORDABLE_LABEL}`} link="/shop?category=3D+Printer" items={shelves.affordable}/>}

  <PromoSlot slot="affordable" promos={promos}/>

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

  <PromoSlot slot="numbers" promos={promos}/>

  <PromoSlot slot="promises" promos={promos}/>

  {/* The questions people actually ask before buying, with the way to reach a
      person beside them rather than buried under them. */}
  {faqs.length>0&&<section className="band home-faq reveal">
   <div className="home-faq-intro">
    {(store?.faq_eyebrow??'FREQUENTLY ASKED')&&<p className="eyebrow">{store?.faq_eyebrow??'FREQUENTLY ASKED'}</p>}
    <h2>{store?.faq_heading||'Discover more in our FAQs'}</h2>
    {(store?.faq_intro??'Shoot our team an email and we will get back to you as soon as we can.')&&
     <p>{store?.faq_intro??'Shoot our team an email and we will get back to you as soon as we can.'}</p>}
    {(store?.faq_button_label??'Contact Us')&&
     <Link className="button" to={store?.faq_button_url||'/contact'}>{store?.faq_button_label??'Contact Us'}</Link>}
   </div>
   <div className="home-faq-list">
    {faqs.map((item,index)=>
     <details key={item.question}>
      <summary>
       <em aria-hidden="true">{String(index+1).padStart(2,'0')}</em>
       <span>{item.question}</span>
       <i aria-hidden="true"/>
      </summary>
      <p>{item.answer}</p>
     </details>)}
   </div>
  </section>}
 </main>;
}

/** Up to two initials for a category with no artwork yet. */
function initials(name:string):string{
 return name.split(/\s+/).filter(Boolean).slice(0,2).map(word=>word[0]).join('').toUpperCase();
}

function Shelf({title,link,items}:{title:string;link:string;items:Product[]}){
 if(!items.length)return null;
 return <section className="shelf reveal">
  <div className="section-head"><h2>{title}</h2></div>
  <div className="product-grid">{items.map(product=><ProductCard key={product.id} product={product} compact/>)}</div>
  <div className="section-foot"><Link className="section-button" to={link}>View all <ArrowRight size={15}/></Link></div>
 </section>;
}

/** The maker's own logo when the admin holds one, a typeset wordmark when it
 *  does not — and the same wordmark if the file it names has gone missing. */
function BrandLogo({brand}:{brand:Brand}){
 const [missing,setMissing]=useState(false);
 if(!brand.logo_url||missing)return <span className="maker-word">{brand.name}</span>;
 return <img className="maker-logo" src={brand.logo_url} alt={brand.name} loading="lazy" onError={()=>setMissing(true)}/>;
}
