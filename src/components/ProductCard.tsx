import {useState} from 'react';
import {Link} from 'react-router-dom';
import {Check,Handbag} from '@phosphor-icons/react';
import type {Product} from '../types/catalog';
import {formatPrice} from '../utils/money';
import {useAddToBag} from '../features/cart/context';

/** One product on a shelf: photo, maker, price and whether it can be bought. */
export function ProductCard({product,compact=false}:{product:Product;compact?:boolean}){
 const addToBag=useAddToBag();
 const [added,setAdded]=useState(false);
 const price=product.price;
 const saving=product.compare_at&&product.compare_at>price
  ? Math.round((1-price/product.compare_at)*100)
  : 0;
 // A product with one option can go straight in; anything else needs the
 // choice made on its page.
 const only=product.options.length===1?product.options[0]:undefined;
 const inStock=product.in_stock;
 const buyable=inStock&&Boolean(only?.in_stock);
 const href=`/product/${product.id}`;
 const title=product.name;
 const photo=product.image;
 return <article className={`product-card${compact?' compact':''}${inStock?'':' is-out'}`}>
  <Link to={href} className="product-photo" aria-label={`View ${title}`}>
   <img src={photo} alt={title} loading="lazy" width="600" height="600"/>
   {/* Reserve outranks Pre-order: it changes how the thing is paid for and
       lifts the stock limit, so it is the louder promise of the two. A
       reserved product never reads as sold out. */}
   {product.is_reserve?<span className="product-flag reserve">Reserve</span>
    :product.is_preorder?<span className="product-flag preorder">Pre-order</span>
    :!inStock&&<span className="product-flag out">Sold out</span>}
   {!product.is_reserve&&!product.is_preorder&&inStock&&saving>0&&<span className="product-flag save">−{saving}%</span>}
  </Link>
  <div className="product-info">
   {product.brand&&<small className="product-brand">{product.brand}</small>}
   <Link className="product-name" to={href}>{title}</Link>
   <p className="product-price">
    <strong>{formatPrice(price)}</strong>
    {saving>0&&<s>{formatPrice(product.compare_at as number)}</s>}
   </p>
  </div>
  {/* Outside the info block so an auto top margin pins it to the card floor:
      names run to one or two lines, and the buttons still line up across a row. */}
  {buyable
   ? <button type="button" className={`product-add${added?' is-added':''}`}
             onClick={()=>{addToBag({productId:product.id,option:(only as {id:string}).id,quantity:1});setAdded(true)}}>
      {/* The toast in the header is the live announcement, so this swap is decorative. */}
      <span className="product-add-label"><Handbag size={16}/> Add to cart</span>
      <span className="product-add-done" aria-hidden="true"><Check size={16} weight="bold"/> Added</span>
     </button>
   : inStock
    ? <Link className="product-add ghost" to={href}>Choose an option</Link>
    : <button type="button" className="product-add" disabled>Sold out</button>}
 </article>;
}
