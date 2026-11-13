import {useCallback,useEffect,useRef,useState,type FormEvent} from 'react';
import {ArrowClockwise,ArrowRight,CaretDown,CheckCircle,House,Tag,ClipboardText,Package,Gear,SignOut,Storefront,WarningCircle,Users,Folder,Ticket,CreditCard,Stack,Truck,List,X,ChatCircleText,Notebook,Question,FileText} from '@phosphor-icons/react';
import {AdminLocationManager} from './AdminLocationManager';
import {SettingsDetails} from './AdminModules';
import {AdminOverview,type OverviewData} from './AdminOverview';
import './AdminOverview.css';
import {ProductManager} from './AdminProductManager';
import {OrderManager} from './AdminOrderManager';
import {AdminInventoryManager} from './AdminInventoryManager';
import {AdminCategoriesManager} from './AdminCategoriesManager';
import {AdminBrandsManager} from './AdminBrandsManager';
import {AdminEnquiriesManager} from './AdminEnquiriesManager';
import {AdminBlogManager} from './AdminBlogManager';
import {AdminFaqManager} from './AdminFaqManager';
import {AdminStorefrontManager} from './AdminStorefrontManager';
import {AdminPagesManager} from './AdminPagesManager';
import {PaymentReviewManager} from './AdminOperations';
import {AdminCustomersManager} from './AdminCustomersManager';
import {AdminDiscountsManager} from './AdminDiscountsManager';
import {AdminShipping} from './AdminShipping';
import {AdminStaffPermissions} from './AdminStaffPermissions';
import {clearPublicCache} from './services/api';
import {adminErrorMessage,firstAdminErrorField,showAdminError} from './adminErrors';
import './admin.css';
import './admin-theme.css';

type Section='overview'|'orders'|'payments'|'products'|'inventory'|'categories'|'brands'|'enquiries'|'storefront'|'pages'|'blog'|'faqs'|'coupons'|'customers'|'shipping_rates'|'settings'|'location';
type Dashboard=OverviewData;
type Order={id:number;number:string;guest_name:string;mobile:string;city:string;pincode:string;status:string;payment_method:string;payment_status:string;total_paise:number;created_at:string;items:{name:string;size:string;quantity:number}[];tracking_number:string};
type Settings={checkout_enabled:boolean;manual_payment_enabled:boolean;tax_policy_confirmed:boolean;store_name:string;hidden_sections:string[]};
type Page<T>={results:T[]};
type StaffSession={authenticated:boolean;username?:string;is_owner?:boolean;permissions?:string[];expires_at?:string|null};

/** When the staff session runs out, written for the header.
  *
  *  A session now lasts a day, so a bare clock time is ambiguous -- "3:45 pm"
  *  could be this afternoon or tomorrow's. The day is added whenever the expiry
  *  is not today, and left off when it is. */
function sessionEnds(iso?:string|null){
 const end=new Date(iso||'');
 if(Number.isNaN(end.getTime()))return '';
 const time=end.toLocaleTimeString('en-IN',{hour:'2-digit',minute:'2-digit'});
 const now=new Date();
 const sameDay=end.getDate()===now.getDate()&&end.getMonth()===now.getMonth()&&end.getFullYear()===now.getFullYear();
 return sameDay?time:`${end.toLocaleDateString('en-IN',{weekday:'short'})} ${time}`;
}
const STAFF_NAME_KEY='evolution:staff:username';
function rememberedUsername(){try{return localStorage.getItem(STAFF_NAME_KEY)||''}catch{return ''}}
function rememberUsername(value:string){try{localStorage.setItem(STAFF_NAME_KEY,value)}catch{/* The browser may block storage. */}}
function clearStaffClientState(){clearPublicCache();staffReads.clear();try{sessionStorage.removeItem('evolution:staff:session')}catch{/* Storage may be unavailable. */}}
let staffSessionPending:Promise<StaffSession>|null=null;
function getStaffSession(){
 if(!staffSessionPending)staffSessionPending=request<StaffSession>('session/').finally(()=>{staffSessionPending=null});
 return staffSessionPending;
}

