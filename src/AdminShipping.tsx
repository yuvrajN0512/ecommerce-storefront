import {useCallback,useEffect,useMemo,useState} from 'react';
import {ArrowRight,CalendarBlank,ChartBar,MapPin,Package,Plus,Stack,Storefront,Trash,Truck,UploadSimple,WarningCircle} from '@phosphor-icons/react';
import {INDIAN_STATES} from './utils/states';
import './AdminShipping.css';

type Api=<T>(path:string,method?:string,body?:unknown)=>Promise<T>;
type Page<T>={results:T[]};
type Profile={id:number;name:string;description:string;is_default:boolean;is_active:boolean;zone_count:number;product_count:number};
type AssignedProduct={id:number;slug:string;name:string;category:string};
type Zone={id:number;profile:number;profile_name?:string;name:string;states:string[];cities:string[];
 pincodes:string[];is_fallback:boolean;is_active:boolean};
type Rate={id:number;zone:number;name:string;description:string;kind:string;amount_paise:number;
 category:number|null;category_name?:string;min_order_paise:number;max_order_paise:number|null;
 min_grams:number;max_grams:number|null;free_over_paise:number|null;
 min_delivery_days:number|null;max_delivery_days:number|null;is_active:boolean};
type Pin={id:number;pincode:string;city:string;state:string;zone:number|null;zone_name?:string;
 delivery_available:boolean;estimated_days:number|null;shipping_fee_override_paise:number|null;
 note:string;is_active:boolean};
type Category={id:number;name:string};
type Estimate={id:number;zone:number|null;zone_name?:string;processing_days:number;
 min_transit_days:number;max_transit_days:number;cutoff_time:string|null;
 working_days:number[];open_weekdays:number[];is_active:boolean};
type Holiday={id:number;date:string;name:string};
type Box={id:number;name:string;kind:string;length_cm:number;width_cm:number;height_cm:number;
 empty_weight_grams:number;is_default:boolean;is_active:boolean};
type Preview={dispatch_date?:string;earliest_date?:string;latest_date?:string};
type Carrier={id:number;name:string;tracking_url_template:string;credentials_env:string;
 is_active:boolean;is_connected:boolean};
type ParcelItem={id:number;sku:string;name:string;quantity:number};
type ParcelEvent={id:number;status:string;status_label:string;note:string;location:string;
 occurred_at:string;recorded_by_name:string|null};
type Report={range:{from:string;to:string};
 shipments:{total:number;pending:number;in_flight:number;delivered:number;failed:number;returned:number};
 delivery_time:{average_days:number|null;measured_over:number};
 money:{collected_paise:number;collected_over_orders:number;carrier_cost_paise:number;
  cost_known_for:number;margin_paise:number};
 by_carrier:{carrier:string;parcels:number;cost_paise:number}[];
 by_zone:{zone:string;parcels:number}[]};
type Parcel={id:number;number:string;order:number;order_number:string;status:string;
 status_label:string;carrier:number|null;carrier_name:string;package:number|null;
 tracking_number:string;link:string;notes:string;items:ParcelItem[];events:ParcelEvent[]};
type Local={id?:number;location?:number;is_enabled:boolean;zone_name:string;radius:number|null;
 radius_unit:string;pincodes:string[];minimum_order_paise:number;delivery_charge_paise:number;
 free_over_paise:number|null;estimated_time:string;instructions:string};
type Location={id:number;name:string;address:string;city:string;state:string;pincode:string;
 contact_phone:string;is_default_origin:boolean;is_pickup_enabled:boolean;pickup_hours:string;
 pickup_instructions:string;pickup_ready_hours:number|null;is_active:boolean;
 local_delivery:Local|null};

const SHIPMENT_STATES=[{value:'pending',label:'Pending fulfilment'},{value:'ready',label:'Ready to dispatch'},
 {value:'shipped',label:'Shipped'},{value:'in_transit',label:'In transit'},
 {value:'out_for_delivery',label:'Out for delivery'},{value:'delivered',label:'Delivered'},
 {value:'failed',label:'Failed delivery'},{value:'returned',label:'Returned to origin'}];
// A parcel in one of these is finished; its history is closed.
const SETTLED=['delivered','returned'];
const WEEKDAYS=['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
const PACKAGE_KINDS=[{value:'box',label:'Box'},{value:'envelope',label:'Envelope'},
 {value:'tube',label:'Tube'},{value:'pallet',label:'Pallet'},{value:'custom',label:'Custom'}];
const KINDS=[
 {value:'flat',label:'Flat rate'},
 {value:'free',label:'Free shipping'},
 {value:'weight',label:'By weight'},
 {value:'order_value',label:'By order value'},
 {value:'carrier',label:'Carrier calculated'},
];
const rupees=(paise:number|null|undefined)=>typeof paise!=='number'||!Number.isFinite(paise)?'':(paise/100).toFixed(2);
const toPaise=(value:string)=>value.trim()===''?null:Math.round(Number(value)*100);
const kg=(grams:number|null)=>grams===null||grams===undefined?'':String(grams/1000);
const toGrams=(value:string)=>value.trim()===''?null:Math.round(Number(value)*1000);
const money=(paise:number)=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',
 maximumFractionDigits:0}).format((paise||0)/100);
const daysAgo=(n:number)=>new Date(Date.now()-n*86400000).toISOString().slice(0,10);

type Tab='profiles'|'zones'|'locations'|'timing'|'parcels'|'reports'|'pincodes';

/** Shipping and delivery: where the shop delivers, and what it charges.
 *
 *  Delivery is priced from zones here and nowhere else, so what the owner sets
 *  on this screen is exactly what checkout quotes. A zone with no rate is not
 *  free delivery, it is a refusal -- the banner says so, because a shop that
 *  has configured nothing cannot take orders at all.
 */
