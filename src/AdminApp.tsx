import {useCallback,useEffect,useState,type FormEvent} from 'react';
import {ArrowClockwise,ArrowRight,CaretDown,House,Tag,ClipboardText,Package,Gear,SignOut,Storefront,WarningCircle,Users,Folder,Ticket,ImageSquare,CreditCard,Stack,Truck} from '@phosphor-icons/react';
import {SettingsDetails} from './AdminModules';
import {AdminOverview,type OverviewData} from './AdminOverview';
import './AdminOverview.css';
import {ProductManager} from './AdminProductManager';
import {OrderManager} from './AdminOrderManager';
import {AdminInventoryManager} from './AdminInventoryManager';
import {AdminCategoriesManager} from './AdminCategoriesManager';
import {PaymentReviewManager} from './AdminOperations';
import {AdminCollectionsManager} from './AdminCollectionsManager';
import {AdminCustomersManager} from './AdminCustomersManager';
import {AdminDiscountsManager} from './AdminDiscountsManager';
import {AdminShippingManager} from './AdminShippingManager';
import {AdminContentManager} from './AdminContentManager';
import {AdminStorePagesManager} from './AdminStorePagesManager';
import {AdminShippingRates} from './AdminShippingRates';
import {AdminStaffPermissions} from './AdminStaffPermissions';
import './admin.css';
import './admin-theme.css';

type Section='overview'|'orders'|'payments'|'shipping'|'products'|'inventory'|'categories'|'collections'|'coupons'|'customers'|'store_pages'|'content'|'banners'|'shipping_rates'|'settings';
type Dashboard=OverviewData;
type Order={id:number;number:string;guest_name:string;mobile:string;city:string;pincode:string;status:string;payment_method:string;payment_status:string;total_paise:number;created_at:string;items:{name:string;size:string;quantity:number}[];tracking_number:string};
type Settings={checkout_enabled:boolean;cod_enabled:boolean;tax_policy_confirmed:boolean;store_name:string;hidden_sections:string[]};
type Page<T>={results:T[]};

const root='/api/v1/staff';
function cookie(name:string){return document.cookie.split('; ').find(part=>part.startsWith(name+'='))?.split('=')[1]||''}
async function request<T>(path:string,method='GET',body?:unknown):Promise<T>{
 const response=await fetch(`${root}/${path}`,{method,credentials:'include',headers:{Accept:'application/json',...(body?{'Content-Type':'application/json'}:{}),...(method!=='GET'?{'X-CSRFToken':decodeURIComponent(cookie('csrftoken'))}:{})},body:body?JSON.stringify(body):undefined});
 const data=await response.json().catch(()=>({detail:'The server did not return a response.'}));
 if(!response.ok){const message=typeof data.detail==='string'?data.detail:Object.values(data).flat().join(' ');throw new Error(message||`Request failed (${response.status})`)}
 return data as T;
}
type NavItem={key:Section;label:string;Icon:typeof House;need:string;children?:NavItem[]};
const nav:NavItem[]=[
 {key:'overview',label:'Home',Icon:House,need:'reports.view'},
 {key:'orders',label:'Orders',Icon:ClipboardText,need:'orders.view',children:[
  {key:'payments',label:'Payments',Icon:CreditCard,need:'orders.capture_payment'},
 
  {key:'shipping',label:'Shipments',Icon:Truck,need:'shipping.book'},
 ]},
 {key:'products',label:'Products',Icon:Tag,need:'products.view',children:[
  {key:'collections',label:'Collections',Icon:Stack,need:'products.view'},
  {key:'inventory',label:'Inventory',Icon:Package,need:'products.view'},
  {key:'categories',label:'Categories',Icon:Folder,need:'products.view'},
 ]},
 {key:'customers',label:'Customers',Icon:Users,need:'customers.view'},
 {key:'coupons',label:'Discounts',Icon:Ticket,need:'discounts.manage'},
 {key:'content',label:'Content',Icon:ImageSquare,need:'content.manage',children:[
  {key:'banners',label:'Banners',Icon:ImageSquare,need:'content.manage'},
  {key:'store_pages',label:'Store pages',Icon:Storefront,need:'content.manage'},
 ]},
 {key:'shipping_rates',label:'Shipping and delivery',Icon:Truck,need:'shipping.rates'},
 {key:'settings',label:'Settings',Icon:Gear,need:'settings.manage'},
];
const flatNav:NavItem[]=nav.flatMap(item=>[item,...(item.children||[])]);
/** Home and Settings stay on: hiding Settings would remove the only way back. */
const FIXED_SECTIONS=new Set<Section>(['overview','settings']);
/** Nav mirrors the server: a section the account cannot use is not shown at all. */
function visibleNav(allowed:Set<string>,hidden:Set<string>):NavItem[]{
 const shown=(item:NavItem)=>allowed.has(item.need)&&!hidden.has(item.key);
 return nav
  .map(item=>({...item,children:item.children?.filter(shown)}))
  .filter(item=>shown(item)||(item.children&&item.children.length));
}
/* These managers render their own page header, so the shell heading would duplicate it. */
const ownHeader=new Set<Section>(['orders','payments','shipping','products','collections','inventory','categories','customers','coupons','content','banners','store_pages']);

