import {useEffect,useRef,useState,type FormEvent} from 'react';
import {useAccountContext} from '../features/account/context';
import {deliveryEstimate as estimate,isDated,type DeliveryTiming} from '../utils/delivery';
import {Link,useLocation,useNavigate} from 'react-router-dom';
import {ArrowLeft,ArrowRight,DeviceMobile,Handbag,PhoneCall} from '@phosphor-icons/react';
import type {BagLine,Product} from '../types/catalog';
import {formatPrice} from '../utils/money';
import {randomId} from '../utils/id';

type Address={name:string;phone:string;address:string;city:string;state:string;pincode:string};
// 'manual' is "pay later": the team contacts the customer to collect payment,
// by bank transfer, UPI or cash, and nothing is dispatched until it arrives.
// A cart holding a preorder can only pay later; the server enforces it too.
type PaymentMethod='online'|'manual';
const initialAddress:Address={name:'',phone:'',address:'',city:'',state:'',pincode:''};
const fields:{name:keyof Address;label:string;type?:string;autoComplete:string;pattern?:string;title?:string;full?:boolean}[]=[
 {name:'name',label:'Full name',autoComplete:'name'},
 {name:'phone',label:'Mobile number',type:'tel',autoComplete:'tel',pattern:'[0-9]{10}',title:'Enter a 10-digit mobile number'},
 {name:'pincode',label:'PIN code (6 digits)',autoComplete:'postal-code',pattern:'[0-9]{6}',title:'Enter a 6-digit PIN code'},
 {name:'address',label:'Street address',autoComplete:'street-address',full:true},
 {name:'city',label:'City',autoComplete:'address-level2'},
 {name:'state',label:'State',autoComplete:'address-level1'}
];
const methods=[
 {id:'online',name:'Pay online',detail:'UPI, card or net banking, secured by Razorpay.',Icon:DeviceMobile},
 {id:'manual',name:'Pay later',detail:'Place the order now. Our team will call or message you to collect payment before dispatch.',Icon:PhoneCall}
] as const;

type Parcel={profile:string;zone:string;method:string;fee_paise:number;
 min_delivery_days:number|null;max_delivery_days:number|null};
type Quote={subtotal_paise:number;discount_paise:number;shipping_paise:number;total_paise:number;
 online_available:boolean;manual_available:boolean;
 manual_required?:boolean;reserve_required?:boolean;
 deliverable?:boolean;shipping_parcels?:Parcel[];shipping_method?:string;shipping_zone?:string;
 estimated_min_days?:number|null;estimated_max_days?:number|null;
 delivery_mode?:DeliveryMode;delivery_options?:DeliveryOptions;
 delivery_estimate?:DeliveryTiming['delivery_estimate']};
type DeliveryMode='ship'|'local'|'pickup';
type PickupOffer={mode:'pickup';location_id:number;name:string;fee_paise:number;address:string;
 hours:string;instructions:string;ready_hours:number|null};
type LocalOffer={mode:'local';location_id:number;name:string;fee_paise:number;
 estimated_time:string;instructions:string;minimum_order_paise:number};
type DeliveryOptions={ship:{available:boolean;fee_paise:number|null;method:string};
 local:LocalOffer[];pickup:PickupOffer[]};
