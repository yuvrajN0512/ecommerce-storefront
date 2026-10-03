import {useEffect} from 'react';
import {Link, useLocation} from 'react-router-dom';
import {ArrowRight, EnvelopeSimple, MapPin, Phone} from '@phosphor-icons/react';
import {PageHero} from './PageHero';
import {useServicePages} from '../hooks/useServicePages';
import {useStoreDetails} from '../hooks/useStoreDetails';

/** A service or support page, written by the owner in the admin.
 *
 *  The copy used to live in a constant here, which meant a wording change was a
 *  deploy. It now comes from /api/v1/pages/ — the same one request the header
 *  builds its Services and Support menus from, so opening one of these pages
 *  costs nothing extra.
 */
export function ServicePage() {
 const {pathname} = useLocation();
 const {pages, ready} = useServicePages();
 const details = useStoreDetails();
 const page = pages.find(item => item.path === pathname);
 // This page's own desk first, the shop's second. The design service and the
 // support line are answered by different people on different numbers, so a
 // page that names its own contact must not be overwritten by the store-wide
 // one; a page that names none falls back rather than printing nothing.
 const email = page?.contact_email || details?.contact_email || '3devolution.in@gmail.com';
 const phone = page?.contact_phone || details?.contact_phone || '';
 const mapUrl = page?.contact_map_url || details?.map_url || '';
 const address = page?.contact_address || details?.store_address
  || ['11L Saint Thomas Road, Palayamkottai,', 'Tirunelveli, Tamil Nadu 627002, India'].join('\n');
 // Drawn the same whether the row is a link or not, so the two branches below
 // cannot drift apart.
 const addressLines = address.split(/\r?\n/).map((line, index) =>
  <span key={index}>{index > 0 && <br/>}{line}</span>);

 useEffect(() => {
  if (page) document.title = `${page.seo_title || page.title} | 3D Evolution`;
 }, [page]);

 // Saying "no such page" before the request has landed would accuse the site of
 // being broken on every visit, so an unanswered request simply waits.
 if (!ready) return <main className="page-wrap"><div className="loading-state" role="status">Loading…</div></main>;

 if (!page) {
  return <main className="page-wrap"><div className="empty-state">
   <h1>That page does not exist.</h1>
   <Link className="button" to="/shop">Browse all products</Link>
  </div></main>;
 }

 return <main className="service-page">
  <div className="page-wrap service-top">
   <p className="breadcrumb"><Link to="/">Home</Link> / {page.title}</p>

   <PageHero src={page.hero.image} alt={page.hero.alt}
             eyebrow={page.eyebrow} title={page.title} kicker={page.hero.kicker}/>

   {page.intro && <p className="service-intro">{page.intro}</p>}

   {page.points.length > 0 && <ul className="service-points">
    {page.points.map(point => <li key={point}>{point}</li>)}
   </ul>}
  </div>

  {/* Alternating rows, so a long page keeps a rhythm rather than becoming a
      column of identical cards. */}
  <div className="page-wrap service-blocks">
   {page.blocks.map((block, index) =>
    <section className={`service-block${index % 2 ? ' flipped' : ''}`} key={block.heading}>
     {/* A block the owner left without a picture keeps its text rather than
         drawing an empty frame beside it. */}
     {block.image && <div className="service-block-photo">
      <img src={block.image} alt={block.alt} loading="lazy"/>
     </div>}
     <div className="service-block-text">
      <h2>{block.heading}</h2>
      {block.body && <p>{block.body}</p>}
      {block.points.length > 0 && <ul>{block.points.map(point => <li key={point}>{point}</li>)}</ul>}
     </div>
    </section>)}

   {page.notes.items.length > 0 && <section className="service-notes">
    {page.notes.heading && <h2>{page.notes.heading}</h2>}
    <div className="service-note-grid">
     {page.notes.items.map(note =>
      <article key={note.heading}>
       <h3>{note.heading}</h3>
       <p>{note.body}</p>
      </article>)}
    </div>
   </section>}

   {/* The wording is the page's, written in the admin; the ways to reach the
       shop are the shop's, written once under Settings. Each is a labelled row
       rather than a button with details trailing under it, so the three read as
       one list of ways in rather than one call to action and some small print.
       The fallbacks are the words this block carried when it lived in the
       component, so a page left blank still closes the way it always did. */}
   <section className="service-contact">
    <div className="service-contact-copy">
     <h2>{page.contact_heading || 'Talk to us'}</h2>
     <p>{page.contact_body || 'Send the details and we will reply with what it costs and how long it takes.'}</p>
    </div>
    <ul className="service-contact-list">
     <li>
      <a href={`mailto:${email}`}>
       <span className="service-contact-mark"><EnvelopeSimple size={19}/></span>
       <span className="service-contact-text"><small>Email</small><strong>{email}</strong></span>
      </a>
     </li>
     {phone && <li>
      <a href={`tel:${phone.replace(/[^+\d]/g, '')}`}>
       <span className="service-contact-mark"><Phone size={19}/></span>
       <span className="service-contact-text"><small>Phone</small><strong>{phone}</strong></span>
      </a>
     </li>}
     <li>
      {/* A map link when one is set, so "Visit" is something a phone can act
          on; plain text when it is not, rather than a link to nowhere. */}
      {mapUrl
       ? <a href={mapUrl} target="_blank" rel="noreferrer">
          <span className="service-contact-mark"><MapPin size={19}/></span>
          <span className="service-contact-text"><small>Visit</small>
           <address>{addressLines}</address>
           <em>Open in Maps</em>
          </span>
         </a>
       : <div>
          <span className="service-contact-mark"><MapPin size={19}/></span>
          <span className="service-contact-text"><small>Visit</small>
           <address>{addressLines}</address>
          </span>
         </div>}
     </li>
    </ul>
   </section>

   <Link className="service-back" to="/shop">Browse the shop <ArrowRight size={16}/></Link>
  </div>
 </main>;
}
