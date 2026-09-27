import {useCallback,useEffect,useRef,useState} from 'react';
import {ArrowsOut,CaretLeft,CaretRight,X} from '@phosphor-icons/react';

type Props={images:string[];index:number;alt:string;onIndex:(next:number)=>void;onClose:()=>void};

/** A full-screen look at a product photo: fit to the viewport, click to magnify
 *  to twice the size around the point clicked, then drag to move around it. */
export function Lightbox({images,index,alt,onIndex,onClose}:Props){
 const [zoomed,setZoomed]=useState(false);
 const [origin,setOrigin]=useState('50% 50%');
 const closeRef=useRef<HTMLButtonElement>(null);
 const opener=useRef<Element|null>(typeof document==='undefined'?null:document.activeElement);

 const step=useCallback((by:number)=>{
  setZoomed(false);
  onIndex((index+by+images.length)%images.length);
 },[index,images.length,onIndex]);

 // Keyboard is the whole navigation here: escape closes, arrows move.
 useEffect(()=>{
  function onKey(event:KeyboardEvent){
   if(event.key==='Escape')onClose();
   if(event.key==='ArrowRight'&&images.length>1)step(1);
   if(event.key==='ArrowLeft'&&images.length>1)step(-1);
  }
  window.addEventListener('keydown',onKey);
  return()=>window.removeEventListener('keydown',onKey);
 },[images.length,onClose,step]);

 // Hold the page still behind the overlay, and give focus back on the way out.
 useEffect(()=>{
  const previous=document.body.style.overflow;
  document.body.style.overflow='hidden';
  closeRef.current?.focus();
  const returnTo=opener.current;
  return()=>{
   document.body.style.overflow=previous;
   if(returnTo instanceof HTMLElement)returnTo.focus();
  };
 },[]);

 /** Magnify around wherever the pointer is, so the detail under it stays put. */
 function toggleZoom(event:React.MouseEvent<HTMLImageElement>){
  const box=event.currentTarget.getBoundingClientRect();
  setOrigin(`${((event.clientX-box.left)/box.width)*100}% ${((event.clientY-box.top)/box.height)*100}%`);
  setZoomed(value=>!value);
 }

 return <div className="lightbox" role="dialog" aria-modal="true" aria-label={alt} onClick={onClose}>
  <button ref={closeRef} className="lightbox-close" onClick={onClose} aria-label="Close"><X size={20}/></button>

  <figure className="lightbox-stage" onClick={event=>event.stopPropagation()}>
   <img
    className={`lightbox-image${zoomed?' zoomed':''}`}
    style={{transformOrigin:origin}}
    src={images[index]}
    alt={alt}
    onClick={toggleZoom}/>
   <figcaption className="lightbox-hint">
    <ArrowsOut size={14}/> {zoomed?'Click to zoom out':'Click the photo to zoom'}
    {images.length>1&&<span>· {index+1} of {images.length}</span>}
   </figcaption>
  </figure>

  {images.length>1&&<>
   <button className="lightbox-arrow prev" aria-label="Previous photo"
    onClick={event=>{event.stopPropagation();step(-1)}}><CaretLeft size={22} weight="bold"/></button>
   <button className="lightbox-arrow next" aria-label="Next photo"
    onClick={event=>{event.stopPropagation();step(1)}}><CaretRight size={22} weight="bold"/></button>
  </>}
 </div>;
}
