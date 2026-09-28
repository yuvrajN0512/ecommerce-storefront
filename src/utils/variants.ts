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