type SettingsTab='store'|'checkout'|'sections'|'staff';
const SETTINGS_TABS:{key:SettingsTab;label:string;note:string;Icon:typeof Gear;need?:string}[]=[
 {key:'store',label:'Store details',note:'Business contact, GST and policies',Icon:Storefront},
 {key:'checkout',label:'Checkout',note:'Whether guests can place orders',Icon:CreditCard},
 {key:'sections',label:'Dashboard sections',note:'Show or hide areas of this admin',Icon:Stack},
 {key:'staff',label:'Users and permissions',note:'Who can sign in and what they may do',Icon:Users,need:'staff.manage'},
];

export function AdminApp(){
 const [session,setSession]=useState<{authenticated:boolean;username?:string;is_owner?:boolean;permissions?:string[]}|null>(null);
 const [section,setSection]=useState<Section>('overview');
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState('');
 const [dashboard,setDashboard]=useState<Dashboard|null>(null),[orders,setOrders]=useState<Order[]>([]),[settings,setSettings]=useState<Settings|null>(null);
 const [overviewDays,setOverviewDays]=useState(30);
 const [revision,setRevision]=useState(0);
 // null means the open nav group follows the current screen; a caret click pins one.
 const [openGroup,setOpenGroup]=useState<string|null>(null);
 const [settingsTab,setSettingsTab]=useState<SettingsTab>('store');
 const load=useCallback(async (next:Section)=>{
  if(!session?.authenticated)return;
  setBusy(true);setError('');
  try{
   if(next==='overview'){const [summary,latest]=await Promise.all([request<Dashboard>(`dashboard/?days=${overviewDays}`),request<Page<Order>>('orders/')]);setDashboard(summary);setOrders(latest.results)}
   if(next==='orders')setOrders((await request<Page<Order>>('orders/')).results);
   if(next==='inventory')setRevision(value=>value+1);
   if(next==='settings')setSettings(await request<Settings>('settings/'));
  }catch(e){setError((e as Error).message)}finally{setBusy(false)}
 },[session,overviewDays]);
 useEffect(()=>{request<{authenticated:boolean;username?:string;is_owner?:boolean;permissions?:string[]}>('session/').then(setSession).catch(()=>setSession({authenticated:false}))},[]);
 useEffect(()=>{const timer=setTimeout(()=>void load(section),0);return()=>clearTimeout(timer)},[section,load]);
 async function act(fn:()=>Promise<unknown>){setBusy(true);setError('');setMessage('');try{await fn();setMessage('Saved successfully.');setRevision(value=>value+1);await load(section)}catch(e){setError((e as Error).message)}finally{setBusy(false)}}
 if(!session)return <main className="adm-auth"><p>Opening 3D Evolution admin…</p></main>;
 if(!session.authenticated)return <Login onLogin={setSession}/>;
 const allowed=new Set(session.permissions||[]);
 const hidden=new Set(settings?.hidden_sections||[]);
 const menu=visibleNav(allowed,hidden);
 const reachable=menu.flatMap(item=>[item,...(item.children||[])]);
 // Land somewhere this account can actually open, rather than an empty Home.
 const current=reachable.some(item=>item.key===section)?section:(reachable[0]?.key??section);
 if(current!==section){setSection(current);return null}
 const title=flatNav.find(item=>item.key===section)?.label||'Home';
 return <div className="adm-shell"><aside className="adm-sidebar"><div className="adm-brand"><span className="adm-brand-mark">3D</span><span><strong>3D Evolution</strong><small>STORE ADMIN</small></span></div><p className="adm-nav-label">WORKSPACE</p><nav aria-label="Admin navigation">{menu.map(item=>{const holdsSection=section===item.key||!!item.children?.some(child=>child.key===section);const open=openGroup===null?holdsSection:openGroup===item.key;return <div key={item.key} className={`adm-nav-group${open?' open':''}`}><button className={section===item.key?'active':''} aria-current={section===item.key?'page':undefined} onClick={()=>{setSection(item.key);setMessage('');if(item.children)setOpenGroup(item.key)}}><item.Icon size={19} weight={section===item.key?'fill':'regular'}/>{item.label}{item.key==='orders'&&(dashboard?.orders_to_fulfil??0)>0&&<em>{dashboard?.orders_to_fulfil}</em>}</button>{item.children&&<button className="adm-nav-caret" type="button" aria-expanded={open} aria-label={`${open?'Collapse':'Expand'} ${item.label}`} onClick={()=>setOpenGroup(open?'':item.key)}><CaretDown size={13} weight="bold"/></button>}{item.children&&<div className={`adm-subnav${open?' open':''}`}>{item.children.map(child=><button key={child.key} className={section===child.key?'active':''} aria-current={section===child.key?'page':undefined} onClick={()=>{setSection(child.key);setMessage('')}}>{child.label}</button>)}</div>}</div>})}</nav><div className="adm-side-bottom"><a href="/" target="_blank" rel="noreferrer"><Storefront size={19}/> View storefront <ArrowRight size={15}/></a><button onClick={()=>void act(async()=>{await request('logout/','POST');setSession({authenticated:false})})}><SignOut size={19}/> Sign out</button></div></aside><div className="adm-main"><header className="adm-top"><button className="adm-mobile-brand" onClick={()=>setSection('overview')}>3D Evolution <span>ADMIN</span></button><span className="adm-top-store">3D Evolution / Store operations</span><div className="adm-top-right"><span className="adm-live"><i/> Staff workspace</span><span className="adm-avatar">{session.username?.slice(0,1).toUpperCase()}</span></div></header><main className={`adm-content${ownHeader.has(section)?' adm-has-own-header':''}`}><div className="adm-heading"><div><p className="adm-eyebrow">3D EVOLUTION COMMERCE</p><h1>{title}</h1><p>{section==='overview'?'A clear view of what needs your attention today.':section==='orders'?'Track orders from placement through delivery.':section==='payments'?'Review online payments and reserved stock.':section==='shipping'?'Book iCarry shipments and track delivery progress.':section==='products'?'Manage the products customers see in your store.':section==='inventory'?'Keep variant-level stock accurate and traceable.':section==='categories'?'Organize your product catalogue.':section==='collections'?'Curate product groups for campaigns and storefront discovery.':section==='customers'?'Review guest order history, spending and delivery details.':section==='coupons'?'Create, schedule and control customer discount codes.':section==='store_pages'?'Create and publish dedicated category landing pages.':section==='content'?'Manage homepage campaigns, hero slides and promotional content.':section==='shipping_rates'?'Set what delivery costs, by state.':'Set the rules for taking orders.'}</p></div><button className="adm-refresh" disabled={busy} onClick={()=>void load(section)}><ArrowClockwise size={17}/> Refresh</button></div>{error&&<div className="adm-alert" role="alert"><WarningCircle size={20}/>{error}</div>}{message&&<div className="adm-success" role="status">{message}</div>}{busy&&<div className="adm-progress"/>}
 {section==='overview'&&<AdminOverview data={dashboard} orders={orders} days={overviewDays} busy={busy} onDaysChange={setOverviewDays} onRefresh={()=>void load('overview')} onNavigate={setSection}/>} 
 {section==='orders'&&<OrderManager api={request}/>}
 {section==='payments'&&<PaymentReviewManager api={request} onOpenOrders={()=>setSection('orders')}/>}
 {section==='shipping'&&<AdminShippingManager api={request} onOpenOrders={()=>setSection('orders')}/>}
 {section==='shipping_rates'&&<AdminShippingRates api={request}/>}
 
 {section==='products'&&<ProductManager api={request}/>}
 {section==='inventory'&&<AdminInventoryManager api={request} refresh={revision}/>}
 {section==='settings'&&settings&&<div className="adm-settings-shell">
  <nav className="adm-settings-nav" aria-label="Settings sections">
   {SETTINGS_TABS.filter(tab=>!tab.need||allowed.has(tab.need)).map(tab=>
    <button key={tab.key} type="button" className={settingsTab===tab.key?'active':''}
            aria-current={settingsTab===tab.key?'page':undefined} onClick={()=>setSettingsTab(tab.key)}>
     <span className="adm-settings-ico"><tab.Icon size={17}/></span>
     <span className="adm-settings-label"><strong>{tab.label}</strong><small>{tab.note}</small></span>
    </button>)}
  </nav>
  <div className="adm-settings-pane">
   {settingsTab==='store'&&<SettingsDetails api={request}/>}
   {settingsTab==='checkout'&&<section className="adm-panel adm-settings"><p className="adm-kicker">STORE CONTROLS</p><h2>Checkout & payment rules</h2><p className="adm-muted">Changes here affect whether guests can place orders. Online payment needs Razorpay credentials on the server.</p><Setting label="Checkout enabled" note="Allow guest orders through the backend API" checked={settings.checkout_enabled} onChange={value=>void act(()=>request('settings/','PATCH',{checkout_enabled:value}))}/><Setting label="Cash on delivery" note="Offer COD for eligible live-catalogue orders across India" checked={settings.cod_enabled} onChange={value=>void act(()=>request('settings/','PATCH',{cod_enabled:value}))}/><Setting label="Tax policy confirmed" note="Confirm the store's pricing and tax treatment before enabling checkout" checked={settings.tax_policy_confirmed} onChange={value=>void act(()=>request('settings/','PATCH',{tax_policy_confirmed:value}))}/><div className="adm-callout"><WarningCircle size={20}/> Enable checkout only after verifying product stock, tax policy, shipping and provider configuration.</div></section>}
   {settingsTab==='sections'&&<DashboardSections
     hidden={settings.hidden_sections||[]}
     onChange={next=>void act(async()=>{const saved=await request<Settings>('settings/','PATCH',{hidden_sections:next});setSettings(saved)})}/>}
   {settingsTab==='staff'&&allowed.has('staff.manage')&&<AdminStaffPermissions api={request}/>}
  </div>
 </div>}
 {section==='categories'&&<AdminCategoriesManager api={request}/>}
 {section==='collections'&&<AdminCollectionsManager api={request}/>}
 {section==='coupons'&&<AdminDiscountsManager api={request}/>}
 {section==='customers'&&<AdminCustomersManager api={request}/>}
 {section==='content'&&<AdminContentManager api={request}/>}
 {section==='banners'&&<AdminContentManager api={request} initialTab="promo"/>}
 {section==='store_pages'&&<AdminStorePagesManager api={request}/>}
 
 
 
 </main></div><nav className="adm-mobile-nav" aria-label="Admin mobile navigation">{reachable.map(item=><button key={item.key} className={section===item.key?'active':''} onClick={()=>setSection(item.key)}><item.Icon size={20}/><span>{item.label}</span></button>)}</nav></div>
}

