import {useEffect,useState} from 'react';
import {getBrands,type Brand} from '../services/brands';

/** One shared request per page load, as useCategories does it: more than one
 *  part of a page may want this list, and it should be fetched once. The
 *  shared promise takes no AbortSignal so one consumer unmounting cannot
 *  cancel the request the others are waiting on. */
let pending:Promise<Brand[]>|null=null;
function loadOnce():Promise<Brand[]>{
 // A failed attempt is not cached, so a later mount can retry.
 if(!pending)pending=getBrands().catch(error=>{pending=null;throw error});
 return pending;
}

/** The brands the owner has active and left on the wall, in their display
 *  order. Empty until the request lands, so the wall renders nothing rather
 *  than a flash of names the admin may since have changed. */
export function useBrands():Brand[]{
 const [brands,setBrands]=useState<Brand[]>([]);
 useEffect(()=>{
  let live=true;
  loadOnce()
   .then(rows=>{if(live)setBrands(rows)})
   .catch(()=>{/* none on the wall, or the API is down: the band stays closed */});
  return()=>{live=false};
 },[]);
 return brands;
}
