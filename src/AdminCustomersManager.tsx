import {useEffect,useState,type FormEvent} from 'react';
import {ArrowLeft,MagnifyingGlass,MapPin,Phone,Receipt,Users,X} from '@phosphor-icons/react';
import {SkeletonTable} from './components/Skeleton';
import './AdminCustomersManager.css';

type Api=<T>(path:string,method?:string,body?:unknown)=>Promise<T>;
type Customer={name:string;mobile:string;masked_mobile:string;city:string;state:string;total_orders:number;collected_paise:number;refunded_paise:number;first_order_at:string;last_order_at:string};
type CustomerOrder={id:number;number:string;created_at:string;status:string;payment_method:string;payment_status:string;total_paise:number;city:string;pincode:string;items:{name:string;size:string;quantity:number}[]};
type CustomerDetail={name:string;mobile:string;total_orders:number;collected_paise:number;refunded_paise:number;first_order_at:string;last_order_at:string;addresses:{street_address:string;city:string;state:string;pincode:string}[];orders:CustomerOrder[]};
const money=(paise:number)=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:0}).format(paise/100);
const date=(value:string)=>new Date(value).toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'});
const label=(value:string)=>value.replace(/_/g,' ').replace(/\b\w/g,letter=>letter.toUpperCase());

/** Saved views. The store has no accounts, so "new" means a first order inside
 *  the last 30 days and "repeat" means more than one order ever. */
const VIEWS=[
 {key:'all',label:'All'},
 {key:'repeat',label:'Repeat'},
 {key:'new',label:'New'},
] as const;

const SORTS=[
 {key:'recent',label:'Last order: newest'},
 {key:'oldest',label:'Last order: oldest'},
 {key:'spend',label:'Amount spent'},
 {key:'orders',label:'Most orders'},
] as const;

