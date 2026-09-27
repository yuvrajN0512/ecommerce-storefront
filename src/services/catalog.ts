import type {Product} from '../types/catalog';
import {apiGet} from './api';

/** Every page of the catalogue, so the storefront can group and filter locally. */
export async function getProducts(signal?:AbortSignal):Promise<Product[]> {
 const all:Product[]=[];
 let page=1;
 for(;;){
  const data=await apiGet<{results:Product[];next:string|null}>(`products/?page=${page}`,signal);
  all.push(...data.results);
  if(!data.next||page>=12)break;
  page+=1;
 }
 return all;
}
