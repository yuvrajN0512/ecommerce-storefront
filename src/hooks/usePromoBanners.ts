import {useEffect,useState} from 'react';
import type {Banner} from '../types/catalog';
import {getBanners} from '../services/banners';

/** The promotional banners the owner publishes in Website content.
 *  One request for the page; each strip then takes one of them by position, so
 *  publishing a second banner fills the second slot and no more. */
export function usePromoBanners():Banner[]{
 const [promos,setPromos]=useState<Banner[]>([]);
 useEffect(()=>{
  const controller=new AbortController();
  getBanners('promo',controller.signal)
   .then(rows=>{if(!controller.signal.aborted)setPromos(rows)})
   .catch(()=>{/* nothing published, or the API is down: the slots stay closed */});
  return()=>controller.abort();
 },[]);
 return promos;
}
