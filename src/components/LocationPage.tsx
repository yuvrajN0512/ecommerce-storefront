import {useEffect,useState} from 'react';
import {Link} from 'react-router-dom';
import {MapPin,Phone,EnvelopeSimple,ArrowRight} from '@phosphor-icons/react';
import {publicGet} from '../services/api';
type Details={store_name:string;store_address:string;contact_phone:string;contact_email:string;map_url:string};
export function LocationPage(){
 const [data,setData]=useState<Details|null>(null),[error,setError]=useState('');
 useEffect(()=>{document.title='Location | 3D Evolution';let active=true;publicGet<Details>('policies/').then(row=>{if(active)setData(row)}).catch(e=>{if(active)setError(e.message)});return()=>{active=false}},[]);
 const map=data?.map_url&&/^https?:\/\//i.test(data.map_url)?data.map_url:'';
 return <main className="page-wrap location-page"><p className="breadcrumb"><Link to="/">Home</Link> / Location</p><p className="eyebrow">VISIT US</p><h1>Our location</h1><p>Find us and get in touch with our team.</p>{error&&<p role="alert">{error}</p>}{!data&&!error&&<p role="status">Loading location…</p>}{data&&<section className="contact-card location-card"><h2>{data.store_name}</h2><div className="contact-line"><MapPin size={22}/><span><strong>Address</strong><span className="location-address">{data.store_address||'Location details will be added soon.'}</span></span></div>{data.contact_phone&&<a className="contact-line" href={'tel:'+data.contact_phone.replace(/\s/g,'')}><Phone size={22}/><span><strong>Contact number</strong>{data.contact_phone}</span></a>}{data.contact_email&&<a className="contact-line" href={'mailto:'+data.contact_email}><EnvelopeSimple size={22}/><span><strong>Email</strong>{data.contact_email}</span></a>}{map&&<a className="button" href={map} target="_blank" rel="noreferrer">Open in maps <ArrowRight size={18}/></a>}</section>}</main>;
}
