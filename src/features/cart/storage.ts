import type {BagLine} from '../../types/catalog';

export const BAG_KEY='3de-bag-v1';

/** Read the bag, discarding anything that is not a well-formed line. */
export function loadBag():BagLine[]{
 try{
  const value:unknown=JSON.parse(localStorage.getItem(BAG_KEY)||'[]');
  if(!Array.isArray(value))return [];
  return value.filter((line):line is BagLine=>
   line!==null&&typeof line==='object'
   &&typeof (line as BagLine).productId==='string'
   &&typeof (line as BagLine).option==='string'
   &&Number.isInteger((line as BagLine).quantity)
   &&(line as BagLine).quantity>0&&(line as BagLine).quantity<=10).slice(0,50);
 }catch{return []}
}

export function saveBag(bag:BagLine[]){
 try{localStorage.setItem(BAG_KEY,JSON.stringify(bag))}catch{/* private mode: the bag is per-session */}
}

/** The bag written into a URL, so it can be sent to someone.
 *
 *  Each line is `product~option~quantity`, joined by commas. Only the three
 *  values that identify a line travel: no prices, no names, nothing personal.
 *  Prices and stock are read from the catalogue when the link is opened, so a
 *  shared bag can never quote a price that has since changed. */
export function encodeBag(bag:BagLine[]){
 return bag.map(line=>[line.productId,line.option,line.quantity].map(encodeURIComponent).join('~')).join(',');
}

/** Read a shared bag back, discarding anything malformed. */
export function decodeBag(value:string):BagLine[]{
 return value.split(',').map(part=>{
  const [productId,option,quantity]=part.split('~').map(decodeURIComponent);
  const count=Number(quantity);
  if(!productId||!option||!Number.isInteger(count)||count<1||count>10)return null;
  return {productId,option,quantity:count};
 }).filter((line):line is BagLine=>line!==null).slice(0,50);
}

/** Fold a shared bag into the one already here, so opening a link never
 *  throws away what somebody had already chosen. Ten is the per-line ceiling
 *  the checkout enforces. */
export function mergeBags(current:BagLine[],incoming:BagLine[]):BagLine[]{
 const merged=[...current];
 for(const line of incoming){
  const found=merged.find(item=>item.productId===line.productId&&item.option===line.option);
  if(found)found.quantity=Math.min(10,found.quantity+line.quantity);
  else merged.push({...line});
 }
 return merged.slice(0,50);
}
