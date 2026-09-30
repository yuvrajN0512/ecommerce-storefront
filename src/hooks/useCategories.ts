import {useEffect,useState} from 'react';
import type {Category} from '../types/catalog';
import {getCategories} from '../services/categories';

/** One shared request per page load, for the same reason as useCollections:
 *  more than one part of a page wants this list, and it should be fetched once.
 *  The shared promise takes no AbortSignal so one consumer unmounting cannot
 *  cancel the request the others are waiting on. */
let pending:Promise<Category[]>|null=null;
function loadOnce():Promise<Category[]>{
 // A failed attempt is not cached, so a later mount can retry.
 if(!pending)pending=getCategories().catch(error=>{pending=null;throw error});
 return pending;
}

/** The categories the owner has active in the admin, in their display order.
 *  Empty until the request lands, so consumers render nothing rather than a
 *  flash of hardcoded names. */
export function useCategories():Category[]{
 const [categories,setCategories]=useState<Category[]>([]);
 useEffect(()=>{
  let live=true;
  loadOnce()
   .then(rows=>{if(live)setCategories(rows)})
   .catch(()=>{/* nothing active, or the API is down: the section stays closed */});
  return()=>{live=false};
 },[]);
 return categories;
}