export function AdminCustomersManager({api}:{api:Api}){
 const [rows,setRows]=useState<Customer[]>([]),[selected,setSelected]=useState<CustomerDetail|null>(null);
 const [draftQuery,setDraftQuery]=useState(''),[query,setQuery]=useState('');
 const [view,setView]=useState<string>('all'),[sort,setSort]=useState<string>('recent');
 const [loading,setLoading]=useState(false),[error,setError]=useState('');
 // The list is narrowed on the server, so a filter cannot disagree with what the
 // rows actually are.
 useEffect(()=>{
  // Deferred a tick, the same way the other managers load, so the request is not
  // fired synchronously from the effect body.
  const timer=setTimeout(()=>{
   const params=new URLSearchParams({view,sort});
   if(query)params.set('search',query);
   setLoading(true);
   api<Customer[]>(`customers/?${params}`)
    .then(rows=>{setRows(rows);setError('')})
    .catch(e=>setError((e as Error).message))
    .finally(()=>setLoading(false));
  },0);
  return()=>clearTimeout(timer);
 },[api,view,sort,query]);
 function search(event:FormEvent){event.preventDefault();setQuery(draftQuery.trim())}
 async function open(row:Customer){setLoading(true);setError('');try{setSelected(await api<CustomerDetail>(`customers/${row.mobile}/`))}catch(e){setError((e as Error).message)}finally{setLoading(false)}}
 if(selected)return <div className="ycust"><button className="ycust-back" onClick={()=>setSelected(null)}><ArrowLeft size={16}/> All customers</button><div className="ycust-detail-head"><div className="ycust-avatar">{selected.name.slice(0,1).toUpperCase()}</div><div><p className="ycust-kicker">GUEST CUSTOMER</p><h2>{selected.name}</h2><p><Phone size={14}/>{selected.mobile}</p></div></div>
  {error&&<p className="adm-alert" role="alert">{error}</p>}<div className="ycust-metrics"><article><span>Orders</span><strong>{selected.total_orders}</strong><small>Since {date(selected.first_order_at)}</small></article><article><span>Collected</span><strong>{money(selected.collected_paise)}</strong><small>Verified paid orders</small></article><article><span>Refunded</span><strong>{money(selected.refunded_paise)}</strong><small>Recorded refunds</small></article><article><span>Last order</span><strong>{date(selected.last_order_at)}</strong><small>Most recent activity</small></article></div>
  <div className="ycust-detail-grid"><section className="ycust-panel"><div className="ycust-panel-title"><Receipt size={20}/><div><h3>Order history</h3><p>Every order placed with this mobile number.</p></div></div>{selected.orders.map(order=><article className="ycust-order" key={order.id}><div><strong>{order.number}</strong><small>{date(order.created_at)} · {order.city} {order.pincode}</small></div><span className={`ycust-pill ${order.status}`}>{label(order.status)}</span><span>{order.payment_method.toUpperCase()} · {label(order.payment_status)}</span><strong>{money(order.total_paise)}</strong><details><summary>View items</summary>{order.items.map((item,index)=><p key={`${item.name}-${index}`}>{item.name} · {item.size} · Qty {item.quantity}</p>)}</details></article>)}</section><aside className="ycust-panel"><div className="ycust-panel-title"><MapPin size={20}/><div><h3>Addresses used</h3><p>{selected.addresses.length} unique delivery address{selected.addresses.length===1?'':'es'}.</p></div></div>{selected.addresses.map((address,index)=><address key={`${address.pincode}-${index}`}><strong>Address {index+1}</strong>{address.street_address}<br/>{address.city}, {address.state}<br/>{address.pincode}</address>)}</aside></div></div>;

 return <div className="ycust">
  <div className="ycust-head">
   <div><h2>Customers</h2><p>Grouped by the mobile number used at checkout.</p></div>
  </div>
  {error&&<p className="adm-alert" role="alert">{error}</p>}

  <section className="ycust-panel">
   <div className="ycust-views" role="group" aria-label="Customer views">
    {VIEWS.map(item=><button key={item.key} className={view===item.key?'active':''}
      onClick={()=>setView(item.key)}>{item.label}</button>)}
   </div>

   <div className="ycust-filters">
    <form onSubmit={search}>
     <MagnifyingGlass size={18}/>
     <input aria-label="Search customers" placeholder="Search name, mobile or order number"
            value={draftQuery} onChange={event=>{setDraftQuery(event.target.value);if(!event.target.value)setQuery('')}}/>
     {(draftQuery||query)&&<button className="ycust-search-clear" type="button" aria-label="Clear customer search" onClick={()=>{setDraftQuery('');setQuery('')}}><X size={15}/></button>}
     <button>Search</button>
    </form>
    <select aria-label="Sort customers" value={sort} onChange={event=>setSort(event.target.value)}>
     {SORTS.map(item=><option key={item.key} value={item.key}>{item.label}</option>)}
    </select>
   </div>

   <p className="ycust-totals">
    <strong>{rows.length}</strong> customer{rows.length===1?'':'s'} ·{' '}
    <strong>{rows.reduce((sum,row)=>sum+row.total_orders,0)}</strong> orders ·{' '}
    <strong>{money(rows.reduce((sum,row)=>sum+row.collected_paise,0))}</strong> spent
    <span>{loading?'Updating…':'Mobile numbers are masked until a customer is opened'}</span>
   </p>

   {loading&&!rows.length
    ? <SkeletonTable wrapClassName="ycust-table-wrap"
                     headings={['Customer','Mobile','Location','Orders','Amount spent','Refunded','Last order']}/>
    : rows.length?<div className="ycust-table-wrap">
    <table>
     <thead><tr>
      <th>Customer</th><th>Mobile</th><th>Location</th>
      <th className="ycust-num">Orders</th><th className="ycust-num">Amount spent</th>
      <th className="ycust-num">Refunded</th><th>Last order</th>
     </tr></thead>
     <tbody>{rows.map(row=><tr key={row.mobile}>
      <td>
       <button className="ycust-name" onClick={()=>void open(row)}>
        <span className="ycust-initial" aria-hidden="true">{(row.name||'?').slice(0,1).toUpperCase()}</span>
        <strong>{row.name||'Guest'}</strong>
       </button>
      </td>
      <td className="ycust-muted">{row.masked_mobile}</td>
      <td className="ycust-muted">{[row.city,row.state].filter(Boolean).join(', ')||'—'}</td>
      <td className="ycust-num">{row.total_orders}</td>
      <td className="ycust-num">{money(row.collected_paise)}</td>
      <td className="ycust-num">{row.refunded_paise?money(row.refunded_paise):<span className="ycust-zero">—</span>}</td>
      <td className="ycust-muted">{date(row.last_order_at)}</td>
     </tr>)}</tbody>
    </table>
   </div>:<div className="adm-empty"><Users size={28}/><p>No customers found.</p></div>}
  </section>
 </div>;
}
