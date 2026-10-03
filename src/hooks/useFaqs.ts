import {useEffect,useState} from 'react';
import {publicGet} from '../services/api';

export type Faq={question:string;answer:string};

/** The questions the owner has switched on, in their display order. Empty
 *  until the request lands, and the band renders nothing rather than a
 *  heading over an empty list. */
export function useFaqs():Faq[]{
 const [faqs,setFaqs]=useState<Faq[]>([]);
 useEffect(()=>{
  let live=true;
  publicGet<Faq[]>('faqs/').then(rows=>{if(live)setFaqs(rows)}).catch(()=>{/* the band stays closed */});
  return()=>{live=false};
 },[]);
 return faqs;
}