const root='/api/v1/staff';
const SAVE_NOTICE_EVENT='staff-save-notice';
function cookie(name:string){return document.cookie.split('; ').find(part=>part.startsWith(name+'='))?.split('=')[1]||''}
const staffReads=new Map<string,Promise<unknown>>();
function request<T>(path:string,method='GET',body?:unknown):Promise<T>{
 if(method!=='GET')return sendRequest<T>(path,method,body);
 const pending=staffReads.get(path) as Promise<T>|undefined;
 if(pending)return pending;
 const read=sendRequest<T>(path,method,body).finally(()=>{if(staffReads.get(path)===read)staffReads.delete(path)});
 staffReads.set(path,read);
 return read;
}
async function sendRequest<T>(path:string,method:string,body?:unknown):Promise<T>{
 const response=await fetch(`${root}/${path}`,{method,credentials:'include',headers:{Accept:'application/json',...(body?{'Content-Type':'application/json'}:{}),...(method!=='GET'?{'X-CSRFToken':decodeURIComponent(cookie('csrftoken'))}:{})},body:body?JSON.stringify(body):undefined});
 const data=await response.json().catch(()=>({detail:'The server did not return a response.'}));
 if(!response.ok){if(response.status===401&&!['session/','login/','logout/'].includes(path))window.dispatchEvent(new Event('staff-session-expired'));const message=adminErrorMessage(data,`Request failed (${response.status})`);if(method!=='GET'&&!['login/','logout/'].includes(path))showAdminError(message,firstAdminErrorField(data));throw new Error(message)}
 if(method!=='GET'&&path!=='login/'){
  clearPublicCache();
  if(path!=='logout/'){
   const message=method==='DELETE'?'Deleted successfully.':path.includes('review_payment/')?'Payment status checked.':'Saved successfully.';
   window.dispatchEvent(new CustomEvent<string>(SAVE_NOTICE_EVENT,{detail:message}));
  }
 }
 return data as T;
}
type NavItem={key:Section;label:string;Icon:typeof House;need:string;children?:NavItem[]};
const nav:NavItem[]=[
 {key:'overview',label:'Home',Icon:House,need:'reports.view'},
 {key:'orders',label:'Orders',Icon:ClipboardText,need:'orders.view'},
 {key:'payments',label:'Payments',Icon:CreditCard,need:'orders.capture_payment'},
 {key:'products',label:'Products',Icon:Tag,need:'products.view',children:[
  {key:'inventory',label:'Inventory',Icon:Package,need:'products.view'},
  {key:'categories',label:'Categories',Icon:Folder,need:'products.view'},
  {key:'brands',label:'Brands',Icon:Tag,need:'products.view'},
 ]},
 {key:'storefront',label:'Online store',Icon:Storefront,need:'content.manage',children:[
  {key:'pages',label:'Pages',Icon:FileText,need:'content.manage'},
  {key:'blog',label:'Blog',Icon:Notebook,need:'blog.manage'},
  {key:'faqs',label:'FAQs',Icon:Question,need:'content.manage'},
 ]},
 {key:'customers',label:'Customers',Icon:Users,need:'customers.view',children:[
  {key:'enquiries',label:'Enquiries',Icon:ChatCircleText,need:'enquiries.manage'},
 ]},
 {key:'coupons',label:'Discounts',Icon:Ticket,need:'discounts.manage'},
 {key:'shipping_rates',label:'Shipping and delivery',Icon:Truck,need:'shipping.rates'},
 {key:'location',label:'Location',Icon:Storefront,need:'settings.manage'},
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
const ownHeader=new Set<Section>(['orders','payments','products','storefront','pages','blog','faqs','inventory','categories','brands','customers','enquiries','coupons']);

type SettingsTab='store'|'checkout'|'sections'|'staff';
const SETTINGS_TABS:{key:SettingsTab;label:string;note:string;Icon:typeof Gear;need?:string}[]=[
 {key:'store',label:'Store details',note:'Business contact, GST and policies',Icon:Storefront},
 {key:'checkout',label:'Checkout',note:'Whether guests can place orders',Icon:CreditCard},
 {key:'sections',label:'Dashboard sections',note:'Show or hide areas of this admin',Icon:Stack},
 {key:'staff',label:'Users and permissions',note:'Who can sign in and what they may do',Icon:Users,need:'staff.manage'},
];

export function AdminApp(){
 const locking=useRef(false);
 const [session,setSession]=useState<StaffSession|null>(null);
 const [section,setSection]=useState<Section>('overview');
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState('');
 const [toast,setToast]=useState<{id:number;message:string}|null>(null);
 const [validationPopup,setValidationPopup]=useState<{message:string;top:number;left:number}|null>(null);
 const toastSequence=useRef(0);
 const [dashboard,setDashboard]=useState<Dashboard|null>(null),[orders,setOrders]=useState<Order[]>([]),[settings,setSettings]=useState<Settings|null>(null);
 const [overviewDays,setOverviewDays]=useState(30);
 const [homeOrderView,setHomeOrderView]=useState('all');
 const [revision,setRevision]=useState(0);
 // null means the open nav group follows the current screen; a caret click pins one.
 const [openGroup,setOpenGroup]=useState<string|null>(null);
 const [settingsTab,setSettingsTab]=useState<SettingsTab>('store');
 const [mobileMenuOpen,setMobileMenuOpen]=useState(false);
 const load=useCallback(async (next:Section)=>{
  if(!session?.authenticated)return;
  setBusy(true);setError('');
  try{
   if(next==='overview'){const [summary,latest]=await Promise.all([request<Dashboard>(`dashboard/?days=${overviewDays}`),request<Page<Order>>('orders/')]);setDashboard(summary);setOrders(latest.results)}
   if(next==='orders')setOrders((await request<Page<Order>>('orders/')).results);
   if(next==='settings')setSettings(await request<Settings>('settings/'));
  }catch(e){setError((e as Error).message)}finally{setBusy(false)}
 },[session,overviewDays]);
 useEffect(()=>{let live=true;getStaffSession().then(data=>{if(live)setSession(data)}).catch(()=>{if(live)setSession({authenticated:false})});return()=>{live=false}},[]);
 useEffect(()=>{const onSave=(event:Event)=>{setValidationPopup(null);setToast({id:++toastSequence.current,message:(event as CustomEvent<string>).detail})};window.addEventListener(SAVE_NOTICE_EVENT,onSave);return()=>window.removeEventListener(SAVE_NOTICE_EVENT,onSave)},[]);
 useEffect(()=>{
  const onError=(event:Event)=>{
   const {message,field}=(event as CustomEvent<{message:string;field?:string}>).detail;
   const aliases:Record<string,string>={points:'summary points',blocks:'sections',nav_label:'menu label',slug:'url handle',hero_image_url:'picture'};
   const wanted=(field&&(aliases[field]||field.replace(/_/g,' '))).toLowerCase();
   const labels=Array.from(document.querySelectorAll<HTMLLabelElement>('.adm-content label'));
   const label=wanted?labels.find(item=>item.textContent?.trim().toLowerCase().startsWith(wanted)):undefined;
   const target=label?.querySelector<HTMLElement>('input,textarea,select')||label||document.querySelector<HTMLElement>('.adm-content form');
   if(target){target.scrollIntoView({block:'center'});if(target instanceof HTMLInputElement||target instanceof HTMLTextAreaElement||target instanceof HTMLSelectElement)target.focus({preventScroll:true})}
   const rect=target?.getBoundingClientRect();
   setValidationPopup({message,top:Math.max(12,Math.min(window.innerHeight-120,(rect?.bottom??12)+8)),left:Math.max(12,Math.min(window.innerWidth-340,rect?.left??12))});
  };
  window.addEventListener('staff-validation-error',onError);
  return()=>window.removeEventListener('staff-validation-error',onError);
 },[]);
 useEffect(()=>{if(!toast)return;const timer=window.setTimeout(()=>setToast(null),4000);return()=>window.clearTimeout(timer)},[toast]);
 useEffect(()=>{
  if(!session?.authenticated)return;
  const end=Date.parse(session.expires_at||'');
  if(!Number.isFinite(end))return;
  const lock=()=>{if(locking.current)return;locking.current=true;clearStaffClientState();void request('logout/','POST').finally(()=>window.location.reload())};
  const timer=window.setTimeout(lock,Math.max(0,end-Date.now()));
  const onExpired=()=>lock();
  window.addEventListener('staff-session-expired',onExpired);
  return()=>{window.clearTimeout(timer);window.removeEventListener('staff-session-expired',onExpired)};
 },[session]);
 useEffect(()=>{window.scrollTo(0,0)},[section]);
 useEffect(()=>{if(!mobileMenuOpen)return;const close=(event:KeyboardEvent)=>{if(event.key==='Escape')setMobileMenuOpen(false)};window.addEventListener('keydown',close);return()=>window.removeEventListener('keydown',close)},[mobileMenuOpen]);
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
 return <div className="adm-shell">{validationPopup&&<div className="adm-validation-popup" role="alert" style={{top:validationPopup.top,left:validationPopup.left}}><span>{validationPopup.message}</span><button type="button" aria-label="Dismiss error" onClick={()=>setValidationPopup(null)}><X size={16}/></button></div>}{toast&&<div className="adm-toast" role="status" aria-live="polite" key={toast.id}><CheckCircle size={21} weight="fill"/><span>{toast.message}</span><button type="button" aria-label="Dismiss notification" onClick={()=>setToast(null)}><X size={16}/></button></div>}<aside className="adm-sidebar"><div className="adm-brand"><span className="adm-brand-mark">3D</span><span><strong>3D Evolution</strong><small>STORE ADMIN</small></span></div><p className="adm-nav-label">WORKSPACE</p><nav aria-label="Admin navigation">{menu.map(item=>{const holdsSection=section===item.key||!!item.children?.some(child=>child.key===section);const open=openGroup===null?holdsSection:openGroup===item.key;return <div key={item.key} className={`adm-nav-group${open?' open':''}`}><button className={section===item.key?'active':''} aria-current={section===item.key?'page':undefined} onClick={()=>{setSection(item.key);setMessage('');if(item.children)setOpenGroup(item.key)}}><item.Icon size={19} weight={section===item.key?'fill':'regular'}/>{item.label}{item.key==='orders'&&(dashboard?.orders_to_fulfil??0)>0&&<em>{dashboard?.orders_to_fulfil}</em>}</button>{item.children&&<button className="adm-nav-caret" type="button" aria-expanded={open} aria-label={`${open?'Collapse':'Expand'} ${item.label}`} onClick={()=>setOpenGroup(open?'':item.key)}><CaretDown size={13} weight="bold"/></button>}{item.children&&<div className={`adm-subnav${open?' open':''}`}>{item.children.map(child=><button key={child.key} className={section===child.key?'active':''} aria-current={section===child.key?'page':undefined} onClick={()=>{setSection(child.key);setMessage('')}}>{child.label}</button>)}</div>}</div>})}</nav><div className="adm-side-bottom"><a href="/" target="_blank" rel="noreferrer"><Storefront size={19}/> View storefront <ArrowRight size={15}/></a><button onClick={()=>{if(locking.current)return;locking.current=true;clearStaffClientState();void request('logout/','POST').finally(()=>window.location.reload())}}><SignOut size={19}/> Sign out</button></div></aside><div className="adm-main"><header className="adm-top"><button className="adm-mobile-brand" onClick={()=>setSection('overview')}>3D Evolution <span>ADMIN</span></button><span className="adm-top-store">3D Evolution / Store operations</span><div className="adm-top-right"><span className="adm-live"><i/> Staff workspace</span><span className="adm-session-end">Session ends {sessionEnds(session.expires_at)}</span><span className="adm-avatar">{session.username?.slice(0,1).toUpperCase()}</span></div></header><main className={`adm-content${ownHeader.has(section)?' adm-has-own-header':''}`}><div className="adm-heading"><div><p className="adm-eyebrow">3D EVOLUTION COMMERCE</p><h1>{title}</h1><p>{section==='overview'?'A clear view of what needs your attention today.':section==='orders'?'Track orders from placement through delivery.':section==='payments'?'Review online payments and reserved stock.':section==='products'?'Manage the products customers see in your store.':section==='inventory'?'Keep variant-level stock accurate and traceable.':section==='categories'?'Organize your product catalogue.':section==='brands'?'Manage the makers you stock and how they appear.':section==='customers'?'Review guest order history, spending and delivery details.':section==='enquiries'?'Answer the messages sent from your contact page.':section==='pages'?'Write the service and support pages behind your storefront menus.':section==='blog'?'Write and publish posts for your storefront.':section==='faqs'?'Answer the questions shoppers ask, at the foot of your homepage.':section==='coupons'?'Create, schedule and control customer discount codes.':section==='shipping_rates'?'Where you deliver, and what it costs.':'Set the rules for taking orders.'}</p></div><button className="adm-refresh" disabled={busy} onClick={()=>void load(section)}><ArrowClockwise size={17}/> Refresh</button></div>{error&&<div className="adm-alert" role="alert"><WarningCircle size={20}/>{error}</div>}{message&&<div className="adm-success" role="status">{message}</div>}{busy&&<div className="adm-progress"/>}
 {section==='overview'&&<AdminOverview data={dashboard} orders={orders} days={overviewDays} busy={busy} permissions={session.permissions||[]} onDaysChange={setOverviewDays} onNavigate={(page,view)=>{if(page==='orders')setHomeOrderView(view||'all');setSection(page)}}/>}
 {section==='orders'&&<OrderManager key={homeOrderView} api={request} permissions={session.permissions||[]} initialView={homeOrderView}/>}
 {section==='payments'&&<PaymentReviewManager api={request} onOpenOrders={()=>setSection('orders')}/>}
 {section==='shipping_rates'&&<AdminShipping api={request}/>}
 
 {section==='products'&&<ProductManager api={request}/>}
 {section==='inventory'&&<AdminInventoryManager api={request} refresh={revision} canDelete={allowed.has('products.edit')}/>}
 {section==='location'&&<AdminLocationManager api={request}/>}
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
   {settingsTab==='checkout'&&<section className="adm-panel adm-settings"><p className="adm-kicker">STORE CONTROLS</p><h2>Checkout & payment rules</h2><p className="adm-muted">Changes here affect whether guests can place orders. Online payment needs Razorpay credentials on the server.</p><Setting label="Checkout enabled" note="Allow guest orders through the backend API" checked={settings.checkout_enabled} onChange={value=>void act(()=>request('settings/','PATCH',{checkout_enabled:value}))}/><Setting label="Pay later" note="Customers place the order and your team calls or messages them to collect payment, then records it on the order" checked={settings.manual_payment_enabled} onChange={value=>void act(()=>request('settings/','PATCH',{manual_payment_enabled:value}))}/><Setting label="Tax policy confirmed" note="Confirm the store's pricing and tax treatment before enabling checkout" checked={settings.tax_policy_confirmed} onChange={value=>void act(()=>request('settings/','PATCH',{tax_policy_confirmed:value}))}/><div className="adm-callout"><WarningCircle size={20}/> Enable checkout only after verifying product stock, tax policy, shipping and provider configuration.</div></section>}
   {settingsTab==='sections'&&<DashboardSections
     hidden={settings.hidden_sections||[]}
     onChange={next=>void act(async()=>{const saved=await request<Settings>('settings/','PATCH',{hidden_sections:next});setSettings(saved)})}/>}
   {settingsTab==='staff'&&allowed.has('staff.manage')&&<AdminStaffPermissions api={request}/>}
  </div>
 </div>}
 {section==='storefront'&&<AdminStorefrontManager api={request} canManage={allowed.has('content.manage')}/>}
 {section==='pages'&&<AdminPagesManager api={request} canManage={allowed.has('content.manage')} canEditContact={allowed.has('settings.manage')}/>}
 {section==='blog'&&<AdminBlogManager api={request} canManage={allowed.has('blog.manage')}/>}
 {section==='faqs'&&<AdminFaqManager api={request} canManage={allowed.has('content.manage')}/>}
 {section==='categories'&&<AdminCategoriesManager api={request} canManage={allowed.has('categories.manage')}/>}
 {section==='brands'&&<AdminBrandsManager api={request} canManage={allowed.has('brands.manage')}/>}
 {section==='coupons'&&<AdminDiscountsManager api={request}/>}
 {section==='customers'&&<AdminCustomersManager api={request}/>}
 {section==='enquiries'&&<AdminEnquiriesManager api={request} canManage={allowed.has('enquiries.manage')}/>}
 
 
 
 </main></div><nav className="adm-mobile-nav" aria-label="Admin mobile navigation">{reachable.filter(item=>['overview','orders','products','storefront'].includes(item.key)).map(item=><button key={item.key} className={section===item.key?'active':''} aria-label={item.label} aria-current={section===item.key?'page':undefined} onClick={()=>setSection(item.key)}><item.Icon size={20}/><span>{item.key==='storefront'?'Store':item.label}</span></button>)}<button type="button" className={mobileMenuOpen||!['overview','orders','products','storefront'].includes(section)?'active':''} aria-expanded={mobileMenuOpen} aria-controls="adm-mobile-menu" onClick={()=>setMobileMenuOpen(value=>!value)}><List size={20}/><span>More</span></button></nav>{mobileMenuOpen&&<div className="adm-mobile-menu-layer"><button type="button" className="adm-mobile-menu-backdrop" aria-label="Close menu" onClick={()=>setMobileMenuOpen(false)}/><div className="adm-mobile-menu" id="adm-mobile-menu" role="dialog" aria-modal="true" aria-label="Admin sections"><header><strong>Admin sections</strong><button type="button" aria-label="Close menu" onClick={()=>setMobileMenuOpen(false)}><X size={20}/></button></header><nav aria-label="All admin sections">{menu.map(item=><div className="adm-mobile-menu-group" key={item.key}><button type="button" className={section===item.key?'active':''} aria-current={section===item.key?'page':undefined} onClick={()=>{setSection(item.key);setMobileMenuOpen(false)}}><item.Icon size={19}/><span>{item.label}</span></button>{item.children?.map(child=><button type="button" key={child.key} className={`adm-mobile-menu-child${section===child.key?' active':''}`} aria-current={section===child.key?'page':undefined} onClick={()=>{setSection(child.key);setMobileMenuOpen(false)}}><child.Icon size={18}/><span>{child.label}</span></button>)}</div>)}</nav></div></div>}</div>
}

