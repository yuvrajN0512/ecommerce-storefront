import {useEffect,useState} from 'react';
import type {Category} from '../types/catalog';
import {getCategories} from '../services/categories';

/** The categories the owner has active in the admin, in their display order.
 *  Empty until the request lands, so consumers render nothing rather than a
 *  flash of hardcoded names. */
export function useCategories():Category[]{
 const [categories,setCategories]=useState<Category[]>([]);
 useEffect(()=>{
  let live=true;
  getCategories()
   .then(rows=>{if(live)setCategories(rows)})
   .catch(()=>{/* nothing active, or the API is down: the section stays closed */});
  return()=>{live=false};
 },[]);
 return categories;
}
