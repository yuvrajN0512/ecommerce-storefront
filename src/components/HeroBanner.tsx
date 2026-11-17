import {PUBLIC_STAMP_KEY} from '../services/api';
import {useCallback,useEffect,useRef,useState} from 'react';
import {Link} from 'react-router-dom';
import {CaretLeft,CaretRight} from '@phosphor-icons/react';
import type {Banner} from '../types/catalog';
import {getBanners} from '../services/banners';

const ROTATE_MS=6500;
const VIDEO=/\.(mp4|webm|mov|m4v)(\?|$)/i;

/** Until a banner is published the strip holds a quiet branded panel, never marketing copy. */
const FALLBACK:Banner[]=[];

/** Router links for store paths, plain anchors for anything off-site. */
function SlideLink({to,className,children}:{to:string;className?:string;children:React.ReactNode}){
 return /^https?:\/\//.test(to)
  ? <a className={className} href={to} target="_blank" rel="noreferrer">{children}</a>
  : <Link className={className} to={to||'/shop'}>{children}</Link>;
}

/** The artwork is the whole slide: a looping silent video, an image, or the brand panel. */
function SlideMedia({slide,eager}:{slide:Banner;eager:boolean}){
 if(!slide.image)return null;
 if(VIDEO.test(slide.image))return <video src={slide.image} autoPlay muted loop playsInline preload={eager?'auto':'none'}/>;
 return <img src={slide.image} alt={slide.title||''} loading={eager?'eager':'lazy'} decoding="async"/>;
}

export function HeroBanner(){
 const [slides,setSlides]=useState<Banner[]>(FALLBACK);
 const [index,setIndex]=useState(0);
 const [paused,setPaused]=useState(false);
 const trackRef=useRef<HTMLDivElement>(null);

 useEffect(()=>{
  const controller=new AbortController();
  getBanners('hero',controller.signal)
   .then(rows=>{if(!controller.signal.aborted)setSlides(rows)})
   .catch(()=>{/* the brand panel stays on screen */});
  const refresh=(event:StorageEvent)=>{if(event.key===PUBLIC_STAMP_KEY)void getBanners('hero').then(rows=>{if(!controller.signal.aborted)setSlides(rows)}).catch(()=>{})};
  window.addEventListener('storage',refresh);
  return()=>{controller.abort();window.removeEventListener('storage',refresh)};
 },[]);

 const goTo=useCallback((next:number)=>{
  const track=trackRef.current;
  if(!track)return;
  const smooth=!window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  track.scrollTo({left:track.clientWidth*next,behavior:smooth?'smooth':'auto'});
 },[]);

 // Autoplay, held back while the visitor is interacting with the strip.
 useEffect(()=>{
  if(paused||slides.length<2)return;
  const timer=window.setInterval(()=>goTo((index+1)%slides.length),ROTATE_MS);
  return()=>window.clearInterval(timer);
 },[index,paused,slides.length,goTo]);

 // The track is a scroll-snap strip, so a swipe and the buttons share one source of truth.
 function onScroll(){
  const track=trackRef.current;
  if(!track)return;
  setIndex(Math.max(0,Math.min(slides.length-1,Math.round(track.scrollLeft/track.clientWidth))));
 }

 if(!slides.length)return null;
 return <section
  className="hero-banner"
  aria-roledescription="carousel"
  aria-label="Featured"
  onMouseEnter={()=>setPaused(true)}
  onMouseLeave={()=>setPaused(false)}
  onFocusCapture={()=>setPaused(true)}
  onBlurCapture={()=>setPaused(false)}>
  <div className="banner-frame">
   <div className="banner-track" ref={trackRef} onScroll={onScroll}>
    {slides.map((slide,position)=>
     <SlideLink
      key={`${slide.image||'brand'}-${position}`}
      className={`banner-slide${slide.image?'':' no-image'}`}
      to={slide.link_url}>
      <span className="banner-slide-inner" role="group" aria-roledescription="slide"
       aria-label={slide.title||`Slide ${position+1} of ${slides.length}`}>
       <SlideMedia slide={slide} eager={position===0}/>
      </span>
     </SlideLink>)}
   </div>

   {slides.length>1&&<>
    <button className="banner-arrow prev" aria-label="Previous slide"
     onClick={()=>goTo((index-1+slides.length)%slides.length)}><CaretLeft size={17} weight="bold"/></button>
    <button className="banner-arrow next" aria-label="Next slide"
     onClick={()=>goTo((index+1)%slides.length)}><CaretRight size={17} weight="bold"/></button>
   </>}

   {slides.length>1&&<div className="banner-dots" role="tablist" aria-label="Choose a slide">
    {slides.map((slide,position)=>
     <button key={`dot-${position}`} role="tab" aria-selected={position===index}
      aria-label={slide.title||`Slide ${position+1}`}
      className={position===index?'active':''} onClick={()=>goTo(position)}/>)}
   </div>}
  </div>
 </section>;
}