export function AdminShipping({api}:{api:Api}){
 const [tab,setTab]=useState<Tab>('zones');
 const [profiles,setProfiles]=useState<Profile[]>([]);
 const [zones,setZones]=useState<Zone[]>([]);
 const [rates,setRates]=useState<Rate[]>([]);
 const [pins,setPins]=useState<Pin[]>([]);
 const [categories,setCategories]=useState<Category[]>([]);
 const [openZone,setOpenZone]=useState<number|null>(null);
 const [openProfile,setOpenProfile]=useState<number|null>(null);
 const [profileProducts,setProfileProducts]=useState<AssignedProduct[]>([]);
 const [moveTo,setMoveTo]=useState<number|''>('');
 const [picked,setPicked]=useState<number[]>([]);
 const [locations,setLocations]=useState<Location[]>([]);
 const [openLocation,setOpenLocation]=useState<number|null>(null);
 const [estimates,setEstimates]=useState<Estimate[]>([]);
 const [holidays,setHolidays]=useState<Holiday[]>([]);
 const [packages,setPackages]=useState<Box[]>([]);
 const [preview,setPreview]=useState<Record<number,Preview>>({});
 const [shipments,setShipments]=useState<Parcel[]>([]);
 const [carriers,setCarriers]=useState<Carrier[]>([]);
 const [openParcel,setOpenParcel]=useState<number|null>(null);
 const [parcelFilter,setParcelFilter]=useState('');
 const [eventDraft,setEventDraft]=useState({status:'in_transit',note:'',location:''});
 const [report,setReport]=useState<Report|null>(null);
 const [reportFrom,setReportFrom]=useState(daysAgo(29));
 const [reportTo,setReportTo]=useState(daysAgo(0));
 const [reportCarrier,setReportCarrier]=useState('');
 const [reportZone,setReportZone]=useState('');
 const [reportStatus,setReportStatus]=useState('');
 const [search,setSearch]=useState('');
 const [loaded,setLoaded]=useState(false);
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');

 const load=useCallback(()=>{
  Promise.all([
   api<Page<Profile>>('shipping-profiles/'),
   api<Page<Zone>>('shipping-zones/'),
   api<Page<Rate>>('shipping-rates/'),
   api<Page<Pin>>('pincodes/'),
   api<Page<Location>>('locations/'),
   api<Page<Estimate>>('delivery-estimates/'),
   api<Page<Holiday>>('holidays/'),
   api<Page<Box>>('packages/'),
   api<Page<Parcel>>('shipments/'),
   api<Page<Carrier>>('carriers/'),
  ]).then(([p,z,r,c,l,e,h,k,sh,ca])=>{
   setProfiles(p.results);setZones(z.results);setRates(r.results);setPins(c.results);setLocations(l.results);
   setEstimates(e.results);setHolidays(h.results);setPackages(k.results);
   setShipments(sh.results);setCarriers(ca.results);
  }).catch(e=>setError((e as Error).message)).finally(()=>setLoaded(true));
  api<Page<Category>>('categories/').then(page=>setCategories(page.results))
   .catch(()=>{/* rates still edit without the category picker */});
 },[api]);
 useEffect(()=>{const timer=setTimeout(load,0);return()=>clearTimeout(timer)},[load]);

 async function act(run:()=>Promise<unknown>,message:string){
  setBusy(true);setError('');setNotice('');
  try{await run();setNotice(message);load()}
  catch(e){setError((e as Error).message)}
  finally{setBusy(false)}
 }

 const defaultProfile=profiles.find(p=>p.is_default)??profiles[0];
 const ratesByZone=useMemo(()=>{
  const map=new Map<number,Rate[]>();
  for(const rate of rates)map.set(rate.zone,[...(map.get(rate.zone)??[]),rate]);
  return map;
 },[rates]);
 // A zone that cannot price anything is the one fault worth shouting about:
 // checkout refuses those orders rather than shipping them free.
 const unpriced=zones.filter(zone=>zone.is_active&&!(ratesByZone.get(zone.id)?.length));
 const visiblePins=useMemo(()=>{
  const term=search.trim().toLowerCase();
  if(!term)return pins;
  return pins.filter(pin=>pin.pincode.startsWith(term)
   ||pin.city.toLowerCase().includes(term)||pin.state.toLowerCase().includes(term));
 },[pins,search]);

 function openProfileProducts(profile:Profile){
  if(openProfile===profile.id){setOpenProfile(null);return}
  setOpenProfile(profile.id);setPicked([]);setMoveTo('');setProfileProducts([]);
  api<{results:AssignedProduct[]}>(`shipping-profiles/${profile.id}/products/`)
   .then(page=>setProfileProducts(page.results))
   .catch(e=>setError((e as Error).message));
 }
 function addProfile(){
  void act(()=>api('shipping-profiles/','POST',
   {name:`Profile ${profiles.length+1}`,description:''}),
   'Profile added. Give it a zone, a rate, and the products it governs.');
 }
 function saveProfile(profile:Profile,patch:Partial<Profile>){
  void act(()=>api(`shipping-profiles/${profile.id}/`,'PATCH',patch),'Profile saved.');
 }
 function removeProfile(profile:Profile){
  if(!window.confirm(`Delete ${profile.name}? Its zones and rates go with it, and its products return to the default profile.`))return;
  void act(()=>api(`shipping-profiles/${profile.id}/`,'DELETE'),'Profile deleted.');
 }
 async function moveProducts(from:Profile){
  if(moveTo===''||picked.length===0)return;
  const target=profiles.find(p=>p.id===moveTo);
  await act(()=>api(`shipping-profiles/${moveTo}/assign/`,'POST',{product_ids:picked}),
   `${picked.length} product${picked.length===1?'':'s'} moved to ${target?.name??'the chosen profile'}.`);
  setPicked([]);setMoveTo('');
  // The list the owner is looking at has just lost those rows, so read it back.
  api<{results:AssignedProduct[]}>(`shipping-profiles/${from.id}/products/`)
   .then(page=>setProfileProducts(page.results))
   .catch(e=>setError((e as Error).message));
 }
 function addZone(){
  if(!defaultProfile)return;
  void act(()=>api('shipping-zones/','POST',{profile:defaultProfile.id,
   name:`Zone ${zones.length+1}`,states:[],pincodes:[],is_fallback:zones.length===0}),
   zones.length===0?'Zone added, and set to cover everywhere else.':'Zone added. Choose the states it covers.');
 }
 function saveZone(zone:Zone,patch:Partial<Zone>){
  void act(()=>api(`shipping-zones/${zone.id}/`,'PATCH',patch),'Zone saved.');
 }
 function removeZone(zone:Zone){
  if(!window.confirm(`Delete the ${zone.name} zone and its rates? This cannot be undone.`))return;
  void act(()=>api(`shipping-zones/${zone.id}/`,'DELETE'),'Zone deleted.');
 }
 function addRate(zone:Zone){
  void act(()=>api('shipping-rates/','POST',{zone:zone.id,name:'Standard',kind:'flat',amount_paise:0}),
   'Rate added. Set what it charges.');
 }
 function saveRate(rate:Rate,patch:Partial<Rate>){
  void act(()=>api(`shipping-rates/${rate.id}/`,'PATCH',patch),'Rate saved.');
 }
 function removeRate(rate:Rate){
  void act(()=>api(`shipping-rates/${rate.id}/`,'DELETE'),'Rate removed.');
 }
 function addLocation(){
  void act(()=>api('locations/','POST',
   {name:`Location ${locations.length+1}`,is_active:true}),
   'Location added. Add its address, then switch on collection or local delivery.');
 }
 function saveLocation(location:Location,patch:Partial<Location>){
  void act(()=>api(`locations/${location.id}/`,'PATCH',patch),'Location saved.');
 }
 function removeLocation(location:Location){
  if(!window.confirm(`Delete ${location.name}? This cannot be undone.`))return;
  void act(()=>api(`locations/${location.id}/`,'DELETE'),'Location deleted.');
 }
 /* Local delivery is one record per location, so a partial write has to carry
    enough for the server to judge it: switching it on with no pincodes is
    refused, and the message says why. */
 function saveLocal(location:Location,patch:Partial<Local>){
  const current=location.local_delivery;
  const body={is_enabled:current?.is_enabled??false,zone_name:current?.zone_name||'Local delivery',
   radius:current?.radius??null,radius_unit:current?.radius_unit||'km',
   pincodes:current?.pincodes??[],minimum_order_paise:current?.minimum_order_paise??0,
   delivery_charge_paise:current?.delivery_charge_paise??0,free_over_paise:current?.free_over_paise??null,
   estimated_time:current?.estimated_time||'',instructions:current?.instructions||'',...patch};
  void act(()=>api(`locations/${location.id}/local-delivery/`,'PUT',body),'Local delivery saved.');
 }
 function addEstimate(){
  void act(()=>api('delivery-estimates/','POST',{zone:null,processing_days:1,
   min_transit_days:2,max_transit_days:5,working_days:[0,1,2,3,4,5]}),
   'Estimate rule added. Set how long you take.');
 }
 function saveEstimate(rule:Estimate,patch:Partial<Estimate>){
  setPreview(current=>({...current,[rule.id]:undefined as unknown as Preview}));
  void act(()=>api(`delivery-estimates/${rule.id}/`,'PATCH',patch),'Estimate saved.');
 }
 function removeEstimate(rule:Estimate){
  void act(()=>api(`delivery-estimates/${rule.id}/`,'DELETE'),'Estimate rule removed.');
 }
 function showPreview(rule:Estimate){
  api<Preview>(`delivery-estimates/${rule.id}/preview/`)
   .then(dates=>setPreview(current=>({...current,[rule.id]:dates})))
   .catch(e=>setError((e as Error).message));
 }
 function addHoliday(){
  const today=new Date().toISOString().slice(0,10);
  void act(()=>api('holidays/','POST',{date:today,name:''}),'Closed day added. Set its date.');
 }
 function saveHoliday(day:Holiday,patch:Partial<Holiday>){
  void act(()=>api(`holidays/${day.id}/`,'PATCH',patch),'Closed day saved.');
 }
 function removeHoliday(day:Holiday){
  void act(()=>api(`holidays/${day.id}/`,'DELETE'),'Closed day removed.');
 }
 function addPackage(){
  void act(()=>api('packages/','POST',{name:`Package ${packages.length+1}`,kind:'box',
   length_cm:30,width_cm:20,height_cm:15}),'Package added.');
 }
 function savePackage(box:Box,patch:Partial<Box>){
  void act(()=>api(`packages/${box.id}/`,'PATCH',patch),'Package saved.');
 }
 function removePackage(box:Box){
  void act(()=>api(`packages/${box.id}/`,'DELETE'),'Package removed.');
 }
 function loadParcels(filter:string){
  api<Page<Parcel>>(`shipments/${filter?`?status=${filter}`:''}`)
   .then(page=>setShipments(page.results))
   .catch(e=>setError((e as Error).message));
 }
 function saveParcel(parcel:Parcel,patch:Partial<Parcel>){
  void act(()=>api(`shipments/${parcel.id}/`,'PATCH',patch),'Parcel saved.');
 }
 /* Status moves through an event, never by writing the field: the history is
    the record, and a parcel that changed state without one would be a gap. */
 function recordEvent(parcel:Parcel){
  void act(()=>api(`shipments/${parcel.id}/event/`,'POST',eventDraft),'Recorded.')
   .then(()=>setEventDraft({status:'in_transit',note:'',location:''}));
 }
 function addCarrier(){
  void act(()=>api('carriers/','POST',{name:`Courier ${carriers.length+1}`}),
   'Courier added. Add its tracking link if it has one.');
 }
 function saveCarrier(carrier:Carrier,patch:Partial<Carrier>){
  void act(()=>api(`carriers/${carrier.id}/`,'PATCH',patch),'Courier saved.');
 }
 function removeCarrier(carrier:Carrier){
  if(!window.confirm(`Delete ${carrier.name}?`))return;
  void act(()=>api(`carriers/${carrier.id}/`,'DELETE'),'Courier removed.');
 }
 function testCarrier(carrier:Carrier){
  api<{connected:boolean;detail:string}>(`carriers/${carrier.id}/test-connection/`,'POST')
   .then(answer=>setNotice(answer.detail))
   .catch(e=>setError((e as Error).message));
 }
 function loadReport(){
  const query=new URLSearchParams({from:reportFrom,to:reportTo});
  if(reportCarrier)query.set('carrier',reportCarrier);
  if(reportZone)query.set('zone',reportZone);
  if(reportStatus)query.set('status',reportStatus);
  setBusy(true);setError('');
  api<Report>(`shipping-report/?${query}`)
   .then(setReport)
   .catch(e=>{setError((e as Error).message);setReport(null)})
   .finally(()=>setBusy(false));
 }
 function addPin(){
  void act(()=>api('pincodes/','POST',{pincode:'',delivery_available:true}),'Row added. Enter its pincode.')
   .catch(()=>{/* surfaced by act */});
 }
 function savePin(pin:Pin,patch:Partial<Pin>){
  void act(()=>api(`pincodes/${pin.id}/`,'PATCH',patch),'Pincode saved.');
 }
 function removePin(pin:Pin){
  void act(()=>api(`pincodes/${pin.id}/`,'DELETE'),'Pincode removed.');
 }

 async function importCsv(file:File){
  setBusy(true);setError('');setNotice('');
  try{
   const body=new FormData();
   body.append('file',file);
   const csrf=document.cookie.split('; ').find(p=>p.startsWith('csrftoken='))?.split('=')[1]||'';
   const response=await fetch('/api/v1/staff/pincodes/bulk-import/',
    {method:'POST',credentials:'include',headers:{'X-CSRFToken':csrf},body});
   const data=await response.json().catch(()=>({}));
   if(!response.ok)throw new Error(typeof data.file==='string'?data.file:(data.file?.[0]??`Import failed (${response.status}).`));
   setNotice(`${data.created} added, ${data.updated} updated${data.error_count?`, ${data.error_count} row(s) skipped.`:'.'}`);
   if(data.errors?.length)setError(data.errors.join(' '));
   load();
  }catch(e){setError((e as Error).message)}
  finally{setBusy(false)}
 }

 if(!loaded)return <p className="adm-shipping-loading">Loading delivery settings…</p>;

 return <div className="adm-shipping">
  <nav className="adm-shipping-tabs" aria-label="Shipping sections">
   <button className={tab==='profiles'?'active':''} onClick={()=>setTab('profiles')}>
    <Package size={16}/> Profiles {profiles.length>1&&<em>{profiles.length}</em>}
   </button>
   <button className={tab==='zones'?'active':''} onClick={()=>setTab('zones')}>
    <Stack size={16}/> Zones and rates
   </button>
   <button className={tab==='locations'?'active':''} onClick={()=>setTab('locations')}>
    <Storefront size={16}/> Locations {locations.length>0&&<em>{locations.length}</em>}
   </button>
   <button className={tab==='timing'?'active':''} onClick={()=>setTab('timing')}>
    <CalendarBlank size={16}/> Packages and timing
   </button>
   <button className={tab==='parcels'?'active':''} onClick={()=>setTab('parcels')}>
    <Truck size={16}/> Parcels {shipments.length>0&&<em>{shipments.length}</em>}
   </button>
   <button className={tab==='reports'?'active':''} onClick={()=>{setTab('reports');if(!report)loadReport()}}>
    <ChartBar size={16}/> Reports
   </button>
   <button className={tab==='pincodes'?'active':''} onClick={()=>setTab('pincodes')}>
    <MapPin size={16}/> Pincodes {pins.length>0&&<em>{pins.length}</em>}
   </button>
  </nav>

  {notice&&<p className="adm-success" role="status">{notice}</p>}
  {error&&<p className="adm-alert" role="alert">{error}</p>}

  {zones.length===0&&<div className="adm-shipping-warn" role="alert">
   <WarningCircle size={20}/>
   <div><strong>No delivery zones yet, so checkout cannot take orders.</strong>
    <span>Add a zone covering where you deliver, then a rate inside it saying what it costs.</span></div>
  </div>}
  {unpriced.length>0&&<div className="adm-shipping-warn" role="alert">
   <WarningCircle size={20}/>
   <div><strong>{unpriced.map(z=>z.name).join(', ')} {unpriced.length===1?'has':'have'} no rate.</strong>
    <span>Orders to {unpriced.length===1?'that zone':'those zones'} are refused at checkout rather than shipped free.</span></div>
  </div>}

  {tab==='profiles'&&<section className="adm-panel">
   <div className="adm-panel-head">
    <div>
     <h2>Shipping profiles</h2>
     <p>A profile is a set of delivery rules and the products it governs. Most shops
      need only the default. Add another when some products genuinely ship differently —
      a machine that goes by freight beside a spool that goes by post.</p>
    </div>
    <button type="button" className="adm-primary" disabled={busy} onClick={addProfile}>
     <Plus size={15}/> Add profile
    </button>
   </div>

   {profiles.map(profile=>{
    const open=openProfile===profile.id;
    const elsewhere=profiles.filter(other=>other.id!==profile.id);
    return <div className={`adm-zone${open?' open':''}`} key={profile.id}>
     <div className="adm-zone-head">
      <button type="button" className="adm-zone-toggle" aria-expanded={open}
              onClick={()=>openProfileProducts(profile)}>
       <strong>{profile.name}{profile.is_default&&<span className="adm-profile-tag">Default</span>}</strong>
       <small>
        {profile.is_default
         ?'Every product no other profile claims'
         :`${profile.product_count} product${profile.product_count===1?'':'s'}`}
        {` · ${profile.zone_count} zone${profile.zone_count===1?'':'s'}`}
       </small>
      </button>
      {!profile.is_default&&<label className="adm-zone-active">
       <input type="checkbox" checked={profile.is_active} disabled={busy}
              onChange={e=>saveProfile(profile,{is_active:e.target.checked})}/> Active
      </label>}
      {!profile.is_default&&<button type="button" className="adm-row-delete" disabled={busy}
              aria-label={`Delete ${profile.name}`} onClick={()=>removeProfile(profile)}><Trash size={15}/></button>}
     </div>

     {open&&<div className="adm-zone-body">
      <div className="adm-zone-grid">
       <label>Profile name
        <input defaultValue={profile.name} disabled={busy||profile.is_default}
               onBlur={e=>e.target.value.trim()&&e.target.value!==profile.name&&saveProfile(profile,{name:e.target.value.trim()})}/>
       </label>
       <label>Description
        <input defaultValue={profile.description} disabled={busy}
               onBlur={e=>e.target.value!==profile.description&&saveProfile(profile,{description:e.target.value})}/>
       </label>
      </div>

      {!profile.is_active&&!profile.is_default&&<p className="adm-shipping-note">
       This profile is switched off, so orders holding its products are refused at
       checkout rather than falling back to the default and charging the wrong price.
      </p>}

      <div className="adm-rate-head">
       <h3>Products</h3>
       {picked.length>0&&<div className="adm-profile-move">
        <span>{picked.length} selected</span>
        <select value={moveTo} aria-label="Move selected products to"
                onChange={e=>setMoveTo(e.target.value?Number(e.target.value):'')}>
         <option value="">Move to…</option>
         {elsewhere.map(other=><option key={other.id} value={other.id}>{other.name}</option>)}
        </select>
        <button type="button" disabled={busy||moveTo===''} onClick={()=>void moveProducts(profile)}>
         Move <ArrowRight size={13}/>
        </button>
       </div>}
      </div>

      {profileProducts.length===0
       ?<p className="adm-shipping-empty">
         {profile.is_default?'Every product has been moved to another profile.':'No products here yet. Move some from the default profile.'}
        </p>
       :<div className="adm-rate-table-wrap"><table className="adm-rate-table adm-profile-table">
         <thead><tr>
          <th className="adm-pick">
           <input type="checkbox" aria-label="Select every product shown"
                  checked={picked.length===profileProducts.length&&profileProducts.length>0}
                  onChange={e=>setPicked(e.target.checked?profileProducts.map(p=>p.id):[])}/>
          </th>
          <th>Product</th><th>Category</th>
         </tr></thead>
         <tbody>{profileProducts.map(product=><tr key={product.id}>
          <td className="adm-pick">
           <input type="checkbox" checked={picked.includes(product.id)}
                  aria-label={`Select ${product.name}`}
                  onChange={e=>setPicked(e.target.checked
                   ?[...picked,product.id]
                   :picked.filter(id=>id!==product.id))}/>
          </td>
          <td>{product.name}</td>
          <td>{product.category}</td>
         </tr>)}</tbody>
        </table></div>}
      {profileProducts.length>=200&&<p className="adm-shipping-note">
       Showing the first 200 products. Move some out to see the rest.
      </p>}
     </div>}
    </div>;
   })}
  </section>}

  {tab==='zones'&&<section className="adm-panel">
   <div className="adm-panel-head">
    <div>
     <h2>Zones and rates</h2>
     <p>A zone is where you deliver. Its rates say what that costs, and the dearest
      rate a basket qualifies for is the one charged — one parcel, one rate.</p>
    </div>
    <button type="button" className="adm-primary" disabled={busy||!defaultProfile} onClick={addZone}>
     <Plus size={15}/> Add zone
    </button>
   </div>

   {zones.length===0
    ?<p className="adm-shipping-empty">No zones yet. Add one to start taking orders.</p>
    :zones.map(zone=>{
     const zoneRates=ratesByZone.get(zone.id)??[];
     const open=openZone===zone.id;
     return <div className={`adm-zone${open?' open':''}`} key={zone.id}>
      <div className="adm-zone-head">
       <button type="button" className="adm-zone-toggle" aria-expanded={open}
               onClick={()=>setOpenZone(open?null:zone.id)}>
        <strong>{zone.name}</strong>
        <small>{zone.is_fallback?'Everywhere else'
         :zone.states.length?`${zone.states.length} state${zone.states.length===1?'':'s'}`
         :'Nowhere yet'}
         {zone.pincodes.length>0&&` · ${zone.pincodes.length} pincode${zone.pincodes.length===1?'':'s'}`}
         {` · ${zoneRates.length} rate${zoneRates.length===1?'':'s'}`}</small>
       </button>
       <label className="adm-zone-active">
        <input type="checkbox" checked={zone.is_active} disabled={busy}
               onChange={e=>saveZone(zone,{is_active:e.target.checked})}/> Active
       </label>
       <button type="button" className="adm-row-delete" disabled={busy}
               aria-label={`Delete ${zone.name}`} onClick={()=>removeZone(zone)}><Trash size={15}/></button>
      </div>

      {open&&<div className="adm-zone-body">
       <div className="adm-zone-grid">
        <label>Zone name
         <input defaultValue={zone.name} disabled={busy}
                onBlur={e=>e.target.value.trim()&&e.target.value!==zone.name&&saveZone(zone,{name:e.target.value.trim()})}/>
        </label>
        <label className="adm-zone-check">
         <input type="checkbox" checked={zone.is_fallback} disabled={busy}
                onChange={e=>saveZone(zone,{is_fallback:e.target.checked})}/>
         <span>Cover everywhere else
          <small>Takes any address your other zones do not name, including a basket
           quoted before the shopper has chosen a state.</small></span>
        </label>
       </div>

       {!zone.is_fallback&&<fieldset className="adm-zone-states">
        <legend>States this zone covers</legend>
        <div>
         {INDIAN_STATES.map(state=>{
          const on=zone.states.some(name=>name.toLowerCase()===state.toLowerCase());
          return <label key={state} className={on?'on':''}>
           <input type="checkbox" checked={on} disabled={busy}
                  onChange={e=>saveZone(zone,{states:e.target.checked
                   ?[...zone.states,state]
                   :zone.states.filter(name=>name.toLowerCase()!==state.toLowerCase())})}/>
           {state}
          </label>;
         })}
        </div>
       </fieldset>}

       <label className="adm-zone-pins">Pincodes that belong to this zone whatever their state
        <textarea rows={2} defaultValue={zone.pincodes.join(', ')} disabled={busy}
                  placeholder="744101, 682001"
                  onBlur={e=>saveZone(zone,{pincodes:e.target.value.split(/[,\s]+/).map(v=>v.trim()).filter(Boolean)})}/>
       </label>

       <div className="adm-rate-head">
        <h3>Rates</h3>
        <button type="button" disabled={busy} onClick={()=>addRate(zone)}><Plus size={14}/> Add rate</button>
       </div>
       {zoneRates.length===0
        ?<p className="adm-shipping-empty">No rate here, so orders to this zone are refused.</p>
        :<div className="adm-rate-table-wrap"><table className="adm-rate-table">
         <thead><tr>
          <th>Name</th><th>Type</th><th>Charge</th><th>Only for</th>
          <th>Order value</th><th>Weight (kg)</th><th>Free over</th><th>Days</th><th/>
         </tr></thead>
         <tbody>{zoneRates.map(rate=><tr key={rate.id} className={rate.is_active?'':'off'}>
          <td><input defaultValue={rate.name} disabled={busy} aria-label="Rate name"
                     onBlur={e=>e.target.value.trim()!==rate.name&&e.target.value.trim()&&saveRate(rate,{name:e.target.value.trim()})}/></td>
          <td><select value={rate.kind} disabled={busy} aria-label="Rate type"
                      onChange={e=>saveRate(rate,{kind:e.target.value})}>
           {KINDS.map(k=><option key={k.value} value={k.value}>{k.label}</option>)}
          </select></td>
          <td><input type="number" min="0" step="0.01" inputMode="decimal" aria-label="Charge"
                     defaultValue={rupees(rate.amount_paise)} disabled={busy||rate.kind==='free'}
                     onBlur={e=>saveRate(rate,{amount_paise:toPaise(e.target.value)??0})}/></td>
          <td><select value={rate.category??''} disabled={busy} aria-label="Category"
                      onChange={e=>saveRate(rate,{category:e.target.value?Number(e.target.value):null})}>
           <option value="">Whole basket</option>
           {categories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}
          </select></td>
          <td className="adm-rate-range">
           <input type="number" min="0" step="1" aria-label="Minimum order value"
                  defaultValue={rupees(rate.min_order_paise)} disabled={busy}
                  onBlur={e=>saveRate(rate,{min_order_paise:toPaise(e.target.value)??0})}/>
           <input type="number" min="0" step="1" aria-label="Maximum order value" placeholder="any"
                  defaultValue={rupees(rate.max_order_paise)} disabled={busy}
                  onBlur={e=>saveRate(rate,{max_order_paise:toPaise(e.target.value)})}/>
          </td>
          <td className="adm-rate-range">
           <input type="number" min="0" step="0.1" aria-label="Minimum weight"
                  defaultValue={kg(rate.min_grams)} disabled={busy}
                  onBlur={e=>saveRate(rate,{min_grams:toGrams(e.target.value)??0})}/>
           <input type="number" min="0" step="0.1" aria-label="Maximum weight" placeholder="any"
                  defaultValue={kg(rate.max_grams)} disabled={busy}
                  onBlur={e=>saveRate(rate,{max_grams:toGrams(e.target.value)})}/>
          </td>
          <td><input type="number" min="0" step="1" aria-label="Free over" placeholder="never"
                     defaultValue={rupees(rate.free_over_paise)} disabled={busy}
                     onBlur={e=>saveRate(rate,{free_over_paise:toPaise(e.target.value)})}/></td>
          <td className="adm-rate-range">
           <input type="number" min="0" step="1" aria-label="Fastest delivery days" placeholder="–"
                  defaultValue={rate.min_delivery_days??''} disabled={busy}
                  onBlur={e=>saveRate(rate,{min_delivery_days:e.target.value?Number(e.target.value):null})}/>
           <input type="number" min="0" step="1" aria-label="Slowest delivery days" placeholder="–"
                  defaultValue={rate.max_delivery_days??''} disabled={busy}
                  onBlur={e=>saveRate(rate,{max_delivery_days:e.target.value?Number(e.target.value):null})}/>
          </td>
          <td className="adm-rate-actions">
           <label><input type="checkbox" checked={rate.is_active} disabled={busy}
                         aria-label={`${rate.name} active`}
                         onChange={e=>saveRate(rate,{is_active:e.target.checked})}/></label>
           <button type="button" className="adm-row-delete" disabled={busy}
                   aria-label={`Delete ${rate.name}`} onClick={()=>removeRate(rate)}><Trash size={14}/></button>
          </td>
         </tr>)}</tbody>
        </table></div>}
       {zoneRates.some(r=>r.kind==='carrier')&&<p className="adm-shipping-note">
        Carrier-calculated rates stay unavailable at checkout until a courier is connected.
       </p>}
       {/* Two things can answer "how long": these day counts and a delivery
           estimate rule. The rule wins, so saying so here saves the owner
           wondering why the number they typed never appears. */}
       {estimates.length>0&&zoneRates.some(r=>r.min_delivery_days||r.max_delivery_days)&&
        <p className="adm-shipping-note">
         The Days column is only a fallback. You have a delivery estimate rule, so customers
         see real dates worked out from your working days and holidays instead — edit those
         in <strong>Packages and timing</strong>.
        </p>}
      </div>}
     </div>;
    })}
  </section>}

  {tab==='locations'&&<section className="adm-panel">
   <div className="adm-panel-head">
    <div>
     <h2>Locations</h2>
     <p>Where your stock lives. A location can let customers collect from it, deliver
      around it on your own rounds, or simply be where parcels leave from. Both
      collection and local delivery sit outside couriers and zones entirely.</p>
    </div>
    <button type="button" className="adm-primary" disabled={busy} onClick={addLocation}>
     <Plus size={15}/> Add location
    </button>
   </div>

   {locations.length===0
    ?<p className="adm-shipping-empty">No locations yet. Add one to offer collection or local delivery.</p>
    :locations.map(location=>{
     const open=openLocation===location.id;
     const local=location.local_delivery;
     return <div className={`adm-zone${open?' open':''}`} key={location.id}>
      <div className="adm-zone-head">
       <button type="button" className="adm-zone-toggle" aria-expanded={open}
               onClick={()=>setOpenLocation(open?null:location.id)}>
        <strong>{location.name}{location.is_default_origin&&<span className="adm-profile-tag">Origin</span>}</strong>
        <small>
         {[location.city,location.state].filter(Boolean).join(', ')||'No address yet'}
         {location.is_pickup_enabled?' · Collection':''}
         {local?.is_enabled?' · Local delivery':''}
        </small>
       </button>
       <label className="adm-zone-active">
        <input type="checkbox" checked={location.is_active} disabled={busy}
               onChange={e=>saveLocation(location,{is_active:e.target.checked})}/> Active
       </label>
       <button type="button" className="adm-row-delete" disabled={busy}
               aria-label={`Delete ${location.name}`} onClick={()=>removeLocation(location)}><Trash size={15}/></button>
      </div>

      {open&&<div className="adm-zone-body">
       <div className="adm-loc-grid">
        <label>Name<input defaultValue={location.name} disabled={busy}
          onBlur={e=>e.target.value.trim()&&e.target.value!==location.name&&saveLocation(location,{name:e.target.value.trim()})}/></label>
        <label>Contact number<input defaultValue={location.contact_phone} disabled={busy}
          onBlur={e=>e.target.value!==location.contact_phone&&saveLocation(location,{contact_phone:e.target.value})}/></label>
        <label className="adm-loc-wide">Address<textarea rows={2} defaultValue={location.address} disabled={busy}
          onBlur={e=>e.target.value!==location.address&&saveLocation(location,{address:e.target.value})}/></label>
        <label>City<input defaultValue={location.city} disabled={busy}
          onBlur={e=>e.target.value!==location.city&&saveLocation(location,{city:e.target.value})}/></label>
        <label>State<input defaultValue={location.state} disabled={busy}
          onBlur={e=>e.target.value!==location.state&&saveLocation(location,{state:e.target.value})}/></label>
        <label>Pincode<input inputMode="numeric" maxLength={6} defaultValue={location.pincode} disabled={busy}
          onBlur={e=>e.target.value!==location.pincode&&saveLocation(location,{pincode:e.target.value})}/></label>
        <label className="adm-zone-check adm-loc-wide">
         <input type="checkbox" checked={location.is_default_origin} disabled={busy}
                onChange={e=>saveLocation(location,{is_default_origin:e.target.checked})}/>
         <span>Parcels leave from here
          <small>One location carries this, so there is never a question of where stock ships from.</small></span>
        </label>
       </div>

       {/* ---- collection ---- */}
       <div className="adm-rate-head"><h3>Collection</h3></div>
       <label className="adm-zone-check">
        <input type="checkbox" checked={location.is_pickup_enabled} disabled={busy}
               onChange={e=>saveLocation(location,{is_pickup_enabled:e.target.checked})}/>
        <span>Customers may collect from here
         <small>Offered at checkout free of charge, and offered even when no courier
          will carry the basket. Needs an address above.</small></span>
       </label>
       {location.is_pickup_enabled&&<div className="adm-loc-grid">
        <label>Opening hours<input placeholder="Mon–Sat, 10am–7pm"
          defaultValue={location.pickup_hours} disabled={busy}
          onBlur={e=>e.target.value!==location.pickup_hours&&saveLocation(location,{pickup_hours:e.target.value})}/></label>
        <label>Ready in (hours)<input type="number" min="0" step="1" placeholder="–"
          defaultValue={location.pickup_ready_hours??''} disabled={busy}
          onBlur={e=>saveLocation(location,{pickup_ready_hours:e.target.value?Number(e.target.value):null})}/></label>
        <label className="adm-loc-wide">Instructions for the customer
         <textarea rows={2} defaultValue={location.pickup_instructions} disabled={busy}
           onBlur={e=>e.target.value!==location.pickup_instructions&&saveLocation(location,{pickup_instructions:e.target.value})}/></label>
       </div>}

       {/* ---- local delivery ---- */}
       <div className="adm-rate-head"><h3>Local delivery</h3></div>
       <label className="adm-zone-check">
        <input type="checkbox" checked={!!local?.is_enabled} disabled={busy}
               onChange={e=>saveLocal(location,{is_enabled:e.target.checked,
                pincodes:local?.pincodes??[],zone_name:local?.zone_name||'Local delivery',
                delivery_charge_paise:local?.delivery_charge_paise??0})}/>
        <span>We deliver around here ourselves
         <small>Not a courier, so it ignores profiles, zones and rates. Offered beside
          posting when the customer's pincode is listed below.</small></span>
       </label>
       {local?.is_enabled&&<>
        <div className="adm-loc-grid">
         <label>What to call it<input defaultValue={local.zone_name} disabled={busy}
           onBlur={e=>e.target.value.trim()&&saveLocal(location,{zone_name:e.target.value.trim()})}/></label>
         <label>Charge (₹)<input type="number" min="0" step="0.01" inputMode="decimal"
           defaultValue={rupees(local.delivery_charge_paise)} disabled={busy}
           onBlur={e=>saveLocal(location,{delivery_charge_paise:toPaise(e.target.value)??0})}/></label>
         <label>Minimum order (₹)<input type="number" min="0" step="1" placeholder="none"
           defaultValue={rupees(local.minimum_order_paise)} disabled={busy}
           onBlur={e=>saveLocal(location,{minimum_order_paise:toPaise(e.target.value)??0})}/></label>
         <label>Free over (₹)<input type="number" min="0" step="1" placeholder="never"
           defaultValue={rupees(local.free_over_paise)} disabled={busy}
           onBlur={e=>saveLocal(location,{free_over_paise:toPaise(e.target.value)})}/></label>
         <label>Radius<input type="number" min="0" step="1" placeholder="–"
           defaultValue={local.radius??''} disabled={busy}
           onBlur={e=>saveLocal(location,{radius:e.target.value?Number(e.target.value):null})}/></label>
         <label>Unit
          <select value={local.radius_unit} disabled={busy}
                  onChange={e=>saveLocal(location,{radius_unit:e.target.value})}>
           <option value="km">Kilometres</option><option value="mi">Miles</option>
          </select>
         </label>
         <label className="adm-loc-wide">When it arrives
          <input placeholder="Same day if ordered before 2pm" defaultValue={local.estimated_time} disabled={busy}
            onBlur={e=>e.target.value!==local.estimated_time&&saveLocal(location,{estimated_time:e.target.value})}/></label>
         <label className="adm-loc-wide">Pincodes you deliver to
          <textarea rows={2} placeholder="600001, 600002" defaultValue={(local.pincodes??[]).join(', ')} disabled={busy}
            onBlur={e=>saveLocal(location,{pincodes:e.target.value.split(/[,\s]+/).map(v=>v.trim()).filter(Boolean)})}/></label>
         <label className="adm-loc-wide">Instructions for the customer
          <textarea rows={2} defaultValue={local.instructions} disabled={busy}
            onBlur={e=>e.target.value!==local.instructions&&saveLocal(location,{instructions:e.target.value})}/></label>
        </div>
        <p className="adm-shipping-note">
         The pincode list is what decides eligibility. A radius is recorded for the day
         a geocoding service is connected, but nothing measures distance yet — a radius
         with no pincodes beside it would offer local delivery to nobody.
        </p>
       </>}
      </div>}
     </div>;
    })}
  </section>}

  {tab==='timing'&&<section className="adm-panel">
   <div className="adm-panel-head">
    <div>
     <h2>Packages and timing</h2>
     <p>The boxes you pack into, and how long you take. Estimates are counted in
      working days — closed days and holidays are stepped over, not counted — so
      the date a customer sees is a date you can actually meet.</p>
    </div>
   </div>

   {/* ---- estimate rules ---- */}
   <div className="adm-rate-head">
    <h3>Delivery estimates</h3>
    <button type="button" disabled={busy} onClick={addEstimate}><Plus size={14}/> Add rule</button>
   </div>
   {estimates.length===0
    ?<p className="adm-shipping-empty">
      No estimate rule, so no delivery date is promised anywhere. Add one and the
      checkout starts showing real dates.
     </p>
    :<div className="adm-rate-table-wrap"><table className="adm-rate-table">
      <thead><tr>
       <th>Applies to</th><th>Processing</th><th>Transit (days)</th><th>Cutoff</th>
       <th>Open days</th><th>Promises</th><th/>
      </tr></thead>
      <tbody>{estimates.map(rule=><tr key={rule.id} className={rule.is_active?'':'off'}>
       <td>
        <select value={rule.zone??''} disabled={busy} aria-label="Applies to"
                onChange={e=>saveEstimate(rule,{zone:e.target.value?Number(e.target.value):null})}>
         <option value="">Every zone</option>
         {zones.map(z=><option key={z.id} value={z.id}>{z.name}</option>)}
        </select>
       </td>
       <td><input type="number" min="0" step="1" aria-label="Processing days"
                  defaultValue={rule.processing_days} disabled={busy}
                  onBlur={e=>saveEstimate(rule,{processing_days:Number(e.target.value||0)})}/></td>
       <td className="adm-rate-range">
        <input type="number" min="0" step="1" aria-label="Fastest transit"
               defaultValue={rule.min_transit_days} disabled={busy}
               onBlur={e=>saveEstimate(rule,{min_transit_days:Number(e.target.value||0)})}/>
        <input type="number" min="0" step="1" aria-label="Slowest transit"
               defaultValue={rule.max_transit_days} disabled={busy}
               onBlur={e=>saveEstimate(rule,{max_transit_days:Number(e.target.value||0)})}/>
       </td>
       <td><input type="time" aria-label="Dispatch cutoff" placeholder="none"
                  defaultValue={rule.cutoff_time??''} disabled={busy}
                  onBlur={e=>saveEstimate(rule,{cutoff_time:e.target.value||null})}/></td>
       <td className="adm-weekdays">
        {WEEKDAYS.map((label,index)=>{
         const on=(rule.open_weekdays??[]).includes(index);
         return <label key={label} className={on?'on':''} title={label}>
          <input type="checkbox" checked={on} disabled={busy}
                 aria-label={`${label} open`}
                 onChange={e=>saveEstimate(rule,{working_days:e.target.checked
                  ?[...(rule.open_weekdays??[]),index]
                  :(rule.open_weekdays??[]).filter(day=>day!==index)})}/>
          <span>{label.slice(0,1)}</span>
         </label>;
        })}
       </td>
       <td className="adm-promise">
        {preview[rule.id]
         ?<><strong>{preview[rule.id]?.latest_date}</strong><small>out {preview[rule.id]?.dispatch_date}</small></>
         :<button type="button" className="adm-link" disabled={busy}
                  onClick={()=>showPreview(rule)}>Preview</button>}
       </td>
       <td className="adm-rate-actions">
        <label><input type="checkbox" checked={rule.is_active} disabled={busy}
                      aria-label="Rule active"
                      onChange={e=>saveEstimate(rule,{is_active:e.target.checked})}/></label>
        <button type="button" className="adm-row-delete" disabled={busy}
                aria-label="Delete rule" onClick={()=>removeEstimate(rule)}><Trash size={14}/></button>
       </td>
      </tr>)}</tbody>
     </table></div>}
   <p className="adm-shipping-note">
    A rule naming a zone overrides the "every zone" one for that zone alone. Preview
    shows what an order placed right now would be promised.
   </p>

   {/* ---- holidays ---- */}
   <div className="adm-rate-head">
    <h3>Days you are closed</h3>
    <button type="button" disabled={busy} onClick={addHoliday}><Plus size={14}/> Add day</button>
   </div>
   {holidays.length===0
    ?<p className="adm-shipping-empty">No closures ahead. Estimates count every open weekday.</p>
    :<div className="adm-rate-table-wrap"><table className="adm-rate-table adm-profile-table">
      <thead><tr><th>Date</th><th>What for</th><th/></tr></thead>
      <tbody>{holidays.map(day=><tr key={day.id}>
       <td><input type="date" defaultValue={day.date} disabled={busy} aria-label="Closed date"
                  onBlur={e=>e.target.value!==day.date&&saveHoliday(day,{date:e.target.value})}/></td>
       <td><input defaultValue={day.name} disabled={busy} aria-label="Reason" placeholder="Festival"
                  onBlur={e=>e.target.value!==day.name&&saveHoliday(day,{name:e.target.value})}/></td>
       <td><button type="button" className="adm-row-delete" disabled={busy}
                   aria-label={`Delete ${day.date}`} onClick={()=>removeHoliday(day)}><Trash size={14}/></button></td>
      </tr>)}</tbody>
     </table></div>}

   {/* ---- packages ---- */}
   <div className="adm-rate-head">
    <h3>Packages</h3>
    <button type="button" disabled={busy} onClick={addPackage}><Plus size={14}/> Add package</button>
   </div>
   {packages.length===0
    ?<p className="adm-shipping-empty">No packages yet. Add the boxes you actually pack into.</p>
    :<div className="adm-rate-table-wrap"><table className="adm-rate-table">
      <thead><tr>
       <th>Name</th><th>Type</th><th>L × W × H (cm)</th><th>Empty weight (g)</th>
       <th>Default</th><th/>
      </tr></thead>
      <tbody>{packages.map(box=><tr key={box.id} className={box.is_active?'':'off'}>
       <td><input defaultValue={box.name} disabled={busy} aria-label="Package name"
                  onBlur={e=>e.target.value.trim()&&e.target.value!==box.name&&savePackage(box,{name:e.target.value.trim()})}/></td>
       <td><select value={box.kind} disabled={busy} aria-label="Package type"
                   onChange={e=>savePackage(box,{kind:e.target.value})}>
        {PACKAGE_KINDS.map(k=><option key={k.value} value={k.value}>{k.label}</option>)}
       </select></td>
       <td className="adm-rate-range">
        <input type="number" min="0" step="1" aria-label="Length" defaultValue={box.length_cm} disabled={busy}
               onBlur={e=>savePackage(box,{length_cm:Number(e.target.value||0)})}/>
        <input type="number" min="0" step="1" aria-label="Width" defaultValue={box.width_cm} disabled={busy}
               onBlur={e=>savePackage(box,{width_cm:Number(e.target.value||0)})}/>
        <input type="number" min="0" step="1" aria-label="Height" defaultValue={box.height_cm} disabled={busy}
               onBlur={e=>savePackage(box,{height_cm:Number(e.target.value||0)})}/>
       </td>
       <td><input type="number" min="0" step="1" aria-label="Empty weight"
                  defaultValue={box.empty_weight_grams} disabled={busy}
                  onBlur={e=>savePackage(box,{empty_weight_grams:Number(e.target.value||0)})}/></td>
       <td><input type="radio" name="default-package" checked={box.is_default} disabled={busy}
                  aria-label={`${box.name} is the default`}
                  onChange={()=>savePackage(box,{is_default:true})}/></td>
       <td className="adm-rate-actions">
        <label><input type="checkbox" checked={box.is_active} disabled={busy}
                      aria-label={`${box.name} active`}
                      onChange={e=>savePackage(box,{is_active:e.target.checked})}/></label>
        <button type="button" className="adm-row-delete" disabled={busy}
                aria-label={`Delete ${box.name}`} onClick={()=>removePackage(box)}><Trash size={14}/></button>
       </td>
      </tr>)}</tbody>
     </table></div>}
  </section>}

  {tab==='parcels'&&<section className="adm-panel">
   <div className="adm-panel-head">
    <div>
     <h2>Parcels</h2>
     <p>Every box that has left, and where it got to. A parcel moves on its own —
      the order follows only when everything is on its way, and again when it all
      arrives. Nothing here is shown to customers.</p>
    </div>
    <select value={parcelFilter} aria-label="Filter parcels by status"
            onChange={e=>{setParcelFilter(e.target.value);loadParcels(e.target.value)}}>
     <option value="">All parcels</option>
     {SHIPMENT_STATES.map(s=><option key={s.value} value={s.value}>{s.label}</option>)}
    </select>
   </div>

   {shipments.length===0
    ?<p className="adm-shipping-empty">
      {parcelFilter?'No parcels in that state.':'No parcels yet. They appear here as orders are dispatched.'}
     </p>
    :shipments.map(parcel=>{
     const open=openParcel===parcel.id;
     return <div className={`adm-zone${open?' open':''}`} key={parcel.id}>
      <div className="adm-zone-head">
       <button type="button" className="adm-zone-toggle" aria-expanded={open}
               onClick={()=>setOpenParcel(open?null:parcel.id)}>
        <strong>{parcel.number}
         <span className={`adm-parcel-state is-${parcel.status}`}>{parcel.status_label}</span>
        </strong>
        <small>
         Order {parcel.order_number}
         {parcel.carrier_name?` · ${parcel.carrier_name}`:''}
         {parcel.tracking_number?` · ${parcel.tracking_number}`:''}
         {` · ${parcel.items.length} line${parcel.items.length===1?'':'s'}`}
        </small>
       </button>
       {parcel.link&&<a className="adm-link" href={parcel.link} target="_blank" rel="noreferrer">Track</a>}
      </div>

      {open&&<div className="adm-zone-body">
       <div className="adm-loc-grid">
        <label>Tracking number<input defaultValue={parcel.tracking_number} disabled={busy}
          onBlur={e=>e.target.value!==parcel.tracking_number&&saveParcel(parcel,{tracking_number:e.target.value})}/></label>
        <label>Carrier
         <select value={parcel.carrier??''} disabled={busy}
                 onChange={e=>saveParcel(parcel,{carrier:e.target.value?Number(e.target.value):null})}>
          <option value="">Not recorded</option>
          {carriers.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}
         </select>
        </label>
        <label>Package
         <select value={parcel.package??''} disabled={busy}
                 onChange={e=>saveParcel(parcel,{package:e.target.value?Number(e.target.value):null})}>
          <option value="">Not recorded</option>
          {packages.map(k=><option key={k.id} value={k.id}>{k.name}</option>)}
         </select>
        </label>
        <label className="adm-loc-wide">Notes<textarea rows={2} defaultValue={parcel.notes} disabled={busy}
          onBlur={e=>e.target.value!==parcel.notes&&saveParcel(parcel,{notes:e.target.value})}/></label>
       </div>

       <div className="adm-rate-head"><h3>Contents</h3></div>
       <div className="adm-rate-table-wrap"><table className="adm-rate-table adm-profile-table">
        <thead><tr><th>SKU</th><th>Item</th><th>Qty</th></tr></thead>
        <tbody>{parcel.items.map(item=><tr key={item.id}>
         <td>{item.sku}</td><td>{item.name}</td><td>{item.quantity}</td>
        </tr>)}</tbody>
       </table></div>

       <div className="adm-rate-head">
        <h3>Record what happened</h3>
       </div>
       {SETTLED.includes(parcel.status)
        ?<p className="adm-shipping-note">
          This parcel is {parcel.status_label.toLowerCase()}, so its history is closed.
          Pack a new parcel if something needs sending again.
         </p>
        :<div className="adm-event-form">
          <select value={eventDraft.status} aria-label="New status"
                  onChange={e=>setEventDraft({...eventDraft,status:e.target.value})}>
           {SHIPMENT_STATES.map(s=><option key={s.value} value={s.value}>{s.label}</option>)}
          </select>
          <input placeholder="Note, e.g. held at depot" aria-label="Note"
                 value={eventDraft.note} onChange={e=>setEventDraft({...eventDraft,note:e.target.value})}/>
          <input placeholder="Where" aria-label="Location"
                 value={eventDraft.location} onChange={e=>setEventDraft({...eventDraft,location:e.target.value})}/>
          <button type="button" className="adm-primary" disabled={busy}
                  onClick={()=>recordEvent(parcel)}>Record</button>
         </div>}

       <div className="adm-rate-head"><h3>History</h3></div>
       <ol className="adm-timeline">
        {parcel.events.map(event=><li key={event.id}>
         <span className={`adm-parcel-state is-${event.status}`}>{event.status_label}</span>
         <span className="adm-timeline-body">
          {event.note||'—'}
          <small>
           {new Date(event.occurred_at).toLocaleString('en-IN',{dateStyle:'medium',timeStyle:'short'})}
           {event.location?` · ${event.location}`:''}
           {event.recorded_by_name?` · ${event.recorded_by_name}`:''}
          </small>
         </span>
        </li>)}
       </ol>
      </div>}
     </div>;
    })}

   {/* ---- carriers ---- */}
   <div className="adm-rate-head">
    <h3>Couriers</h3>
    <button type="button" disabled={busy} onClick={addCarrier}><Plus size={14}/> Add courier</button>
   </div>
   {carriers.length===0
    ?<p className="adm-shipping-empty">No couriers recorded. Add the ones you actually use.</p>
    :<div className="adm-rate-table-wrap"><table className="adm-rate-table">
      <thead><tr>
       <th>Name</th><th>Tracking link template</th><th>Credentials variable</th>
       <th>Connected</th><th/>
      </tr></thead>
      <tbody>{carriers.map(c=><tr key={c.id} className={c.is_active?'':'off'}>
       <td><input defaultValue={c.name} disabled={busy} aria-label="Courier name"
                  onBlur={e=>e.target.value.trim()&&e.target.value!==c.name&&saveCarrier(c,{name:e.target.value.trim()})}/></td>
       <td><input defaultValue={c.tracking_url_template} disabled={busy}
                  placeholder="https://courier.com/track/{tracking_number}"
                  aria-label="Tracking link template"
                  onBlur={e=>e.target.value!==c.tracking_url_template&&saveCarrier(c,{tracking_url_template:e.target.value})}/></td>
       <td><input defaultValue={c.credentials_env} disabled={busy} placeholder="SHIPROCKET_TOKEN"
                  aria-label="Credentials environment variable"
                  onBlur={e=>e.target.value!==c.credentials_env&&saveCarrier(c,{credentials_env:e.target.value})}/></td>
       <td><button type="button" className="adm-link" disabled={busy}
                   onClick={()=>testCarrier(c)}>Test</button></td>
       <td className="adm-rate-actions">
        <label><input type="checkbox" checked={c.is_active} disabled={busy}
                      aria-label={`${c.name} active`}
                      onChange={e=>saveCarrier(c,{is_active:e.target.checked})}/></label>
        <button type="button" className="adm-row-delete" disabled={busy}
                aria-label={`Delete ${c.name}`} onClick={()=>removeCarrier(c)}><Trash size={14}/></button>
       </td>
      </tr>)}</tbody>
     </table></div>}
   <p className="adm-shipping-note">
    Only the <em>name</em> of an environment variable goes in that column — never a key.
    No courier integration is written yet, so parcels are booked by hand and their
    tracking numbers typed in.
   </p>
  </section>}

  {tab==='reports'&&<section className="adm-panel">
   <div className="adm-panel-head">
    <div>
     <h2>Delivery reports</h2>
     <p>What delivery cost, what it earned, and how long it took. Averages say
      how many parcels they rest on, because a figure drawn from three parcels
      is not a month.</p>
    </div>
   </div>

   <div className="adm-report-filters">
    <label>From<input type="date" value={reportFrom} max={reportTo}
      onChange={e=>setReportFrom(e.target.value)}/></label>
    <label>To<input type="date" value={reportTo} min={reportFrom}
      onChange={e=>setReportTo(e.target.value)}/></label>
    <label>Courier
     <select value={reportCarrier} onChange={e=>setReportCarrier(e.target.value)}>
      <option value="">Any</option>
      {carriers.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}
     </select>
    </label>
    <label>Zone
     <select value={reportZone} onChange={e=>setReportZone(e.target.value)}>
      <option value="">Any</option>
      {zones.map(z=><option key={z.id} value={z.name}>{z.name}</option>)}
     </select>
    </label>
    <label>State
     <select value={reportStatus} onChange={e=>setReportStatus(e.target.value)}>
      <option value="">Any</option>
      {SHIPMENT_STATES.map(s=><option key={s.value} value={s.value}>{s.label}</option>)}
     </select>
    </label>
    <button type="button" className="adm-primary" disabled={busy} onClick={loadReport}>Show</button>
   </div>

   {!report
    ?<p className="adm-shipping-empty">Choose a range and press Show.</p>
    :<>
     <div className="adm-report-tiles">
      <div className="adm-tile"><span>Parcels</span><strong>{report.shipments.total}</strong></div>
      <div className="adm-tile"><span>Awaiting dispatch</span><strong>{report.shipments.pending}</strong></div>
      <div className="adm-tile"><span>On their way</span><strong>{report.shipments.in_flight}</strong></div>
      <div className="adm-tile"><span>Delivered</span><strong>{report.shipments.delivered}</strong></div>
      <div className={`adm-tile${report.shipments.failed?' is-bad':''}`}>
       <span>Failed delivery</span><strong>{report.shipments.failed}</strong></div>
      <div className={`adm-tile${report.shipments.returned?' is-bad':''}`}>
       <span>Returned to origin</span><strong>{report.shipments.returned}</strong></div>
     </div>

     <div className="adm-report-tiles">
      <div className="adm-tile">
       <span>Average time to arrive</span>
       <strong>{report.delivery_time.average_days!==null?`${report.delivery_time.average_days} days`:'—'}</strong>
       <small>{report.delivery_time.measured_over
        ?`over ${report.delivery_time.measured_over} delivered parcel${report.delivery_time.measured_over===1?'':'s'}`
        :'nothing has arrived in this range'}</small>
      </div>
      <div className="adm-tile">
       <span>Delivery charged</span><strong>{money(report.money.collected_paise)}</strong>
       <small>across {report.money.collected_over_orders} paid order{report.money.collected_over_orders===1?'':'s'}</small>
      </div>
      <div className="adm-tile">
       <span>Paid to couriers</span><strong>{money(report.money.carrier_cost_paise)}</strong>
       <small>{report.money.cost_known_for
        ?`${report.money.cost_known_for} of ${report.shipments.total} parcels billed`
        :'no courier bills entered yet'}</small>
      </div>
      <div className={`adm-tile${report.money.margin_paise<0?' is-bad':''}`}>
       <span>Difference</span><strong>{money(report.money.margin_paise)}</strong>
       <small>{report.money.cost_known_for<report.shipments.total
        ? 'incomplete — some courier bills are not entered'
        : 'all parcels billed'}</small>
      </div>
     </div>

     <div className="adm-rate-head"><h3>By courier</h3></div>
     {report.by_carrier.length===0
      ?<p className="adm-shipping-empty">No parcels in this range.</p>
      :<div className="adm-rate-table-wrap"><table className="adm-rate-table adm-profile-table">
        <thead><tr><th>Courier</th><th>Parcels</th><th>Billed</th></tr></thead>
        <tbody>{report.by_carrier.map(row=><tr key={row.carrier}>
         <td>{row.carrier}</td><td>{row.parcels}</td><td>{money(row.cost_paise)}</td>
        </tr>)}</tbody>
       </table></div>}

     <div className="adm-rate-head"><h3>By zone</h3></div>
     {report.by_zone.length===0
      ?<p className="adm-shipping-empty">No parcels in this range.</p>
      :<div className="adm-rate-table-wrap"><table className="adm-rate-table adm-profile-table">
        <thead><tr><th>Zone</th><th>Parcels</th></tr></thead>
        <tbody>{report.by_zone.map(row=><tr key={row.zone}>
         <td>{row.zone}</td><td>{row.parcels}</td>
        </tr>)}</tbody>
       </table></div>}
    </>}
  </section>}

  {tab==='pincodes'&&<section className="adm-panel">
   <div className="adm-panel-head">
    <div>
     <h2>Pincodes</h2>
     <p>Exceptions only. A pincode not listed here is delivered to normally —
      this table is for somewhere you do not serve, somewhere slower, or somewhere
      priced differently.</p>
    </div>
    <div className="adm-pin-actions">
     <label className="adm-pin-import">
      <UploadSimple size={15}/> Import CSV
      <input type="file" accept=".csv,text/csv" disabled={busy}
             onChange={e=>{const file=e.target.files?.[0];if(file)void importCsv(file);e.target.value=''}}/>
     </label>
     <button type="button" className="adm-primary" disabled={busy} onClick={addPin}>
      <Plus size={15}/> Add pincode
     </button>
    </div>
   </div>
   <p className="adm-shipping-note">
    CSV columns: <code>pincode</code> (required), then any of <code>city</code>, <code>state</code>,
    <code>delivery_available</code>, <code>estimated_days</code>, <code>shipping_fee_override</code>, <code>note</code>.
   </p>

   <input className="adm-pin-search" type="search" value={search} placeholder="Search pincode, city or state"
          aria-label="Search pincodes" onChange={e=>setSearch(e.target.value)}/>

   {pins.length===0
    ?<p className="adm-shipping-empty">No exceptions. Every pincode is delivered to under its zone rate.</p>
    :visiblePins.length===0
     ?<p className="adm-shipping-empty">Nothing matches “{search}”.</p>
     :<div className="adm-rate-table-wrap"><table className="adm-rate-table">
      <thead><tr>
       <th>Pincode</th><th>City</th><th>State</th><th>Zone</th>
       <th>Delivers</th><th>Days</th><th>Charge override</th><th>Note</th><th/>
      </tr></thead>
      <tbody>{visiblePins.map(pin=><tr key={pin.id} className={pin.delivery_available?'':'off'}>
       <td><input defaultValue={pin.pincode} disabled={busy} aria-label="Pincode" inputMode="numeric"
                  onBlur={e=>e.target.value!==pin.pincode&&savePin(pin,{pincode:e.target.value.trim()})}/></td>
       <td><input defaultValue={pin.city} disabled={busy} aria-label="City"
                  onBlur={e=>e.target.value!==pin.city&&savePin(pin,{city:e.target.value})}/></td>
       <td><input defaultValue={pin.state} disabled={busy} aria-label="State"
                  onBlur={e=>e.target.value!==pin.state&&savePin(pin,{state:e.target.value})}/></td>
       <td><select value={pin.zone??''} disabled={busy} aria-label="Zone"
                   onChange={e=>savePin(pin,{zone:e.target.value?Number(e.target.value):null})}>
        <option value="">By state</option>
        {zones.map(z=><option key={z.id} value={z.id}>{z.name}</option>)}
       </select></td>
       <td><input type="checkbox" checked={pin.delivery_available} disabled={busy}
                  aria-label={`Delivers to ${pin.pincode}`}
                  onChange={e=>savePin(pin,{delivery_available:e.target.checked})}/></td>
       <td><input type="number" min="0" step="1" aria-label="Estimated days" placeholder="–"
                  defaultValue={pin.estimated_days??''} disabled={busy}
                  onBlur={e=>savePin(pin,{estimated_days:e.target.value?Number(e.target.value):null})}/></td>
       <td><input type="number" min="0" step="1" aria-label="Charge override" placeholder="zone rate"
                  defaultValue={rupees(pin.shipping_fee_override_paise)} disabled={busy}
                  onBlur={e=>savePin(pin,{shipping_fee_override_paise:toPaise(e.target.value)})}/></td>
       <td><input defaultValue={pin.note} disabled={busy} aria-label="Note"
                  onBlur={e=>e.target.value!==pin.note&&savePin(pin,{note:e.target.value})}/></td>
       <td><button type="button" className="adm-row-delete" disabled={busy}
                   aria-label={`Delete ${pin.pincode}`} onClick={()=>removePin(pin)}><Trash size={14}/></button></td>
      </tr>)}</tbody>
     </table></div>}
   {pins.length>0&&<p className="adm-shipping-note">
    Showing {visiblePins.length} of {pins.length}. A charge override replaces the zone rate entirely;
    leave it blank to keep the zone rate, or enter 0 to deliver free.
   </p>}
  </section>}

  {defaultProfile&&<p className="adm-shipping-foot">
   Rules belong to the <strong>{defaultProfile.name}</strong> profile, which covers every product.
   Per-product profiles arrive with the next stage.
  </p>}
 </div>;
}
