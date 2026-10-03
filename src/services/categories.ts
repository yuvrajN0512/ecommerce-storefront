import type {Category,Product} from '../types/catalog';
import {publicGet} from './api';

/** Every active category, in the display order set in the admin.
 *  Hidden categories are filtered out server-side, so anything returned is live. */
export async function getCategories(signal?:AbortSignal):Promise<Category[]>{
 if(signal?.aborted)throw new DOMException('Aborted','AbortError');
 const data=await publicGet<{results:Category[]}|Category[]>('categories/');
 return Array.isArray(data)?data:data.results;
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
 return products.filter(product=>assigned.has(product.id)||product.category.toLowerCase()===name);
}

/** The makers stocked in a category, busiest first.
 *
 *  The nav's submenus were a hardcoded list of brand names per range in
 *  `catalogue.ts`. They are read off the catalogue now, so a maker the shop
 *  stops carrying leaves the menu on its own and a new one appears without an
 *  edit. Ordered by how much of the category each maker accounts for, which is
 *  what the hand-written list was approximating.
 */
export function categoryBrands(category:Category,products:Product[]):string[]{
 const counts=new Map<string,number>();
 for(const product of categoryProducts(category,products)){
  if(product.brand)counts.set(product.brand,(counts.get(product.brand)??0)+1);
 }
 return [...counts.entries()]
  .sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]))
  .map(([brand])=>brand);
}

/** The categories the owner wants in the storefront navigation.
 *
 *  `show_in_navigation` is the field for this. If no category has it set the
 *  store has never configured it, and an empty nav would be worse than showing
 *  everything, so every active category is used instead. */
export function navigationCategories(categories:Category[]):Category[]{
 const flagged=categories.filter(category=>category.show_in_navigation);
 return flagged.length?flagged:categories;
}
