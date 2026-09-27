import {useCallback,useEffect,useState,type FormEvent} from 'react';
import {ArrowLeft,ArrowRight,ArrowClockwise,CaretDown,ClipboardText,MagnifyingGlass,Money,Printer,Truck,WarningCircle} from '@phosphor-icons/react';
import './AdminOrderManager.css';

type Api=<T>(path:string,method?:string,body?:unknown)=>Promise<T>;
type Page<T>={count:number;next:string|null;results:T[]};
type Item={sku:string;name:string;size:string;color:string;quantity:number;unit_price_paise:number;line_total_paise:number};
type Order={id:number;number:string;guest_name:string;mobile:string;street_address:string;city:string;state:string;pincode:string;status:string;payment_method:string;payment_status:string;subtotal_paise:number;discount_paise:number;coupon_code:string;shipping_paise:number;total_paise:number;icarry_shipment_id:string;tracking_number:string;tracking_url:string;manual_payment_reference:string;staff_note:string;created_at:string;items:Item[]};
const money=(paise:number)=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:0}).format(paise/100);
const date=(value:string)=>new Date(value).toLocaleString('en-IN',{day:'2-digit',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'});
const label=(value:string)=>value.replaceAll('_',' ');
const methodLabel=(value:string)=>value==='cod'?'COD':value==='online'?'Online':value==='manual'?'Manual':label(value);
const shortDate=(value:string)=>new Date(value).toLocaleDateString('en-IN',{day:'2-digit',month:'short',year:'2-digit'});
/** What the warehouse sees, derived from the order's stage. */
const FULFILMENT:Record<string,string>={placed:'Unfulfilled',confirmed:'Unfulfilled',processing:'In progress',
 on_hold:'On hold',packed:'Fulfilled',shipped:'Shipped',delivered:'Delivered',cancelled:'Cancelled',
 returned:'Returned',refunded:'Refunded'};
const PAYMENT:Record<string,string>={cod_due:'COD due',pending:'Pending',paid:'Paid',failed:'Failed',refunded:'Refunded'};
const units=(items:Item[])=>items.reduce((total,item)=>total+item.quantity,0);
/** The outcomes staff pick; each one is walked to through the allowed stages. */
const MARK_AS:{label:string;status:string}[]=[
 {label:'In progress',status:'processing'},
 {label:'Fulfilled',status:'packed'},
 {label:'On hold',status:'on_hold'},
 {label:'Delivered',status:'delivered'},
];
const nextStatus:Record<string,string>={placed:'confirmed',confirmed:'processing',processing:'packed',packed:'shipped',shipped:'delivered'};
const views=[['all','All orders'],['open','To fulfil'],['placed','New'],['shipped','Shipped'],['delivered','Delivered'],['cancelled','Cancelled'],['returns','Returns']];

export function OrderManager({api}:{api:Api}){
 const [rows,setRows]=useState<Order[]>([]),[selected,setSelected]=useState<Order|null>(null);
 const [view,setView]=useState('all'),[draftSearch,setDraftSearch]=useState(''),[search,setSearch]=useState('');
 const [payment,setPayment]=useState(''),[method,setMethod]=useState(''),[page,setPage]=useState(1);
 const [count,setCount]=useState(0),[hasNext,setHasNext]=useState(false),[busy,setBusy]=useState(false),[loading,setLoading]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const [chosen,setChosen]=useState<number[]>([]),[markOpen,setMarkOpen]=useState(false),[working,setWorking]=useState(false);
 const [tracking,setTracking]=useState(''),[manualRef,setManualRef]=useState('');
 const [stateCode,setStateCode]=useState(''),[weight,setWeight]=useState(''),[length,setLength]=useState(''),[width,setWidth]=useState(''),[height,setHeight]=useState('');
 const load=useCallback(async()=>{
  setLoading(true);setError('');
  try{const params=new URLSearchParams({page:String(page)});if(view!=='all')params.set('status',view);if(search)params.set('search',search);if(payment)params.set('payment',payment);if(method)params.set('method',method);
   const data=await api<Page<Order>>(`orders/?${params}`);setRows(data.results);setCount(data.count);setHasNext(Boolean(data.next));
   setChosen(current=>current.filter(id=>data.results.some(order=>order.id===id)));
  }catch(e){setError((e as Error).message)}finally{setLoading(false)}
 },[api,view,search,payment,method,page]);
 useEffect(()=>{const timer=setTimeout(()=>void load(),0);return()=>clearTimeout(timer)},[load]);
 const allSelected=rows.length>0&&chosen.length===rows.length;
 function toggleAll(){setChosen(allSelected?[]:rows.map(order=>order.id))}
 function toggleOne(id:number){setChosen(list=>list.includes(id)?list.filter(value=>value!==id):[...list,id])}
 /** Open one printable page holding every selected order summary. */
 function printSelected(){
  const page=window.open(`/api/v1/staff/orders/invoices/?ids=${chosen.join(',')}`,'_blank','noopener');
  if(!page)setError('Your browser blocked the print window. Allow pop-ups for this site and try again.');
 }
 /** Report what moved and what did not, rather than claiming a clean sweep. */
 function report(done:{number:string}[],skipped:{number:string;reason:string}[],verb:string){
  setNotice(done.length?`${done.length} ${done.length===1?'order':'orders'} ${verb}.`:'');
  setError(skipped.length?`${skipped.length} not ${verb}: ${skipped.map(row=>`${row.number} — ${row.reason}`).join(' · ')}`:'');
  if(done.length)setChosen([]);
 }
 async function markAs(option:{label:string;status:string}){
  setMarkOpen(false);setWorking(true);setNotice('');setError('');
  try{
   const result=await api<{updated:{number:string;status:string}[];skipped:{number:string;reason:string}[]}>(
    'orders/bulk-transition/','POST',{ids:chosen,status:option.status});
   report(result.updated,result.skipped,`marked ${option.label.toLowerCase()}`);
   await load();
  }catch(e){setError((e as Error).message)}finally{setWorking(false)}
 }
 async function capture(){
  setWorking(true);setNotice('');setError('');
  try{
   const result=await api<{captured:{number:string}[];skipped:{number:string;reason:string}[]}>(
    'orders/bulk-capture/','POST',{ids:chosen});
   report(result.captured,result.skipped,'captured');
   await load();
  }catch(e){setError((e as Error).message)}finally{setWorking(false)}
 }
 function open(order:Order){setSelected(order);setTracking(order.tracking_number);setManualRef('');setNotice('');setError('')}
 async function reloadSelected(id:number){setSelected(await api<Order>(`orders/${id}/`));await load()}
 async function advance(status:string){if(!selected)return;setBusy(true);setError('');setNotice('');try{await api<Order>(`orders/${selected.id}/transition/`,'POST',{status,...(status==='shipped'?{tracking_number:tracking.trim()}:{})});await reloadSelected(selected.id);setNotice(`Order marked ${status}.`)}catch(e){setError((e as Error).message)}finally{setBusy(false)}}
 /** Record money that arrived outside the store, against its reference. */
 async function recordManual(){
  if(!selected)return;
  const reference=manualRef.trim();
  if(!reference){setError('Enter the bank, UPI or receipt reference for this payment.');return}
  setBusy(true);setError('');setNotice('');
  try{
   await api<Order>(`orders/${selected.id}/record-manual-payment/`,'POST',{reference});
   await reloadSelected(selected.id);setManualRef('');setNotice('Manual payment recorded.');
  }catch(e){setError((e as Error).message)}finally{setBusy(false)}
 }
 async function collect(){if(!selected)return;setBusy(true);setError('');setNotice('');try{await api<Order>(`orders/${selected.id}/collect_cod/`,'POST');await reloadSelected(selected.id);setNotice('COD collection recorded.')}catch(e){setError((e as Error).message)}finally{setBusy(false)}}
 async function bookShipment(event:FormEvent){event.preventDefault();if(!selected)return;setBusy(true);setError('');setNotice('');try{await api<Order>(`orders/${selected.id}/book_icarry/`,'POST',{state_code:stateCode,weight_grams:Number(weight),length_cm:Number(length),width_cm:Number(width),height_cm:Number(height)});await reloadSelected(selected.id);setNotice('Shipment booked with iCarry. Review the AWB before dispatch.')}catch(e){setError((e as Error).message)}finally{setBusy(false)}}
 function submitSearch(event:FormEvent){event.preventDefault();setPage(1);setSearch(draftSearch.trim())}
 const step=selected&&nextStatus[selected.status];
 return <div className="yorders">
  {selected?<>
   <div className="yorders-detail-head"><button className="yorders-back" onClick={()=>{setSelected(null);setError('');setNotice('')}}><ArrowLeft size={17}/> All orders</button><div><div><p className="yorders-kicker">ORDER DETAILS</p><h2>{selected.number}</h2><span className={`yorders-pill ${selected.status}`}>{FULFILMENT[selected.status]||label(selected.status)}</span><span className={`yorders-pill payment ${selected.payment_status}`}>{PAYMENT[selected.payment_status]||label(selected.payment_status)}</span></div><p>Placed {date(selected.created_at)}</p></div><a className="yorders-outline" href={`/api/v1/staff/orders/${selected.id}/invoice/`} target="_blank" rel="noreferrer"><Printer size={17}/> Print order summary</a></div>
   {error&&<p className="adm-alert" role="alert"><WarningCircle size={18}/>{error}</p>}{notice&&<p className="adm-success" role="status">{notice}</p>}
   <div className="yorders-detail-grid"><div className="yorders-main">
    <section className="yorders-panel"><div className="yorders-panel-title"><div><p className="yorders-kicker">FULFILMENT</p><h3>{FULFILMENT[selected.status]||label(selected.status)}</h3></div><Truck size={22}/></div><div className="yorders-flow">{['placed','confirmed','processing','packed','shipped','delivered'].map((state,index)=><span key={state} className={['placed','confirmed','processing','packed','shipped','delivered'].indexOf(selected.status)>=index?'done':''}>{label(state)}</span>)}</div>{selected.tracking_number&&<p className="yorders-tracking">Tracking number <strong>{selected.tracking_number}</strong></p>}{selected.tracking_url&&<p><a href={selected.tracking_url} target="_blank" rel="noreferrer">Track with iCarry ↗</a></p>}{["confirmed","processing","packed"].includes(selected.status)&&!selected.icarry_shipment_id&&<form className="yorders-icarry" onSubmit={event=>void bookShipment(event)}><strong>Book with iCarry</strong><p>Enter the parcel details and two-letter iCarry state code before booking.</p><div><input aria-label="iCarry state code" placeholder="State code (e.g. TN)" value={stateCode} maxLength={2} onChange={event=>setStateCode(event.target.value.toUpperCase())} required/><input aria-label="Parcel weight in grams" type="number" min="1" placeholder="Weight (g)" value={weight} onChange={event=>setWeight(event.target.value)} required/><input aria-label="Parcel length in cm" type="number" min="1" placeholder="Length (cm)" value={length} onChange={event=>setLength(event.target.value)} required/><input aria-label="Parcel width in cm" type="number" min="1" placeholder="Width (cm)" value={width} onChange={event=>setWidth(event.target.value)} required/><input aria-label="Parcel height in cm" type="number" min="1" placeholder="Height (cm)" value={height} onChange={event=>setHeight(event.target.value)} required/></div><button className="adm-primary" disabled={busy}>Book shipment</button></form>}{step&&selected.payment_status!=='pending'&&<div className="yorders-actions">{step==='shipped'&&<label>Tracking number<input value={tracking} onChange={event=>setTracking(event.target.value)} placeholder="Enter courier tracking number"/></label>}<button className="adm-primary" disabled={busy||(step==='shipped'&&!tracking.trim())} onClick={()=>void advance(step)}>Mark {step} <ArrowRight size={16}/></button></div>}{selected.payment_status==='pending'&&<p className="yorders-muted">Review this payment in Payments before fulfilment.</p>}{selected.payment_method==='cod'&&['placed','confirmed','processing','packed'].includes(selected.status)&&<button className="yorders-danger" disabled={busy} onClick={()=>{if(window.confirm(`Cancel ${selected.number} and restore its inventory?`))void advance('cancelled')}}>Cancel order and restore stock</button>}</section>
    <section className="yorders-panel"><div className="yorders-panel-title"><div><p className="yorders-kicker">PURCHASE</p><h3>Items · {selected.items.reduce((total,item)=>total+item.quantity,0)}</h3></div></div><div className="yorders-items">{selected.items.map((item,index)=><div key={`${item.sku}-${index}`}><div className="yorders-item-icon"><ClipboardText size={21}/></div><div><strong>{item.name}</strong><small>{item.sku} · {item.size} · {item.color}</small><small>{item.quantity} × {money(item.unit_price_paise)}</small></div><b>{money(item.line_total_paise)}</b></div>)}</div><div className="yorders-totals"><div><span>Subtotal</span><b>{money(selected.subtotal_paise)}</b></div><div><span>Discount {selected.coupon_code&&`· ${selected.coupon_code}`}</span><b>−{money(selected.discount_paise)}</b></div><div><span>Shipping</span><b>{money(selected.shipping_paise)}</b></div><div className="total"><span>Total</span><b>{money(selected.total_paise)}</b></div></div></section>
   </div><aside className="yorders-aside"><section className="yorders-panel"><p className="yorders-kicker">PAYMENT</p><h3>{selected.payment_method==='cod'?'Cash on delivery':selected.payment_method==='manual'?'Manual payment':'Online payment'}</h3><p>Payment status <strong className={`yorders-pill payment ${selected.payment_status}`}>{PAYMENT[selected.payment_status]||label(selected.payment_status)}</strong></p>{selected.payment_method==='cod'&&selected.payment_status==='cod_due'&&<p className="yorders-due">Amount to collect <strong>{money(selected.total_paise)}</strong></p>}{selected.status==='delivered'&&selected.payment_method==='cod'&&selected.payment_status==='cod_due'&&<button className="adm-primary" disabled={busy} onClick={()=>void collect()}><Money size={17}/> Record COD collection</button>}{selected.payment_method==='manual'&&selected.manual_payment_reference&&<p className="yorders-manual-ref"><Money size={15}/> Manual payment · {selected.manual_payment_reference}</p>}{selected.payment_status!=='paid'&&selected.payment_status!=='refunded'&&selected.status!=='cancelled'&&<div className="yorders-manual"><label htmlFor="yorders-manual-ref">Record a payment received outside the store</label><div className="yorders-manual-row"><input id="yorders-manual-ref" value={manualRef} onChange={event=>setManualRef(event.target.value)} placeholder="Bank, UPI or receipt reference"/><button className="adm-primary" disabled={busy} onClick={()=>void recordManual()}><Money size={16}/> Record payment</button></div><small>Marks the order paid as a manual payment. Use it for a bank transfer, UPI collection or cash handed over.</small></div>}</section><section className="yorders-panel"><p className="yorders-kicker">CUSTOMER & DELIVERY</p><h3>{selected.guest_name}</h3><p><a href={`tel:${selected.mobile}`}>{selected.mobile}</a></p><address>{selected.street_address}<br/>{selected.city}, {selected.state}<br/>PIN {selected.pincode}</address></section><section className="yorders-panel"><p className="yorders-kicker">INTERNAL NOTE</p><p className="yorders-muted">{selected.staff_note||'No staff note on this order.'}</p></section></aside></div>
  </>:<>
   <div className="yorders-top"><div><p className="yorders-kicker">ORDER WORKSPACE</p><h2>All orders</h2><p>Track every order from checkout to delivery.</p></div><button className="yorders-outline" disabled={loading} onClick={()=>void load()}><ArrowClockwise size={17}/> Refresh</button></div>
   <div className="yorders-views" role="group" aria-label="Order views">{views.map(([value,name])=><button key={value} className={view===value?'active':''} onClick={()=>{setView(value);setPage(1)}}>{name}</button>)}</div>
   <section className="yorders-panel yorders-list"><div className="yorders-filter"><form onSubmit={submitSearch}><MagnifyingGlass size={18}/><input aria-label="Search orders" placeholder="Search order, customer, mobile or PIN" value={draftSearch} onChange={event=>setDraftSearch(event.target.value)}/><button type="submit">Search</button></form><select aria-label="Payment method" value={method} onChange={event=>{setMethod(event.target.value);setPage(1)}}><option value="">All methods</option><option value="cod">Cash on delivery</option><option value="online">Online</option><option value="manual">Manual payment</option></select><select aria-label="Payment status" value={payment} onChange={event=>{setPayment(event.target.value);setPage(1)}}><option value="">All payments</option><option value="cod_due">COD due</option><option value="pending">Pending</option><option value="paid">Paid</option><option value="failed">Failed</option><option value="refunded">Refunded</option></select></div>
    {error&&<p className="adm-alert" role="alert"><WarningCircle size={18}/>{error}</p>}{chosen.length>0&&<div className="yorders-bulk" role="region" aria-label="Actions for selected orders"><strong>{chosen.length} selected</strong><div className="yorders-bulk-actions"><button type="button" onClick={printSelected}><Printer size={16}/> Print</button><div className="yorders-menu"><button type="button" aria-expanded={markOpen} aria-haspopup="menu" disabled={working} onClick={()=>setMarkOpen(value=>!value)}>Mark as <CaretDown size={13}/></button>{markOpen&&<div className="yorders-menu-list" role="menu">{MARK_AS.map(item=><button key={item.status} role="menuitem" type="button" onClick={()=>void markAs(item)}>{item.label}</button>)}</div>}</div><button type="button" disabled={working} onClick={()=>void capture()}><Money size={16}/> Capture payments</button><button type="button" className="yorders-bulk-clear" onClick={()=>setChosen([])}>Clear</button></div></div>}<div className="yorders-list-title"><strong>{count.toLocaleString('en-IN')} orders</strong><span>{loading?'Updating…':`Page ${page}`}</span></div>{rows.length?<div className="yorders-table-wrap"><table><thead><tr><th className="yorders-check"><input type="checkbox" aria-label="Select every order on this page" checked={allSelected} ref={node=>{if(node)node.indeterminate=chosen.length>0&&!allSelected}} onChange={toggleAll}/></th><th>Order</th><th>Date</th><th>Customer</th><th className="yorders-num">Total</th><th>Payment</th><th>Fulfilment</th><th className="yorders-num">Items</th><th></th></tr></thead><tbody>{rows.map(order=>{const picked=chosen.includes(order.id);return <tr key={order.id} className={`yorders-row${picked?' is-selected':''}`} onClick={()=>open(order)}><td className="yorders-check" onClick={e=>e.stopPropagation()}><input type="checkbox" aria-label={`Select ${order.number}`} checked={picked} onChange={()=>toggleOne(order.id)}/></td><td><button className="yorders-order-link" onClick={()=>open(order)}>{order.number}</button><small>{order.city}</small></td><td>{shortDate(order.created_at)}</td><td><strong>{order.guest_name}</strong><small>{order.mobile}</small></td><td className="yorders-num"><strong>{money(order.total_paise)}</strong></td><td><span className={`yorders-pill pay-${order.payment_status}`}>{PAYMENT[order.payment_status]||label(order.payment_status)}</span><small>{methodLabel(order.payment_method)}</small></td><td><span className={`yorders-pill ${order.status}`}>{FULFILMENT[order.status]||label(order.status)}</span></td><td className="yorders-num">{units(order.items)}</td><td><button className="yorders-row-arrow" aria-label={`Open ${order.number}`} onClick={()=>open(order)}><ArrowRight size={17}/></button></td></tr>})}</tbody></table></div>:<div className="yorders-empty"><ClipboardText size={32}/><strong>{loading?'Loading orders…':count?'No orders on this page':'No matching orders'}</strong><p>{search||view!=='all'||payment||method?'Try another search or filter.':'Orders will appear here after checkout.'}</p></div>}
    <div className="yorders-pagination"><span>Showing {rows.length?((page-1)*120+1):0}–{(page-1)*120+rows.length} of {count}</span><div><button disabled={page===1||loading} onClick={()=>setPage(value=>value-1)}>Previous</button><button disabled={!hasNext||loading} onClick={()=>setPage(value=>value+1)}>Next</button></div></div>
   </section>
  </>}
 </div>
}