function Login({onLogin}:{onLogin:(session:{authenticated:boolean;username?:string})=>void}){const [username,setUsername]=useState(''),[password,setPassword]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);async function submit(e:FormEvent){e.preventDefault();setBusy(true);setError('');try{onLogin(await request('login/','POST',{username,password}))}catch(e){setError((e as Error).message)}finally{setBusy(false)}}return <main className="adm-auth"><div className="adm-login"><div className="adm-login-brand"><span className="adm-brand-mark">3D</span><span>3D Evolution <small>ADMIN</small></span></div><p className="adm-kicker">STAFF ACCESS</p><h1>Welcome back.</h1><p>Sign in to manage your store, orders and inventory.</p><form onSubmit={submit}><label>Username<input autoComplete="username" value={username} onChange={e=>setUsername(e.target.value)} required/></label><label>Password<input type="password" autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} required/></label>{error&&<p className="adm-alert" role="alert">{error}</p>}<button className="adm-primary" disabled={busy}>{busy?'Signing in…':'Sign in to dashboard'} <ArrowRight size={18}/></button></form><a href="/">← Return to store</a></div></main>}
function Setting({label,note,checked,onChange}:{label:string;note:string;checked:boolean;onChange:(v:boolean)=>void}){return <label className="adm-setting"><span><strong>{label}</strong><small>{note}</small></span><input type="checkbox" checked={checked} onChange={e=>onChange(e.target.checked)}/></label>}






