import {useState} from 'react';
import {ArrowRight,ChartLineUp,ClipboardText,Package,ArrowClockwise,Tag,Wallet,Users,Storefront} from '@phosphor-icons/react';
import {Skeleton,SkeletonTable} from './components/Skeleton';

export type OverviewData={
 period:{days:number;start:string;end:string};total_sales_paise:number;previous_sales_paise:number;
 total_orders:number;total_customers:number;total_products:number;products_active:number;draft_products:number;
 low_stock_variants:number;out_of_stock_variants:number;orders_to_fulfil:number;
 unpaid_orders:number;return_requests:number;cod_due_paise:number;
 revenue_chart:{day:string;total_paise:number;orders:number}[];
 activity_chart:{day:string;orders:number;customers:number;products:number}[];
 top_selling_products:{sku:string;name:string;quantity:number;sales_paise:number}[];
 order_status_summary:Record<string,number>;
};
export type OverviewOrder={id:number;number:string;guest_name:string;status:string;payment_method:string;total_paise:number;created_at:string};
type Destination='orders'|'products'|'inventory';
type Props={data:OverviewData|null;orders:OverviewOrder[];days:number;busy:boolean;permissions:string[];onDaysChange:(days:number)=>void;onNavigate:(page:Destination,view?:string)=>void};
const money=(paise:number)=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:0}).format(paise/100);
const count=(value:number)=>new Intl.NumberFormat('en-IN').format(value);
const statusOrder=['placed','confirmed','processing','packed','shipped','delivered','cancelled','returned','refunded'];
/** Round an axis maximum up to a readable step, so gridlines land on whole rupees. */
function niceCeiling(value:number){
 const step=Math.pow(10,Math.floor(Math.log10(value)))/2;
 return Math.max(step,Math.ceil(value/step)*step);
}
/** Monotone cubic through the points: a calm curve that never overshoots the data. */
function smooth(points:[number,number][]){
 if(!points.length)return '';
 if(points.length<3)return points.map(([x,y],index)=>`${index?'L':'M'} ${x},${y}`).join(' ');
 let path=`M ${points[0][0]},${points[0][1]}`;
 for(let index=0;index<points.length-1;index+=1){
  const [x0,y0]=points[Math.max(0,index-1)];
  const [x1,y1]=points[index];
  const [x2,y2]=points[index+1];
  const [x3,y3]=points[Math.min(points.length-1,index+2)];
  const c1x=x1+(x2-x0)/6,c1y=y1+(y2-y0)/6;
  const c2x=x2-(x3-x1)/6,c2y=y2-(y3-y1)/6;
  path+=` C ${c1x},${c1y} ${c2x},${c2y} ${x2},${y2}`;
 }
 return path;
}
const shortDate=(value:string)=>new Date(value).toLocaleDateString('en-IN',{day:'numeric',month:'short'});
function growth(current:number,previous:number){if(!previous)return current?'First recorded sales':'No change';const change=(current-previous)/previous*100;return `${change>=0?'+':''}${change.toFixed(1)}% vs previous period`}

type Metric='sales'|'orders'|'customers'|'products';
const METRICS:{key:Metric;label:string;Icon:typeof ClipboardText;chartTitle:string;empty:string;
 total:(data:OverviewData)=>number;caption:(data:OverviewData)=>string}[]=[
 {key:'sales',label:'Total sales',Icon:ChartLineUp,chartTitle:'Revenue over time',
  empty:'The chart fills in when an online payment is captured or a COD payment is recorded.',
  total:data=>data.total_sales_paise,caption:data=>growth(data.total_sales_paise,data.previous_sales_paise)},
 {key:'orders',label:'Orders',Icon:ClipboardText,chartTitle:'Orders placed per day',
  empty:'No orders were placed in this period.',
  total:data=>data.total_orders,caption:()=>'Placed in this period'},
 {key:'customers',label:'Customers',Icon:Users,chartTitle:'Customers ordering per day',
  empty:'No guests ordered in this period.',
  total:data=>data.total_customers,caption:()=>'Unique guest mobile numbers'},
 {key:'products',label:'Products',Icon:Storefront,chartTitle:'Products added per day',
  empty:'No products were added in this period.',
  total:data=>data.total_products,caption:data=>`${data.products_active} active · ${data.draft_products} draft`},
];

