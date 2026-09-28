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
 const saving=product.compare_at&&product.compare_at>product.price
  ? Math.round((1-product.price/product.compare_at)*100)
  : 0;
 // A product with one option can go straight in; anything else needs the choice made on its page.
 const only=product.options.length===1?product.options[0]:undefined;
 const buyable=product.in_stock&&Boolean(only?.in_stock);
 return <article className={`product-card${compact?' compact':''}${product.in_stock?'':' is-out'}`}>
  <Link to={`/product/${product.id}`} className="product-photo" aria-label={`View ${product.name}`}>
   <img src={product.image} alt={product.name} loading="lazy" width="600" height="600"/>
   {product.is_preorder?<span className="product-flag preorder">Pre-order</span>:!product.in_stock&&<span className="product-flag out">Sold out</span>}
   {!product.is_preorder&&product.in_stock&&saving>0&&<span className="product-flag save">−{saving}%</span>}
  </Link>
  <div className="product-info">
   {product.brand&&<small className="product-brand">{product.brand}</small>}
   <Link className="product-name" to={`/product/${product.id}`}>{product.name}</Link>
   <p className="product-price">
    <strong>{formatPrice(product.price)}</strong>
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
   : product.in_stock
    ? <Link className="product-add ghost" to={`/product/${product.id}`}>Choose an option</Link>
    : <button type="button" className="product-add" disabled>Sold out</button>}
 </article>;
}
