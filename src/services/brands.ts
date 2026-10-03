import {publicGet} from './api';

/** A maker as the admin keeps it, for the homepage brand wall. */
export type Brand={
 name:string;
 slug:string;
 description:string;
 logo_url:string;
 ink:string;
 wash:string;
 /** "TinkerX PLA" and "TinkerX PETG" count towards the one TinkerX tile. */
 match_family:boolean;
 show_in_wall:boolean;
};

/** The brands the owner has active and left on the wall, in display order.
 *  Unpaginated: there are a few dozen at most, and the wall wants all of them. */
export function getBrands(signal?:AbortSignal):Promise<Brand[]>{
 if(signal?.aborted)return Promise.reject(new DOMException('Aborted','AbortError'));
 return publicGet<Brand[]>('brands/');
}

/** Does a product's written brand belong to this maker?
 *  A maker set to claim its family takes "TinkerX PLA" as well as "TinkerX",
 *  because the house brand is filed per material. */
export function isBrand(brand:Brand,productBrand:string):boolean{
 return productBrand===brand.name||(brand.match_family&&productBrand.startsWith(`${brand.name} `));
}

/** The same question asked with only a name, which is all `?brand=` in a shop
 *  URL carries. It always claims the family: a link to TinkerX has to reach
 *  "TinkerX PLA", and the shop filter has no brand record to consult. */
export function matchesBrandName(name:string,productBrand:string):boolean{
 return productBrand===name||productBrand.startsWith(`${name} `);
}