/** Switch whole dashboard sections on and off.
 *  Home and Settings are fixed: hiding Settings would remove the way back in,
 *  and a permission the account does not hold still wins over a switch here. */
function DashboardSections({hidden,onChange}:{hidden:string[];onChange:(next:string[])=>void}){
 const off=new Set(hidden);
 function toggle(key:Section,on:boolean){
  const next=new Set(off);
  if(on)next.delete(key); else next.add(key);
  onChange([...next]);
 }
 const groups=nav.map(item=>({item,children:item.children||[]}));
 const shown=flatNav.length-off.size;
 return <section className="adm-panel adm-settings adm-sections">
  <p className="adm-kicker">DASHBOARD</p>
  <h2>Sections in this dashboard</h2>
  <p className="adm-muted">
   Switch off anything this store does not use and it disappears from the sidebar for everyone.
   Nothing is deleted — switch it back on and the screen returns with its data intact.
   <strong> {shown} of {flatNav.length} shown.</strong>
  </p>
  <div className="adm-sections-list">
   {groups.map(({item,children})=>
    <div className="adm-section-group" key={item.key}>
     <SectionToggle item={item} off={off} onToggle={toggle}/>
     {children.length>0&&<div className="adm-section-children">
      {children.map(child=><SectionToggle key={child.key} item={child} off={off} onToggle={toggle}/>)}
     </div>}
    </div>)}
  </div>
 </section>;
}

function SectionToggle({item,off,onToggle}:{item:NavItem;off:Set<string>;onToggle:(key:Section,on:boolean)=>void}){
 const fixed=FIXED_SECTIONS.has(item.key);
 const on=!off.has(item.key);
 return <label className={`adm-section-toggle${fixed?' is-fixed':''}`}>
  <span className="adm-section-icon"><item.Icon size={17} weight={on?'fill':'regular'}/></span>
  <span className="adm-section-copy">
   <strong>{item.label}</strong>
   <small>{fixed?'Always available':on?'Shown in the sidebar':'Hidden from everyone'}</small>
  </span>
  <input type="checkbox" role="switch" checked={on} disabled={fixed}
   aria-label={`Show ${item.label}`}
   onChange={event=>onToggle(item.key,event.target.checked)}/>
 </label>;
}
