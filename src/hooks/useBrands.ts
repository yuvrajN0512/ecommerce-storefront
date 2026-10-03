import {useEffect,useState} from 'react';
import {getBrands,type Brand} from '../services/brands';

/** The brands the owner has active and left on the wall, in their display
 *  order. Empty until the request lands, so the wall renders nothing rather
 *  than a flash of names the admin may since have changed. */
export function useBrands():Brand[]{
 const [brands,setBrands]=useState<Brand[]>([]);
 useEffect(()=>{
  let live=true;
  getBrands()
   .then(rows=>{if(live)setBrands(rows)})
   .catch(()=>{/* none on the wall, or the API is down: the band stays closed */});
  return()=>{live=false};
 },[]);
 return brands;
}
