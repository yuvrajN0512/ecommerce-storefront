/** One buyable row. `id` is the SKU: it is the only value that identifies a
 *  single variant once a product carries both a size and a colour. */
export type ProductOption = {id:string; label:string; price:number; in_stock:boolean; sku:string;
 option_one:string; option_two:string; color_hex:string; image:string; gallery:string[]};
export type Product = {
 id:string; name:string; category:string; brand:string;
 price:number; compare_at:number|null;
 image:string; gallery:string[];
 options:ProductOption[]; option_one_name:string; option_two_name:string;
 in_stock:boolean; is_preorder?:boolean; is_reserve?:boolean; featured:boolean; show_in_latest:boolean;
 show_in_affordable?:boolean; tags:string[]; description:string;
};
/** An active category, managed in the admin. `products` holds the ids assigned to
 *  it through `category_ref`. */
export type Category = {
 id:number; name:string; slug:string; parent:number|null; brand_filter:string;
 description:string; headline:string; image_url:string;
 eyebrow:string; seo_title:string; seo_description:string; show_in_navigation:boolean; products:string[];
};
/** A bag line points at a product and the option chosen on it. */
export type BagLine = {productId:string; option:string; quantity:number};
/** A homepage hero slide, managed from the admin content manager. */
export type Banner = {
 title:string; subtitle:string; eyebrow:string;
 button_label:string; placement:string; section:string; image:string; link_url:string;
};
