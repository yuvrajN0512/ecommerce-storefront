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
