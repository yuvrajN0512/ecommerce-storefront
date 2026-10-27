import type {Product,ProductOption} from '../types/catalog';

/** A selection across the two option axes a product can carry. */
export type Axes={one:string;two:string};

/** The distinct values on one axis, in the order the variants arrive. */
function valuesOn(options:ProductOption[],axis:'option_one'|'option_two'){
 return [...new Set(options.map(option=>option[axis]).filter(Boolean))];
}

/** Does a buyable variant exist for this value, given what is chosen on the other axis? */
export function reachable(options:ProductOption[],axis:'option_one'|'option_two',value:string,other:string){
 const mate=axis==='option_one'?'option_two':'option_one';
 return options.some(option=>
  option[axis]===value&&option.in_stock&&(!other||!option[mate]||option[mate]===other));
}

/** Reads the two option axes off a product: which values exist, and which of
 *  them a customer can actually reach. A product whose variants carry no
 *  option values at all has nothing to choose. */
export function readAxes(product:Product){
 const ones=valuesOn(product.options,'option_one');
 const twos=valuesOn(product.options,'option_two');
 return {ones,twos,hasChoice:ones.length+twos.length>0};
}

/** The variant matching a selection, or undefined while it is incomplete. */
export function variantFor(product:Product,axes:Axes){
 const {ones,twos}=readAxes(product);
 if(!ones.length&&!twos.length)return product.options.length===1?product.options[0]:undefined;
 return product.options.find(option=>
  (!ones.length||option.option_one===axes.one)&&(!twos.length||option.option_two===axes.two));
}

/** The selection a product opens on: the first variant a customer can buy,
 *  falling back to the first listed so a sold-out product still reads. */
export function openingAxes(product:Product):Axes{
 const first=product.options.find(option=>option.in_stock)||product.options[0];
 return {one:first?.option_one||'',two:first?.option_two||''};
}

/** One colour in a family, pointing at the product that sells it. */
export type ColourSibling={colour:string;hex:string;slug:string;name:string;in_stock:boolean;current:boolean};

/** Flatten the spelling noise the import left behind, so siblings group even
 *  when their names disagree. Mirrors `normalise` in merge_colour_variants.py;
 *  keep the two in step. */
function flatten(base:string){
 return base.replace(/Thinker X/gi,'TinkerX').replace(/Solk/gi,'Silk')
  .replace(/-/g,' ').replace(/\s+/g,' ').replace(/[\s-]+$/,'').trim().toLowerCase();
}

/** The family a product belongs to: its category and its name with the colour
 *  taken off the end. The colour comes from the variant rather than guessed
 *  out of the name, so "Black Purple Gold" is one colourway and not three. */
function familyKey(product:Product){
 const colour=(product.options[0]?.option_two||'').trim();
 if(!colour)return '';
 const name=product.name.trim();
 const base=name.toLowerCase().endsWith(colour.toLowerCase())
  ? name.slice(0,name.length-colour.length)
  : name;
 const flat=flatten(base);
 return flat?`${product.category}::${flat}`:'';
}

/** Every colour this product's family comes in, itself included.
 *
 *  Each colour is its own product here, so the picker on a product page is a
 *  set of links rather than a choice within one record: picking Teal opens the
 *  Teal product. Returns nothing when the family has only one colour, so a
 *  product sold in a single finish shows no picker at all. */
export function colourSiblings(product:Product,all:Product[]):ColourSibling[]{
 const key=familyKey(product);
 if(!key)return [];
 const family=all.filter(item=>familyKey(item)===key);
 if(family.length<2)return [];
 const rows=family.map(item=>({
  colour:(item.options[0]?.option_two||'').trim(),
  hex:item.options[0]?.color_hex||'',
  slug:item.id,
  name:item.name,
  in_stock:item.in_stock,
  current:item.id===product.id,
 }));
 // The import left the odd colour duplicated across two products — one of them
 // out of stock. Show it once, preferring whichever can actually be bought,
 // and never drop the product being looked at.
 const best=new Map<string,ColourSibling>();
 for(const row of rows){
  const key=row.colour.toLowerCase();
  const seen=best.get(key);
  if(!seen||row.current||(!seen.current&&row.in_stock&&!seen.in_stock))best.set(key,row);
 }
 return [...best.values()].sort((a,b)=>a.colour.localeCompare(b.colour));
}

/** Can this value be bought at all, whatever is chosen on the other axis? */
export function offered(options:ProductOption[],axis:'option_one'|'option_two',value:string){
 return options.some(option=>option[axis]===value&&option.in_stock);
}

/** Choosing a value on one axis, carrying the other axis with it.
 *
 *  A product need not stock every combination: "1kg black" and "2kg blue" may
 *  be the whole range. Holding the other axis still would disable both of the
 *  values that lead anywhere, leaving the second variant unreachable and
 *  unsellable, so the other axis moves to something the chosen value is
 *  actually sold in. */
export function pickAxis(product:Product,axes:Axes,axis:'option_one'|'option_two',value:string):Axes{
 const mate=axis==='option_one'?'option_two':'option_one';
 const next:Axes=axis==='option_one'?{...axes,one:value}:{...axes,two:value};
 const other=axis==='option_one'?next.two:next.one;
 const fits=product.options.some(option=>
  option[axis]===value&&(!other||!option[mate]||option[mate]===other));
 if(fits)return next;
 const rescue=product.options.find(option=>option[axis]===value&&option.in_stock)
  ||product.options.find(option=>option[axis]===value);
 if(!rescue)return next;
 return axis==='option_one'
  ? {one:value,two:rescue.option_two}
  : {one:rescue.option_one,two:value};
}
