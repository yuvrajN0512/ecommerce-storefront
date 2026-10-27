import type {Product} from './types/catalog';

/** The price in the "Printers under ..." heading. It selects nothing: that shelf
 *  is whatever the owner ticks, so this only sets the wording. */
export const AFFORDABLE_CAP=50000;
export const AFFORDABLE_LABEL=new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:0}).format(AFFORDABLE_CAP);

export type ShelfKey='latest'|'hot'|'affordable';

/** The home page's owner-picked rows, defined once because two screens read them:
 *  Home builds the row, and /shop?shelf=<key> answers its "View all" with the
 *  same products under the same title. Kept together so a row can never show one
 *  set of products and its own View all another. */
export const SHELVES:Record<ShelfKey,{title:string;match:(product:Product)=>boolean}>={
 latest:{title:'Browse our latest products',match:product=>product.show_in_latest},
 hot:{title:'Hot selling',match:product=>product.featured},
 affordable:{title:`Printers under ${AFFORDABLE_LABEL}`,match:product=>Boolean(product.show_in_affordable)},
};

export function isShelfKey(value:string):value is ShelfKey{
 return Object.prototype.hasOwnProperty.call(SHELVES,value);
}