function Login({onLogin}:{onLogin:(session:StaffSession)=>void}){
 const [username,setUsername]=useState(rememberedUsername),[password,setPassword]=useState('');
 const [error,setError]=useState(''),[busy,setBusy]=useState(false);
 async function submit(e:FormEvent){
  e.preventDefault();setBusy(true);setError('');
  try{const next=await request<StaffSession>('login/','POST',{username,password});rememberUsername(username);setPassword('');onLogin(next)}
  catch(e){setError((e as Error).message)}finally{setBusy(false)}
 }
 return <main className="adm-auth"><div className="adm-login"><div className="adm-login-brand"><span className="adm-brand-mark">3D</span><span>3D Evolution <small>ADMIN</small></span></div><p className="adm-kicker">STAFF ACCESS</p><h1>Welcome back.</h1><p>Sign in to manage your store, orders and inventory.</p><form onSubmit={submit}><label>Username<input name="username" autoComplete="username" value={username} onChange={e=>setUsername(e.target.value)} required/></label><label>Password<input name="password" type="password" autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} required/></label>{error&&<p className="adm-alert" role="alert">{error}</p>}<button className="adm-primary" disabled={busy}>{busy?'Signing in…':'Sign in to dashboard'} <ArrowRight size={18}/></button></form><p className="adm-login-hint">Your browser can remember the password securely. Staff sessions end after 30 minutes.</p><a href="/">← Return to store</a></div></main>
}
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
