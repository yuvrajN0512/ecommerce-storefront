import {Link} from 'react-router-dom';
import type {Product} from '../types/catalog';
import {formatPrice} from '../utils/money';

/** One product on a shelf: photo, maker, price and whether it can be bought. */
export function ProductCard({product,compact=false}:{product:Product;compact?:boolean}){
 const saving=product.compare_at&&product.compare_at>product.price
  ? Math.round((1-product.price/product.compare_at)*100)
  : 0;
 return <article className={`product-card${compact?' compact':''}${product.in_stock?'':' is-out'}`}>
  <Link to={`/product/${product.id}`} className="product-photo" aria-label={`View ${product.name}`}>
   <img src={product.image} alt={product.name} loading="lazy" width="600" height="600"/>
   {!product.in_stock&&<span className="product-flag out">Sold out</span>}
   {product.in_stock&&saving>0&&<span className="product-flag save">−{saving}%</span>}
  </Link>
  <div className="product-info">
   {product.brand&&<small className="product-brand">{product.brand}</small>}
   <Link className="product-name" to={`/product/${product.id}`}>{product.name}</Link>
   <p className="product-price">
    <strong>{formatPrice(product.price)}</strong>
    {saving>0&&<s>{formatPrice(product.compare_at as number)}</s>}
   </p>
  </div>
 </article>;
}
