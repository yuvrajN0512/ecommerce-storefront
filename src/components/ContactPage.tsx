import {useEffect, useState, type FormEvent} from 'react';
import {Link} from 'react-router-dom';
import {ArrowRight, EnvelopeSimple, MapPin, Phone, CheckCircle, Package, Wrench, Storefront} from '@phosphor-icons/react';
import {publicGet, apiPost, ApiError} from '../services/api';
import {PageHero} from './PageHero';

type Policies = {store_name:string; contact_email:string; contact_phone:string; gst_number:string;store_address:string};

/** Mirrors ContactMessage.Subject on the server. Kept in the order a shopper
 *  is most likely to need, not the order the model declares them. */
const SUBJECTS = [
 {value:'order', label:'An order'},
 {value:'product', label:'A product or stock'},
 {value:'support', label:'Technical support'},
 {value:'service', label:'Printing or design service'},
 {value:'bulk', label:'Bulk or institutional'},
 {value:'other', label:'Something else'},
] as const;

/** Where to send someone whose question already has a better home than a form. */
const ROUTES = [
 {to:'/account', Icon:Package, title:'Where is my order?',
  body:'Sign in and every order you have placed is there, with its current status.'},
 {to:'/support/technical', Icon:Wrench, title:'A printer is misbehaving',
  body:'Setup, levelling, print quality and spare parts for the machines we sell.'},
 {to:'/support/sales', Icon:Storefront, title:'Deciding what to buy',
  body:'Which machine suits the work, running costs, and pricing for schools and labs.'},
];

const EMPTY = {name:'', mobile:'', email:'', subject:'order', message:''};

export function ContactPage(){
 const [form, setForm] = useState(EMPTY);
 const [policies, setPolicies] = useState<Policies|null>(null);
 const [busy, setBusy] = useState(false);
 const [sent, setSent] = useState(false);
 const [error, setError] = useState('');

 useEffect(()=>{document.title = 'Contact us | 3D Evolution'},[]);

 useEffect(()=>{
  const controller = new AbortController();
  publicGet<Policies>('policies/')
   .then(row=>{ if(!controller.signal.aborted) setPolicies(row) })
   // The details below are a convenience, not the point of the page: if they
   // cannot be loaded the form still works, so this failure stays quiet.
   .catch(()=>{});
  return ()=>controller.abort();
 },[]);

 async function submit(event:FormEvent){
  event.preventDefault();
  setBusy(true); setError('');
  try{
   await apiPost('contact/', {...form, name:form.name.trim(), message:form.message.trim()});
   setSent(true); setForm(EMPTY);
  }catch(e){
   // A 429 is the shop's own spam guard, and "please try again" would be
   // wrong advice for it.
   setError(e instanceof ApiError && e.status===429
    ? 'That is a lot of messages in a short time. Please write to us by email instead.'
    : (e as Error).message);
  }finally{ setBusy(false) }
 }

 const email = policies?.contact_email || '3devolution.in@gmail.com';

 return <main className="page-wrap contact-page">
  <p className="breadcrumb"><Link to="/">Home</Link> / Contact us</p>

  <PageHero image={13189369} alt="The extruder of a 3D printer on a workshop bench"
            eyebrow="CONTACT US" title="Talk to us."
            kicker="Questions about an order, a machine or a print job — we answer them ourselves."/>

  <div className="contact-layout">
   <section className="contact-form-card" aria-labelledby="contact-form-heading">
    <h2 id="contact-form-heading">Send us a message</h2>
    <p className="contact-form-lead">We reply on the mobile number you leave, usually the same working day.</p>

    {sent
     ? <div className="contact-sent" role="status">
        <CheckCircle size={30} weight="fill"/>
        <strong>Thank you — we have your message.</strong>
        <p>We will come back to you on the number you gave. If it is urgent, call or email us using the details beside this form.</p>
        <button type="button" className="text-link" onClick={()=>setSent(false)}>Send another message</button>
       </div>
     : <form onSubmit={submit} noValidate={false}>
        <div className="contact-row">
         <label>Your name
          <input required maxLength={120} autoComplete="name" value={form.name}
                 onChange={e=>setForm({...form, name:e.target.value})} placeholder="Who should we ask for?"/>
         </label>
         <label>Mobile number
          <input required type="tel" inputMode="numeric" pattern="[0-9]{10}" autoComplete="tel"
                 title="Enter a 10-digit mobile number" placeholder="10-digit mobile number"
                 value={form.mobile}
                 onChange={e=>setForm({...form, mobile:e.target.value.replace(/\D/g,'').slice(0,10)})}/>
         </label>
        </div>
        <div className="contact-row">
         <label><span className="contact-label">Email <span className="contact-optional">optional</span></span>
          <input type="email" maxLength={180} autoComplete="email" value={form.email}
                 onChange={e=>setForm({...form, email:e.target.value})} placeholder="So we can send files or a quote"/>
         </label>
         <label>What is it about?
          <select value={form.subject} onChange={e=>setForm({...form, subject:e.target.value})}>
           {SUBJECTS.map(item=><option key={item.value} value={item.value}>{item.label}</option>)}
          </select>
         </label>
        </div>
        <label>Your message
         <textarea required rows={6} maxLength={2000} minLength={10} value={form.message}
                   onChange={e=>setForm({...form, message:e.target.value})}
                   placeholder="Tell us what you need. An order number, printer model or photograph helps us answer properly."/>
        </label>
        {error && <p className="contact-error" role="alert">{error}</p>}
        <div className="contact-submit">
         <button className="button" type="submit" disabled={busy}>
          {busy ? 'Sending…' : 'Send message'} <ArrowRight size={18}/>
         </button>
         <small>We use your number only to answer this message.</small>
        </div>
       </form>}
   </section>

   <aside className="contact-details">
    <section className="contact-card">
     <h2>Reach us directly</h2><Link to="/location">View our location</Link>
     <a className="contact-line" href={`mailto:${email}`}>
      <EnvelopeSimple size={19}/><span><strong>Email</strong>{email}</span>
     </a>
     {policies?.contact_phone && <a className="contact-line" href={`tel:${policies.contact_phone.replace(/\s/g,'')}`}>
      <Phone size={19}/><span><strong>Phone</strong>{policies.contact_phone}</span>
     </a>}
     <div className="contact-line">
      <MapPin size={19}/>
      <span><strong>Workshop and warehouse</strong>
       <span className="location-address">{policies?.store_address}</span></span>
     </div>
     {policies?.gst_number && <p className="contact-gst">GST {policies.gst_number}</p>}
    </section>

    <section className="contact-card">
     <h2>Might be quicker</h2>
     <div className="contact-routes">
      {ROUTES.map(route=>
       <Link key={route.to} to={route.to}>
        <route.Icon size={20}/>
        <span><strong>{route.title}</strong>{route.body}</span>
       </Link>)}
     </div>
    </section>
   </aside>
  </div>
 </main>;
}