function methodAvailable(quote:Quote|undefined|null,id:PaymentMethod){return id==='manual'?!!quote?.manual_available:!!quote?.online_available}
type PlacedOrder={number:string;order_id:string;status:string;payment_method:PaymentMethod;payment_status:string;total_paise:number;razorpay_key_id?:string;razorpay_order_id?:string};
type RazorpayResult={razorpay_order_id:string;razorpay_payment_id:string;razorpay_signature:string};
type RazorpayWindow=Window&{Razorpay?:new(options:Record<string,unknown>)=>{open:()=>void;on:(name:string,callback:(data:unknown)=>void)=>void}};
async function loadRazorpay(){if((window as RazorpayWindow).Razorpay)return;await new Promise<void>((resolve,reject)=>{const script=document.createElement('script');script.src='https://checkout.razorpay.com/v1/checkout.js';script.onload=()=>resolve();script.onerror=()=>reject(new Error('Razorpay checkout could not load.'));document.head.appendChild(script)})}
async function post<T>(path:string,body:unknown,key?:string):Promise<T>{const csrf=document.cookie.split('; ').find(part=>part.startsWith('csrftoken='))?.split('=')[1]||'';const response=await fetch(`/api/v1/${path}`,{method:'POST',credentials:'include',headers:{'Content-Type':'application/json',...(csrf?{'X-CSRFToken':decodeURIComponent(csrf)}:{}),...(key?{'Idempotency-Key':key}:{})},body:JSON.stringify(body)});const data=await response.json().catch(()=>({detail:'The store could not respond.'}));if(!response.ok)throw new Error(typeof data.detail==='string'?data.detail:Object.values(data).flat().join(' ')||'Please try again.');return data as T}
export function Checkout({products,bag,onPlaced}:{products:Product[];bag:BagLine[];onPlaced:()=>void}){
 const confirmation=useRef<HTMLDialogElement>(null);
 const [popupOpen,setPopupOpen]=useState(false);
 useEffect(()=>{if(popupOpen)confirmation.current?.showModal()},[popupOpen]);
 const {account,ready:accountReady,error:accountError}=useAccountContext();
 // The account remembers the last number ordered to, so a returning customer
 // does not retype it. Everything else is per-delivery and stays blank.
 const [address,setAddress]=useState<Address>(initialAddress);
 const [addressReady,setAddressReady]=useState(false);
 const [method,setMethod]=useState<PaymentMethod|null>(null);
 // How the basket reaches them. Posting unless they say otherwise, which is
 // what an order has always meant here.
 const [deliveryMode,setDeliveryMode]=useState<DeliveryMode>('ship');
 const [deliveryLocation,setDeliveryLocation]=useState<number|null>(null);
 // Ticked by default at the store owner's instruction (26 September 2026). Meta's
 // WhatsApp Business policy expects an explicit opt-in, so the customer can still
 // clear it before placing the order and the wording says what they are agreeing to.
 const [whatsappOptIn,setWhatsappOptIn]=useState(true);
 const [quote,setQuote]=useState<Quote|null>(null),[coupon,setCoupon]=useState(''),[busy,setBusy]=useState(false),[failure,setFailure]=useState(''),[placed,setPlaced]=useState<PlacedOrder|null>(null);
 const [orderKey]=useState(()=>randomId());
 const location=useLocation(),navigate=useNavigate();
 const step=location.pathname.endsWith('/payment')?'payment':location.pathname.endsWith('/review')?'review':'delivery';
 const total=bag.reduce((sum,line)=>sum+(products.find(p=>p.id===line.productId)?.price||0)*line.quantity,0);
 useEffect(()=>{if(step!=='delivery'&&!addressReady)navigate('/checkout',{replace:true});else if(step==='review'&&!method)navigate('/checkout/payment',{replace:true})},[step,addressReady,method,navigate]);
 const manualRequired=quote?.manual_required??bag.some(line=>products.find(p=>p.id===line.productId)?.is_preorder);
 const paymentMethods=methods.filter(option=>manualRequired?option.id==='manual':option.id!=='manual'||quote?.manual_available);
 const cart=bag.map(line=>({productId:line.productId,option:line.option,quantity:line.quantity}));
 async function getQuote(code=coupon){const next=await post<Quote>('checkout/quote/',{items:cart,pincode:address.pincode,state:address.state,coupon_code:code,delivery_mode:deliveryMode,pickup_location:deliveryMode==='pickup'?deliveryLocation:null,delivery_location:deliveryMode==='local'?deliveryLocation:null});setQuote(next);/* A basket can lose a payment method between visits to this step, because a   preorder or a reserved product withdraws online payment. A preorder settles   on Pay later outright; otherwise drop a choice that is no longer on offer   rather than leaving Continue dead with the reason off screen. */if(next.manual_required)setMethod('manual');else setMethod(current=>current&&!methodAvailable(next,current)?null:current);return next}
 async function continueToPayment(event:FormEvent<HTMLFormElement>){event.preventDefault();setFailure('');{setBusy(true);let priced:Quote;try{priced=await getQuote()}catch(e){setFailure((e as Error).message);setBusy(false);return}setBusy(false);/* Nothing in the shop's rates covers this address, so there is no price to   charge. Said here, at the address that caused it, rather than two steps   later at a Place order button that simply refuses. */if(priced.deliverable===false){setFailure('We cannot deliver to that address yet. Check the PIN code and state, or contact us and we will try to arrange it.');return}}setAddressReady(true);navigate('/checkout/payment');window.scrollTo(0,0)}
 /* Changing how it travels changes what it costs, so the figure in the
    summary is taken again rather than left showing the previous choice. */
 function chooseDelivery(mode:DeliveryMode,locationId:number|null){
  setDeliveryMode(mode);setDeliveryLocation(locationId);setFailure('');
  setBusy(true);
  void post<Quote>('checkout/quote/',{items:cart,pincode:address.pincode,state:address.state,
   coupon_code:coupon,delivery_mode:mode,
   pickup_location:mode==='pickup'?locationId:null,
   delivery_location:mode==='local'?locationId:null})
   .then(next=>{setQuote(next);if(next.manual_required)setMethod('manual');else setMethod(current=>current&&!methodAvailable(next,current)?null:current)})
   .catch(e=>setFailure((e as Error).message))
   .finally(()=>setBusy(false));
 }
 function continueToReview(){if(!method)return;navigate('/checkout/review');window.scrollTo(0,0)}
 async function placeOrder(){if(!method)return;setBusy(true);setFailure('');try{const next=await post<PlacedOrder>('orders/',{items:cart,pincode:address.pincode,name:address.name,phone:address.phone,address:address.address,city:address.city,state:address.state,payment_method:method,coupon_code:coupon,whatsapp_opt_in:whatsappOptIn,delivery_mode:deliveryMode,pickup_location:deliveryMode==='pickup'?deliveryLocation:null,delivery_location:deliveryMode==='local'?deliveryLocation:null},orderKey);if(method!=='online'){setPlaced(next);if(manualRequired)setPopupOpen(true);onPlaced();return}if(!next.razorpay_order_id||!next.razorpay_key_id)throw new Error('Razorpay is not configured for this order.');await loadRazorpay();const Razorpay=(window as RazorpayWindow).Razorpay;if(!Razorpay)throw new Error('Razorpay checkout could not load.');const payment=new Razorpay({key:next.razorpay_key_id,amount:next.total_paise,currency:'INR',name:'3D Evolution',description:`Order ${next.number}`,order_id:next.razorpay_order_id,prefill:{name:address.name,contact:address.phone},modal:{ondismiss:()=>setFailure('Payment was not completed. You can try again before this order expires.')},handler:async(result:RazorpayResult)=>{setBusy(true);try{const verified=await post<PlacedOrder>('payments/razorpay/verify/',result);setPlaced({...verified,payment_method:method,payment_status:'paid'});onPlaced()}catch(e){setFailure((e as Error).message)}finally{setBusy(false)}}});payment.on('payment.failed',()=>setFailure('Payment failed. Please try again.'));payment.open()}catch(e){setFailure((e as Error).message)}finally{setBusy(false)}}
 if(placed)return <main className="page-wrap checkout-page"><dialog ref={confirmation} className="preorder-confirmation" aria-labelledby="preorder-confirmation-title" onClose={()=>setPopupOpen(false)}><h2 id="preorder-confirmation-title">We will contact you soon</h2><p>Your preorder {placed.number} has been received. Our team will contact you to confirm availability and collect payment.</p><p>No payment has been collected.</p><button className="button" autoFocus onClick={()=>confirmation.current?.close()}>Got it</button></dialog><div className="empty-state"><h1>Order placed.</h1><p>Your 3D Evolution order <strong>{placed.number}</strong> has been received. Total: {formatPrice(placed.total_paise/100)}. Please save this number for your records.</p><p>Payment: {placed.payment_method==='manual'?`pay later. Our team will contact you on ${address.phone} to collect payment before dispatch`:'paid online'}.</p><Link className="button" to="/account">See your orders <ArrowRight/></Link><p><Link to="/shop">Continue shopping</Link></p></div></main>;
 // Ordering needs an account, so the ask comes before the form rather than
 // after it: finding out at the end would cost the customer everything they
 // had just typed.
 if(!accountReady)return <main className="page-wrap checkout-page"><p className="checkout-step-intro">Checking your account…</p></main>;
 if(!account)return <main className="page-wrap checkout-page">
  <Link to="/bag" className="breadcrumb"><ArrowLeft size={18}/> Back to bag</Link>
  <div className="checkout-gate">
   <h1>Sign in to check out</h1>
   <p>Your order, its updates and your delivery details are kept with your account.</p>
   <Link className="button" to="/signin?next=/checkout">Sign in or create account</Link>
   {accountError&&<p className="checkout-gate-error" role="alert">{accountError}</p>}
   <Link className="checkout-gate-back" to="/bag">Back to your bag</Link>
  </div>
 </main>;
 if(!bag.length)return <main className="page-wrap"><div className="empty-state"><Handbag size={44} weight="light"/><h1>Your bag is empty.</h1><p>Add something you love before checking out.</p><Link className="button" to="/shop">Browse the collection <ArrowRight/></Link></div></main>;
 return <main className="page-wrap checkout-page">
  <Link to="/bag" className="breadcrumb"><ArrowLeft size={18}/> Back to bag</Link>
  <p className="eyebrow">SIGNED IN AS {account.email.toUpperCase()}</p><h1>Checkout</h1>
  <nav className="checkout-steps" aria-label="Checkout progress"><span className={step==='delivery'?'active':'done'}><b>1</b> Delivery</span><span className={step==='payment'?'active':step==='review'?'done':''}><b>2</b> Payment</span><span className={step==='review'?'active':''}><b>3</b> Review</span></nav>
  <div className="checkout-layout"><div>{failure&&<p className="error" role="alert">{failure}</p>}
   {step==='delivery'&&<form className="checkout-form" onSubmit={continueToPayment}><p className="eyebrow">STEP 1 OF 3</p><h2>Delivery address</h2><p className="checkout-step-intro">Where should we send your order? You can check everything before continuing.</p><div className="checkout-fields">{fields.map(field=><label className={field.full?'full':''} key={field.name}>{field.label}<input name={field.name} type={field.type||'text'} autoComplete={field.autoComplete} inputMode={field.name==='phone'||field.name==='pincode'?'numeric':undefined} pattern={field.pattern} title={field.title} maxLength={field.name==='pincode'?6:undefined} value={address[field.name]} onChange={event=>{setAddress(current=>({...current,[field.name]:field.name==='pincode'?event.target.value.replace(/\D/g,'').slice(0,6):event.target.value}));setAddressReady(false)}} required minLength={field.name==='name'?2:undefined}/></label>)}</div><button className="button checkout-review-button" type="submit" disabled={busy}>{busy?"Checking delivery…":"Continue to payment"} <ArrowRight size={19}/></button><p className="sample-note">{"Your PIN and cart will be checked against live inventory before payment selection."}</p></form>}
   {step==='payment'&&<section className="checkout-form payment-page"><p className="eyebrow">STEP 2 OF 3</p><h2>How should we get it to you?</h2><div className="delivery-modes" role="radiogroup" aria-label="Delivery method">{quote?.delivery_options?.ship.available&&<label className={deliveryMode==='ship'?'delivery-mode selected':'delivery-mode'}><input type="radio" name="delivery-mode" checked={deliveryMode==='ship'} disabled={busy} onChange={()=>chooseDelivery('ship',null)}/><span><strong>{quote.delivery_options.ship.method||'Delivery by courier'}</strong><small>{isDated(quote)?`Arrives ${estimate(quote)}`:estimate(quote)?`Estimated ${estimate(quote)} after dispatch`:'Sent to your address'}</small></span><b>{quote.delivery_options.ship.fee_paise?formatPrice(quote.delivery_options.ship.fee_paise/100):'Free'}</b></label>}{quote?.delivery_options?.local.map(offer=><label key={`local-${offer.location_id}`} className={deliveryMode==='local'&&deliveryLocation===offer.location_id?'delivery-mode selected':'delivery-mode'}><input type="radio" name="delivery-mode" checked={deliveryMode==='local'&&deliveryLocation===offer.location_id} disabled={busy} onChange={()=>chooseDelivery('local',offer.location_id)}/><span><strong>{offer.name}</strong><small>{offer.estimated_time||'Delivered by us'}</small></span><b>{offer.fee_paise?formatPrice(offer.fee_paise/100):'Free'}</b></label>)}{quote?.delivery_options?.pickup.map(offer=><label key={`pickup-${offer.location_id}`} className={deliveryMode==='pickup'&&deliveryLocation===offer.location_id?'delivery-mode selected':'delivery-mode'}><input type="radio" name="delivery-mode" checked={deliveryMode==='pickup'&&deliveryLocation===offer.location_id} disabled={busy} onChange={()=>chooseDelivery('pickup',offer.location_id)}/><span><strong>{offer.name}</strong><small>{[offer.address,offer.hours].filter(Boolean).join(' · ')||'Collect in person'}</small></span><b>Free</b></label>)}</div>{quote&&!quote.delivery_options?.ship.available&&(quote.delivery_options?.pickup.length||quote.delivery_options?.local.length)?<p className="sample-note">We cannot post to that address, but the options above are still open to you.</p>:null}<h2 className="checkout-pay-heading">Choose a payment method</h2><p className="checkout-step-intro">{manualRequired?"Preorders are paid later. We will contact you soon after you place your order.":"Pay securely through Razorpay, or choose another option below."}</p><div className="payment-methods" role="radiogroup" aria-label="Payment method">{paymentMethods.filter(option=>methodAvailable(quote,option.id)).map(option=><label className={method===option.id?'payment-method selected':'payment-method'} key={option.id}><input type="radio" name="payment-method" value={option.id} checked={method===option.id} disabled={!methodAvailable(quote,option.id)} onChange={()=>setMethod(option.id)}/><span className="payment-icon"><option.Icon size={25} weight="light"/></span><span><strong>{option.name}</strong><small>{option.detail}</small></span></label>)}</div>{quote&&!paymentMethods.some(option=>methodAvailable(quote,option.id))&&<p className="sample-note">No payment method is available for this basket right now. Please contact us and we will take the order by hand.</p>}{quote?.reserve_required&&<p className="sample-note">Your basket holds a reserved product. Reserved items are held for you and paid once our team contacts you, so online payment is not offered on this order.</p>}<div className="payment-actions"><button className="button checkout-review-button" type="button" disabled={!method} onClick={continueToReview}>Continue to review <ArrowRight size={19}/></button><button className="text-button" type="button" onClick={()=>navigate('/checkout')}>Back to delivery</button></div><p className="sample-note">{manualRequired?"Our team will arrange payment with you when we get in touch.":"Online payments open in Razorpay. Availability follows the store checkout settings."}</p></section>}
   {step==='review'&&<section className="checkout-review"><p className="eyebrow">STEP 3 OF 3</p><h2>Review your order</h2><div className="review-block"><div className="review-block-head"><h3>Delivery address</h3><button className="text-button" onClick={()=>navigate('/checkout')}>Edit</button></div><p><strong>{address.name}</strong><br/>{address.address}<br/>{address.city}, {address.state} {address.pincode}<br/>{address.phone}</p></div>{quote&&<div className="review-block"><h3>Delivery</h3><p>{quote.shipping_parcels&&quote.shipping_parcels.length>1?`${quote.shipping_parcels.length} parcels, sent separately`:(quote.shipping_method||"Standard delivery")}{quote.shipping_zone?<><br/><small>{quote.shipping_zone}</small></>:null}{estimate(quote)?<><br/><small>{isDated(quote)?`Arrives ${estimate(quote)}`:`Estimated ${estimate(quote)} after dispatch`}</small></>:null}</p>{quote.shipping_parcels&&quote.shipping_parcels.length>1&&<ul className="checkout-parcels">{quote.shipping_parcels.map(parcel=><li key={parcel.profile}><span>{parcel.method}<small>{parcel.profile}</small></span><strong>{parcel.fee_paise?formatPrice(parcel.fee_paise/100):"Free"}</strong></li>)}</ul>}</div>}<div className="review-block"><div className="review-block-head"><h3>Payment method</h3><button className="text-button" onClick={()=>navigate('/checkout/payment')}>Change</button></div><p>{methods.find(option=>option.id===method)?.name}</p></div><div className="checkout-preview-note">{manualRequired?"Check your details before placing your preorder. We will contact you soon to arrange payment.":"Check your address and total before placing this order. Online payment opens in Razorpay."}</div>{<div className="review-block"><h3>Coupon code</h3><div className="coupon-entry"><input aria-label="Coupon code" value={coupon} onChange={e=>setCoupon(e.target.value.toUpperCase())} placeholder="Enter code"/><button className="text-button" disabled={busy} onClick={()=>{setBusy(true);setFailure('');void getQuote().catch(e=>setFailure((e as Error).message)).finally(()=>setBusy(false))}}>Apply</button></div></div>}<label className="checkout-whatsapp-consent"><input type="checkbox" checked={whatsappOptIn} onChange={event=>setWhatsappOptIn(event.target.checked)}/><span>I agree to receive 3D Evolution order and delivery updates on WhatsApp at this mobile number. Untick to opt out; no marketing messages.</span></label><button className="button checkout-review-button" disabled={busy||!method||!methodAvailable(quote,method)} type="button" onClick={()=>void placeOrder()}>{busy?"Placing order…":manualRequired?"Place preorder":method==="manual"?"Place order, pay later":"Pay with Razorpay"}</button></section>}
  </div><aside className="order-summary checkout-summary"><h2>Order summary</h2>{bag.map(line=>{const product=products.find(p=>p.id===line.productId);return product?<div className="checkout-line" key={`${line.productId}-${line.option}`}><span>{product.name}<small>{[line.option,`Qty ${line.quantity}`].filter(Boolean).join(" · ")}</small></span><strong>{formatPrice(product.price*line.quantity)}</strong></div>:null})}<div className="checkout-total"><span>Subtotal</span><strong>{formatPrice(quote?quote.subtotal_paise/100:total)}</strong></div>{quote&&<><div className="checkout-total"><span>Discount</span><strong>−{formatPrice(quote.discount_paise/100)}</strong></div><div className="checkout-total"><span>Shipping{quote.shipping_method?<small className="checkout-ship-method">{quote.shipping_method}</small>:null}</span><strong>{quote.shipping_paise?formatPrice(quote.shipping_paise/100):"Free"}</strong></div>{estimate(quote)&&<div className="checkout-total checkout-eta"><span>{isDated(quote)?"Arrives by":"Estimated delivery"}</span><strong>{estimate(quote)}</strong></div>}<div className="checkout-total"><span>Total</span><strong>{formatPrice(quote.total_paise/100)}</strong></div></>}<p>{"Final total is confirmed by the backend at order placement."}</p></aside></div>
 </main>;
}



