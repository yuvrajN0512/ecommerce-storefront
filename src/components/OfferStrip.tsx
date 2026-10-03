import {useEffect,useMemo,useState} from 'react';
import {Link} from 'react-router-dom';
import {Pause,Play} from '@phosphor-icons/react';
import type {Banner} from '../types/catalog';
import {getBanners} from '../services/banners';
import './OfferStrip.css';

/** Router links for store paths, plain anchors for anything off-site. */
function OfferLink({to,children}:{to:string;children:React.ReactNode}){
 if(!to)return <span className="offer-item">{children}</span>;
 return /^https?:\/\//.test(to)
  ? <a className="offer-item" href={to} target="_blank" rel="noreferrer">{children}</a>
  : <Link className="offer-item" to={to}>{children}</Link>;
}

/** One offer, as a sentence.
 *
 *  The eyebrow and the button label are not drawn here. Both exist to give a
 *  banner a shape — a tag above a headline, a button under it — and this strip
 *  has no shape to fill: it is a line of text. The whole item is the link, so a
 *  separate "Shop now" would only repeat what clicking it already does.
 */
function Offer({offer}:{offer:Banner}){
 return <OfferLink to={offer.link_url}>
  {offer.title}
  {offer.subtitle&&<> {offer.subtitle}</>}
 </OfferLink>;
}

/**
 * The offer strip above the hero: one line of text running continuously.
 *
 * The offers are laid out twice, end to end, and the track is slid left by
 * exactly half its width before the animation repeats. The second copy is
 * therefore sitting where the first began at the moment it restarts, so the
 * loop has no seam and no gap to wait through.
 *
 * The duration is set from how much text there is rather than fixed, so three
 * short offers and six long ones travel at the same speed; a fixed duration
 * would make a long strip race past.
 *
 * Written in the admin as a banner with the `offer` placement. Nothing
 * published means nothing rendered, so the hero does not shift on a store with
 * no promotion running.
 */
export function OfferStrip(){
 const [offers,setOffers]=useState<Banner[]>([]);
 // Moving text that cannot be stopped fails WCAG 2.2.2, so the pause is a real
 // control rather than only a hover: a visitor reading with a magnifier or a
 // keyboard has no hover to offer.
 const [paused,setPaused]=useState(false);
 const [hovered,setHovered]=useState(false);

 useEffect(()=>{
  const controller=new AbortController();
  getBanners('offer',controller.signal)
   .then(rows=>{if(!controller.signal.aborted)setOffers(rows)})
   .catch(()=>{/* no strip rather than an error where an offer would be */});
  return()=>controller.abort();
 },[]);

 // Roughly 11 characters a second, which is readable at a glance without
 // crawling. One copy's worth of text decides it; the track holds two.
 const seconds=useMemo(()=>{
  const characters=offers.reduce((total,offer)=>
   total+`${offer.title}${offer.subtitle}`.length+8,0);
  return Math.max(18,Math.round(characters/11));
 },[offers]);

 if(!offers.length)return null;

 return <aside
  className={`offer-strip${paused||hovered?' is-paused':''}`}
  aria-label="Current offers"
  onMouseEnter={()=>setHovered(true)}
  onMouseLeave={()=>setHovered(false)}
  onFocusCapture={()=>setHovered(true)}
  onBlurCapture={()=>setHovered(false)}>

  <div className="offer-marquee">
   <div className="offer-track" style={{animationDuration:`${seconds}s`}}>
    {/* The real list, read once by assistive technology. */}
    <div className="offer-run">
     {offers.map((offer,index)=><Offer key={`a-${index}`} offer={offer}/>)}
    </div>
    {/* The seam filler. Hidden from assistive technology and from the tab
        order, so the offers are not announced or tabbed through twice. */}
    <div className="offer-run" aria-hidden="true" inert>
     {offers.map((offer,index)=><Offer key={`b-${index}`} offer={offer}/>)}
    </div>
   </div>
  </div>

  <button type="button" className="offer-pause" onClick={()=>setPaused(value=>!value)}
          aria-pressed={paused} aria-label={paused?'Resume the offers':'Pause the offers'}>
   {paused?<Play size={13} weight="fill"/>:<Pause size={13} weight="fill"/>}
  </button>
 </aside>;
}
