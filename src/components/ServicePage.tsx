import {useEffect} from 'react';
import {Link, useLocation} from 'react-router-dom';
import {ArrowRight, EnvelopeSimple, MapPin} from '@phosphor-icons/react';

/** The four service and support pages behind the right-hand menu.
 *  Copy here is a first draft for the owner to edit; the contact details are the
 *  store's real ones, taken from the footer. */
const PAGES: Record<string, {eyebrow: string; title: string; intro: string; points: string[]}> = {
 '/services/3d-printing': {
  eyebrow: 'SERVICES',
  title: '3D printing service',
  intro: 'Send us your model and we will print it on the machines we sell and support.',
  points: [
   'Tell us the material, finish and quantity you need.',
   'FDM and resin, printed on the printers in our own workshop.',
   'We come back with a quote and a lead time before anything is printed.',
  ],
 },
 '/services/design': {
  eyebrow: 'SERVICES',
  title: 'Design service',
  intro: 'Have an idea but no model? We can prepare a printable file for you.',
  points: [
   'Work from a sketch, drawing, photograph or an existing part.',
   'You get a print-ready file, and we can print it for you too.',
   'Tell us the size, tolerance and the material you have in mind.',
  ],
 },
 '/support/technical': {
  eyebrow: 'SUPPORT',
  title: 'Technical support',
  intro: 'Help with a printer, scanner or engraver you bought from us.',
  points: [
   'Setup, levelling, calibration and firmware.',
   'Print quality problems, and which settings to change.',
   'Warranty and spare parts for the brands we stock.',
  ],
 },
 '/support/sales': {
  eyebrow: 'SUPPORT',
  title: 'Sales support',
  intro: 'Questions before you buy, answered by someone who uses these machines.',
  points: [
   'Which printer or material suits the work you are doing.',
   'Stock, delivery times and order status.',
   'Bulk and institutional pricing for schools, labs and studios.',
  ],
 },
};

export function ServicePage() {
 const {pathname} = useLocation();
 const page = PAGES[pathname];

 useEffect(() => {
  if (page) document.title = `${page.title} | 3D Evolution`;
 }, [page]);

 if (!page) {
  return <main className="page-wrap"><div className="empty-state">
   <h1>That page does not exist.</h1>
   <Link className="button" to="/shop">Browse all products</Link>
  </div></main>;
 }

 return <main className="page-wrap service-page">
  <p className="breadcrumb"><Link to="/">Home</Link> / {page.title}</p>
  <p className="eyebrow">{page.eyebrow}</p>
  <h1>{page.title}</h1>
  <p className="service-intro">{page.intro}</p>

  <ul className="service-points">
   {page.points.map(point => <li key={point}>{point}</li>)}
  </ul>

  <section className="service-contact">
   <h2>Talk to us</h2>
   <p>Send the details and we will reply with what it costs and how long it takes.</p>
   <a className="button" href="mailto:3devolution.in@gmail.com">
    <EnvelopeSimple size={18}/> 3devolution.in@gmail.com
   </a>
   <address><MapPin size={16}/> 11L Saint Thomas Road, Palayamkottai,<br/>Tirunelveli, Tamil Nadu 627002, India</address>
  </section>

  <Link className="service-back" to="/shop">Browse the shop <ArrowRight size={16}/></Link>
 </main>;
}