export function AdminOverview({data,orders,days,busy,permissions,onDaysChange,onNavigate}:Props){
 const [metric,setMetric]=useState<Metric>('sales');
 const activity=data?.activity_chart||[];
 const series:{day:string;value:number}[]=metric==='sales'
  ?(data?.revenue_chart||[]).map(item=>({day:item.day,value:item.total_paise}))
  :activity.map(item=>({day:item.day,value:item[metric]}));
 const isMoney=metric==='sales';
 const format=(value:number)=>isMoney?money(value):count(value);
 const values=series;
 const peak=Math.max(1,...values.map(item=>item.value));
 // Counts need an even whole-number axis; half an order is not a thing.
 const max=isMoney?niceCeiling(peak):Math.max(2,Math.ceil(peak)+(Math.ceil(peak)%2));
 const width=720,height=150,padX=4,padY=8;
 const at=(index:number,value:number):[number,number]=>[
  padX+(index/Math.max(1,values.length-1))*(width-padX*2),
  height-padY-(value/max)*(height-padY*2),
 ];
 const coords=values.map((item,index)=>at(index,item.value));
 const line=smooth(coords);
 const area=coords.length?`${line} L ${coords[coords.length-1][0]},${height} L ${coords[0][0]},${height} Z`:'';
 const hasRevenue=values.some(item=>item.value>0);
 const busiest=values.reduce((best,item)=>item.value>best.value?item:best,values[0]||{day:'',value:0});
 const tasks=[
  {label:'Fulfil orders',detail:'Prepare orders and add tracking',value:data?.orders_to_fulfil??0,page:'orders' as const,view:'unfulfilled',need:'orders.view',Icon:ClipboardText},
  {label:'Review unpaid orders',detail:'Check pending, failed and COD payments',value:data?.unpaid_orders??0,page:'orders' as const,view:'unpaid',need:'orders.view',Icon:Wallet},
  {label:'Process returns',detail:'Review active return requests',value:data?.return_requests??0,page:'orders' as const,view:'returns',need:'orders.view',Icon:ArrowClockwise},
  {label:'Replenish stock',detail:'Variants running low',value:data?.low_stock_variants??0,page:'inventory' as const,view:undefined,need:'products.view',Icon:Package},
 ].filter(task=>permissions.includes(task.need));
 return <div className="yov">
  <div className="yov-toolbar"><label htmlFor="yov-period">Showing</label><select id="yov-period" value={days} disabled={busy} onChange={event=>onDaysChange(Number(event.target.value))}><option value={7}>Last 7 days</option><option value={30}>Last 30 days</option><option value={90}>Last 90 days</option></select></div>
  <div className="yov-stats" role="tablist" aria-label="Choose what the chart shows">{METRICS.map(item=>{
   const selected=metric===item.key;
   return <button key={item.key} type="button" role="tab" aria-selected={selected} className={`yov-stat${selected?' is-selected':''}`} onClick={()=>setMetric(item.key)}>
    <span className="yov-stat-top"><span>{item.label}</span><item.Icon size={16}/></span>
    <strong>{data?(item.key==='sales'?money(data.total_sales_paise):count(item.total(data))):<Skeleton className="skel-stat" width={94} height={19}/>}</strong>
    <small>{data?item.caption(data):<Skeleton className="skel-stat" width={124}/>}</small>
   </button>;
  })}</div>
  <div className="yov-grid"><section className="yov-card yov-chart-card"><div className="yov-card-head"><div><h3>{METRICS.find(item=>item.key===metric)?.chartTitle}</h3></div><span>{days} days</span></div>{hasRevenue?<><div className="yov-chart"><div className="yov-chart-scale"><span>{format(max)}</span><span>{format(max/2)}</span><span>{isMoney?'₹0':'0'}</span></div><div className="yov-chart-plot"><svg role="img" aria-label={`${METRICS.find(item=>item.key===metric)?.chartTitle} from ${data?.period.start} to ${data?.period.end}. Highest day ${shortDate(busiest.day)} at ${format(busiest.value)}.`} viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none"><line x1="0" y1={padY} x2={width} y2={padY}/><line x1="0" y1={height/2} x2={width} y2={height/2}/><line x1="0" y1={height-padY} x2={width} y2={height-padY}/><path className="yov-chart-area" d={area}/><path className="yov-chart-line" d={line}/></svg></div></div><div className="yov-chart-dates"><span>{shortDate(values[0]?.day||'')}</span><span>Peak {shortDate(busiest.day)} · {format(busiest.value)}</span><span>{shortDate(values[values.length-1]?.day||'')}</span></div></>:<div className="yov-chart-empty"><ChartLineUp size={28}/><strong>Nothing to plot for this period</strong><p>{METRICS.find(item=>item.key===metric)?.empty}</p></div>}</section><section className="yov-card yov-tasks"><div className="yov-card-head"><div><h3>Today's work</h3></div></div>{tasks.map(({label,detail,value,page,view,Icon})=><button key={label} className="yov-task" onClick={()=>onNavigate(page,view)}><span className="yov-task-icon"><Icon size={20}/></span><span className="yov-task-copy"><strong>{label}</strong><small>{detail}</small></span><b className={value?'has-work':''}>{value}</b><ArrowRight size={17}/></button>)}<div className="yov-tasks-foot"><Wallet size={17}/><span>COD still to collect</span><strong>{money(data?.cod_due_paise??0)}</strong></div></section></div>
  <div className="yov-grid yov-grid-bottom"><section className="yov-card"><div className="yov-card-head"><div><h3>Recent orders</h3></div><button onClick={()=>onNavigate('orders')}>View all <ArrowRight size={17}/></button></div>{busy&&!orders.length?<SkeletonTable wrapClassName="yov-table-wrap" rows={5} headings={['Order','Customer','Status','Total']}/>:orders.length?<div className="yov-table-wrap"><table><thead><tr><th>Order</th><th>Customer</th><th>Status</th><th className="yov-num">Total</th></tr></thead><tbody>{orders.slice(0,5).map(order=><tr key={order.id}><td><strong>{order.number}</strong><small>{new Date(order.created_at).toLocaleDateString('en-IN')}</small></td><td>{order.guest_name}</td><td><span className={`yov-status ${order.status}`}>{order.status}</span></td><td className="yov-num">{money(order.total_paise)}</td></tr>)}</tbody></table></div>:<div className="yov-empty"><ClipboardText size={27}/><strong>No orders yet</strong><p>New orders will appear here as soon as shoppers check out.</p></div>}</section><section className="yov-card"><div className="yov-card-head"><div><h3>Top-selling products</h3></div><button onClick={()=>onNavigate('products')}>Products <ArrowRight size={17}/></button></div>{data?.top_selling_products.length?<div className="yov-sellers">{data.top_selling_products.map((item,index)=><div key={item.sku}><span className="yov-seller-rank">{String(index+1).padStart(2,'0')}</span><span><strong>{item.name}</strong><small>{item.sku} · {item.quantity} sold</small></span><b>{money(item.sales_paise)}</b></div>)}</div>:<div className="yov-empty"><Tag size={27}/><strong>No best sellers yet</strong><p>Paid orders will reveal the products customers buy most.</p></div>}</section></div>
  <div className="yov-bottom-strip"><section><span>Order status · last {days} days</span><div>{statusOrder.map(status=><button key={status} onClick={()=>onNavigate('orders')}><strong>{data?.order_status_summary[status]??0}</strong><small>{status.charAt(0).toUpperCase()+status.slice(1)}</small></button>)}</div></section><section className="yov-stock"><span>Stock health · current</span><div><button onClick={()=>onNavigate('inventory')}><strong>{data?.low_stock_variants??0}</strong><small>Low stock</small></button><button onClick={()=>onNavigate('inventory')}><strong>{data?.out_of_stock_variants??0}</strong><small>Out of stock</small></button><button onClick={()=>onNavigate('products')}><strong>{data?.draft_products??0}</strong><small>Draft products</small></button></div></section></div>
  <p className="yov-footnote">Sales are counted when payment is recorded. Orders and unique customers use the selected period. Product and stock counts show the current store state. Times follow India Standard Time.</p>
 </div>
}
