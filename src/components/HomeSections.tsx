import {useEffect,useRef,useState} from 'react';
import {Link} from 'react-router-dom';
import {ArrowRight,Cube,PencilRuler,Wrench,Headset} from '@phosphor-icons/react';

/** The four pages behind the Services and Support menus. The homepage never
 *  linked to them, so a visitor who did not open the menu never knew we print
 *  and design as well as sell. Copy is kept to the promise each page makes. */
const SERVICES=[
 {to:'/services/3d-printing',icon:Cube,title:'3D printing service',
  body:'Send us your model and we print it on the machines we sell.'},
 {to:'/services/design',icon:PencilRuler,title:'Design service',
  body:'No model yet? We turn a sketch or a part into a printable file.'},
 {to:'/support/technical',icon:Wrench,title:'Technical support',
  body:'Setup, calibration, print quality and warranty on what you bought.'},
 {to:'/support/sales',icon:Headset,title:'Sales support',
  body:'Ask before you buy which machine or material fits your work.'},
];

export function ServiceSection(){
 return <section className="band services reveal">
  <div className="section-head">
   <h2>More than a shop</h2>
   <Link className="section-button" to="/services/3d-printing">Our services <ArrowRight size={15}/></Link>
  </div>
  <div className="service-grid">
   {SERVICES.map(item=>{
    const Icon=item.icon;
    return <Link key={item.to} className="service-card" to={item.to}>
     <span className="service-icon"><Icon size={22} weight="duotone"/></span>
     <strong>{item.title}</strong>
     <span className="service-body">{item.body}</span>
     <span className="service-more">Read more <ArrowRight size={14} weight="bold"/></span>
    </Link>;
   })}
  </div>
 </section>;
}

/** Counts up to `value` the first time the number scrolls into view.
 *  Every figure here is measured from the live catalogue, so the animation only
 *  changes how a true number arrives, never what it says. */
function useCountUp(value:number){
 const ref=useRef<HTMLSpanElement>(null);
 const [shown,setShown]=useState(0);

 useEffect(()=>{
  const node=ref.current;
  if(!node)return;
  if(window.matchMedia('(prefers-reduced-motion: reduce)').matches){
   const id=requestAnimationFrame(()=>setShown(value));
   return()=>cancelAnimationFrame(id);
  }
  let frame=0;
  const observer=new IntersectionObserver(entries=>{
   if(!entries.some(entry=>entry.isIntersecting))return;
   observer.disconnect();
   const started=performance.now();
   const step=(now:number)=>{
    const progress=Math.min(1,(now-started)/900);
    // ease-out, so the figure slows as it lands on the real number
    setShown(Math.round(value*(1-Math.pow(1-progress,3))));
    if(progress<1)frame=requestAnimationFrame(step);
   };
   frame=requestAnimationFrame(step);
  },{threshold:.5});
  observer.observe(node);
  return()=>{observer.disconnect();cancelAnimationFrame(frame)};
 },[value]);

 return{ref,shown};
}

function Figure({value,suffix,label}:{value:number;suffix:string;label:string}){
 const {ref,shown}=useCountUp(value);
 return <article>
  <strong><span ref={ref}>{shown}</span>{suffix}</strong>
  <span>{label}</span>
 </article>;
}

export function NumbersBand({products,brands,categories}:{products:number;brands:number;categories:number}){
 if(!products)return null;
 return <section className="band numbers reveal">
  <div className="numbers-grid">
   <Figure value={products} suffix="" label="products in stock"/>
   <Figure value={brands} suffix="" label="brands stocked"/>
   <Figure value={categories} suffix="" label="ranges to browse"/>
   <article>
    <strong className="word">Pan&#8209;India</strong>
    <span>dispatched from Tirunelveli</span>
   </article>
  </div>
 </section>;
}
