import {useEffect, useState} from 'react';
import {Link, useParams} from 'react-router-dom';
import {ArrowRight} from '@phosphor-icons/react';
import {apiGet} from '../services/api';
import {PageHero} from './PageHero';
import {RichText} from './RichText';

type Policies = {
 store_name:string; contact_email:string; contact_phone:string; gst_number:string;
 privacy_policy:string; terms:string; return_policy:string; shipping_policy:string;
};

/** The three policy pages the footer links to. Their text is written by the owner
 *  in the admin, so this page renders whatever is there and says plainly when a
 *  policy has not been written yet rather than showing an empty screen. */
const PAGES:Record<string,{title:string; field:keyof Policies; intro:string; image:number; alt:string}> = {
 'privacy-policy':{title:'Privacy policy',field:'privacy_policy',
  intro:'What we collect when you order, and what we do with it.',
  image:19278850, alt:'A part being printed on the bed of a 3D printer'},
 'terms':{title:'Terms of service',field:'terms',
  intro:'The terms you agree to when you buy from this store.',
  image:13624759, alt:'The moving head of a 3D printer laying down a print'},
 'shipping':{title:'Shipping and delivery',field:'shipping_policy',
  intro:'What delivery costs, how long it takes, and what happens if a parcel goes wrong.',
  image:11781094, alt:'An open carton with fragile tape, packed and ready to send'},
 'returns':{title:'Returns and refunds',field:'return_policy',
  intro:'When an order can be returned, and how a refund is made.',
  image:11781094, alt:'An open carton with fragile tape, packed and ready to send'},
};

export function PolicyPage(){
 const {slug} = useParams();
 const page = slug ? PAGES[slug] : undefined;
 const [policies,setPolicies] = useState<Policies|null>(null);
 const [failed,setFailed] = useState(false);

 useEffect(()=>{
  if(!page) return;
  const controller = new AbortController();
  apiGet<Policies>('policies/',controller.signal)
   .then(row=>{ if(!controller.signal.aborted) setPolicies(row); })
   // an aborted request is this effect being cleaned up, not a real failure
   .catch(()=>{ if(!controller.signal.aborted) setFailed(true); });
  return ()=>controller.abort();
 },[page]);

 useEffect(()=>{ if(page) document.title = `${page.title} | 3D Evolution`; },[page]);

 if(!page) return <main className="page-wrap"><div className="empty-state">
  <h1>That page does not exist.</h1>
  <Link className="button" to="/shop">Browse all products</Link>
 </div></main>;

 const body = policies ? policies[page.field] : '';

 return <main className="page-wrap policy-page">
  <p className="breadcrumb"><Link to="/">Home</Link> / {page.title}</p>
  <PageHero image={page.image} alt={page.alt} title={page.title} short/>
  <p className="policy-intro">{page.intro}</p>

  {!policies && !failed && <p className="policy-note">Loading…</p>}
  {failed && <p className="policy-note">This policy could not be loaded. Please try again shortly.</p>}
  {policies && !body && <p className="policy-note">
   This policy has not been published yet. Write it in the store admin under
   Settings &rsaquo; Store details, and it will appear here.
  </p>}
  {/* The same writing convention the blog uses, read by the same component. */}
  {body && <RichText text={body} className="policy-body"/>}

  {policies && <section className="policy-contact">
   <h2>Questions about this?</h2>
   <p>Write to us and we will come back to you.</p>
   {policies.contact_email && <a href={`mailto:${policies.contact_email}`}>{policies.contact_email}</a>}
   {policies.gst_number && <small>GST {policies.gst_number}</small>}
  </section>}

  <Link className="policy-back" to="/shop">Browse the shop <ArrowRight size={16}/></Link>
 </main>;
}
