import type {Category,Product} from '../types/catalog';
import {publicGet} from './api';

/** Every active category, in the display order set in the admin.
 *  Hidden categories are filtered out server-side, so anything returned is live. */
export async function getCategories(signal?:AbortSignal):Promise<Category[]>{
 if(signal?.aborted)throw new DOMException('Aborted','AbortError');
 const all:Category[]=[];
 for(let page=1;page<=100;page++){
  if(signal?.aborted)throw new DOMException('Aborted','AbortError');
  const data=await publicGet<{results:Category[];next:string|null}|Category[]>(`categories/?page=${page}`);
  if(Array.isArray(data))return data;
  all.push(...data.results);
  if(!data.next)break;
 }
 return all;
}

/** One category, for its landing page. */
export function getCategory(slug:string,signal?:AbortSignal):Promise<Category>{
 if(signal?.aborted)return Promise.reject(new DOMException('Aborted','AbortError'));
 return publicGet<Category>(`categories/${slug}/`);
}

/** The products that belong to a category.
 *
 *  `products` is what the admin assigned through `category_ref`; the name match
 *  is the fallback for a product whose category was only ever a string. Shared
 *  by the homepage tiles and the landing page so a tile can never promise a
 *  different number of products than the page it opens. */
export function categoryProducts(category:Category,products:Product[]):Product[]{
 const assigned=new Set(category.products);
 const name=category.name.toLowerCase();
 return products.filter(product=>assigned.has(product.id)||(!category.parent&&!category.brand_filter&&product.category.toLowerCase()===name));
}

/** The categories the owner wants in the storefront navigation.
 *
 *  `show_in_navigation` is the field for this. If no category has it set the
 *  store has never configured it, and an empty nav would be worse than showing
 *  everything, so every active category is used instead. */
export function navigationCategories(categories:Category[]):Category[]{
 const topLevel=categories.filter(category=>category.parent===null);
 const flagged=topLevel.filter(category=>category.show_in_navigation);
 return flagged.length?flagged:topLevel;
}
