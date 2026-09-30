import {useEffect,useState} from 'react';
import {Link,useParams} from 'react-router-dom';
import type {Category,Product} from './types/catalog';
import {getCategory,categoryProducts} from './services/categories';
import {ProductCard} from './components/ProductCard';
import './CategoryLanding.css';

/** One active category's landing page.
 *  No hero: see CategoryLanding.css for why, and the collection landing page is
 *  built the same way so the two read as one page type. */
export function CategoryLanding({products}:{products:Product[]}){
 const {slug}=useParams();
 const [page,setPage]=useState<Category|null>(null);
 const [error,setError]=useState('');

 useEffect(()=>{
  const aborter=new AbortController();
  getCategory(String(slug),aborter.signal)
   .then(row=>{
    if(aborter.signal.aborted)return;
    setPage(row);
    document.title=`${row.seo_title||row.headline||row.name} | 3D Evolution`;
   })
   // A hidden category 404s, which is the same dead end to a shopper as a typo.
   .catch(()=>{if(!aborter.signal.aborted)setError('This category is not available.')});
  return ()=>aborter.abort();
 },[slug]);

 if(error)return <main className="empty-state">
  <h1>{error}</h1>
  <Link className="button" to="/shop">Browse all products</Link>
 </main>;
 if(!page)return <main className="loading-state">Opening category…</main>;

 const matching=categoryProducts(page,products);
 return <main className="cat-page">
  <section className="cat-products page-wrap" id="category-products">
   <div className="landing-head">
    <p className="eyebrow">{page.eyebrow||'CATEGORY'}</p>
    <h1>{page.headline||page.name}</h1>
    {page.description&&<p className="landing-note">{page.description}</p>}
    <span>{matching.length} {matching.length===1?'product':'products'}</span>
   </div>
   {matching.length
    ? <div className="catalog-grid">{matching.map(product=><ProductCard key={product.id} product={product}/>)}</div>
    : <div className="empty-state">
       <h2>Products are coming soon</h2>
       <p>Assign active products to this category in the admin dashboard.</p>
       <Link className="button" to="/shop">Browse all products</Link>
      </div>}
  </section>
 </main>;
}
