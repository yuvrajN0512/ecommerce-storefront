import {useEffect,useState} from 'react';
import {apiGet} from '../services/api';

export type Faq={question:string;answer:string};

/** One shared request per page load, as the other content hooks do it. */
let pending:Promise<Faq[]>|null=null;
function loadOnce():Promise<Faq[]>{
 // A failed attempt is not cached, so a later mount can retry.
 if(!pending)pending=apiGet<Faq[]>('faqs/').catch(error=>{pending=null;throw error});
 return pending;
}

/** The questions the owner has switched on, in their display order. Empty
 *  until the request lands, and the band renders nothing rather than a
 *  heading over an empty list. */
export function useFaqs():Faq[]{
 const [faqs,setFaqs]=useState<Faq[]>([]);
 useEffect(()=>{
  let live=true;
  loadOnce().then(rows=>{if(live)setFaqs(rows)}).catch(()=>{/* the band stays closed */});
  return()=>{live=false};
 },[]);
 return faqs;
}
