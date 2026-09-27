import {Link} from 'react-router-dom';
import {ArrowRight} from '@phosphor-icons/react';
import type {Banner} from '../types/catalog';

/** Router links for store paths, plain anchors for anything off-site. */
function PromoLink({to,children}:{to:string;children:React.ReactNode}){
 return /^https?:\/\//.test(to)
  ? <a className="promo-cta" href={to} target="_blank" rel="noreferrer">{children}</a>
  : <Link className="promo-cta" to={to||'/shop'}>{children}</Link>;
}

/** A wide strip between two homepage sections. Nothing is invented: with no
 *  banner published for this slot the component renders nothing at all. */
export function PromoBanner({banner,tone='dark'}:{banner?:Banner;tone?:'dark'|'light'}){
 if(!banner)return null;
 const art=banner.image;
 return <section className={`promo reveal ${tone}`}>
  {art&&<img className="promo-art" src={art} alt="" loading="lazy" decoding="async"/>}
  <div className="promo-copy">
   {banner.eyebrow&&<p className="eyebrow">{banner.eyebrow}</p>}
   <h2>{banner.title}</h2>
   {banner.subtitle&&<p className="promo-sub">{banner.subtitle}</p>}
   <PromoLink to={banner.link_url}>
    {banner.button_label||'Shop now'} <ArrowRight size={16} weight="bold"/>
   </PromoLink>
  </div>
 </section>;
}

/** Every homepage section has a slot beneath it. This renders the banners the
 *  owner filed under `slot`, and nothing at all when none were published.
 *  Tone alternates across the page as a whole, so two strips a section apart
 *  never land on the same treatment. */
export function PromoSlot({slot,promos}:{slot:string;promos:Banner[]}){
 const mine=promos.filter(banner=>banner.section===slot);
 if(!mine.length)return null;
 return <>{mine.map(banner=>
  <PromoBanner key={`${banner.title}-${banner.image}`} banner={banner}
   tone={promos.indexOf(banner)%2?'light':'dark'}/>)}</>;
}
