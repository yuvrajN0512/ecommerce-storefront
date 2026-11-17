import {useEffect,useRef,useState} from 'react';
import {Link} from 'react-router-dom';
import {getBanners} from '../services/banners';
import type {Banner} from '../types/catalog';
import './FestivalPopup.css';
export function FestivalPopup(){
 const [banner,setBanner]=useState<Banner|null>(null);const dialog=useRef<HTMLDialogElement>(null);
 useEffect(()=>{let live=true;getBanners('popup').then(rows=>{if(live&&rows.length)setBanner(rows[0])}).catch(()=>{});return()=>{live=false}},[]);
 useEffect(()=>{if(banner&&!dialog.current?.open)dialog.current?.showModal()},[banner]);
 if(!banner)return null;
 const close=()=>{dialog.current?.close();setBanner(null)};
 return <dialog className="festival-popup" ref={dialog} onClose={()=>setBanner(null)} aria-labelledby="festival-title"><button className="festival-close" aria-label="Close offer" onClick={close}>×</button>{banner.image&&<img src={banner.image} alt=""/>}<div className="festival-copy">{banner.eyebrow&&<p>{banner.eyebrow}</p>}<h2 id="festival-title">{banner.title}</h2>{banner.subtitle&&<p>{banner.subtitle}</p>}{banner.link_url&&(/^https?:\/\//i.test(banner.link_url)?<a className="button" href={banner.link_url} onClick={close}>{banner.button_label||'Shop now'}</a>:<Link className="button" to={banner.link_url} onClick={close}>{banner.button_label||'Shop now'}</Link>)}</div></dialog>;
}
