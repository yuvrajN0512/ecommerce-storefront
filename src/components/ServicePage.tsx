import {useEffect} from 'react';
import {Link, useLocation} from 'react-router-dom';
import {ArrowRight, EnvelopeSimple, MapPin} from '@phosphor-icons/react';
import {PageHero} from './PageHero';
import {stockPhoto} from '../services/photos';

type Block = {heading: string; body: string; points?: string[]; image: number; alt: string};
type Note = {heading: string; body: string};
type Page = {
 eyebrow: string;
 title: string;
 intro: string;
 /** The headline photograph, and the short claim laid over it. */
 hero: {image: number; alt: string; kicker: string};
 points: string[];
 blocks: Block[];
 /** Closing detail that does not need a photograph of its own. */
 notes: {heading: string; items: Note[]};
};

/** The four service and support pages behind the right-hand menu.
 *  Copy here is a first draft for the owner to edit; the contact details are the
 *  store's real ones, taken from the footer. */
const PAGES: Record<string, Page> = {
 '/services/3d-printing': {
  eyebrow: 'SERVICES',
  title: '3D printing service',
  intro: 'Send us your model and we will print it on the machines we sell and support.',
  hero: {
   image: 15686999,
   alt: 'An enclosed FDM printer part-way through a print, lit from inside',
   kicker: 'Printed in our own workshop, on the machines we stock',
  },
  points: [
   'Tell us the material, finish and quantity you need.',
   'FDM and resin, printed on the printers in our own workshop.',
   'We come back with a quote and a lead time before anything is printed.',
  ],
  blocks: [
   {
    heading: 'Resin, for detail you can read',
    body: 'Miniatures, dental and jewellery models, and any part where the layer lines would show. MSLA printing holds fine text and thin walls that an FDM machine would round over.',
    points: ['Down to 0.01 mm layers', 'Washed and cured before it reaches you', 'Standard, tough, water-washable and casting resins'],
    image: 12268465,
    alt: 'A resin printer lifting a finished print clear of the vat',
   },
   {
    heading: 'Finished, checked and handed over',
    body: 'Supports removed, the part checked against your drawing, and the first layer of finishing done. Tell us if you want it sanded, primed or painted and we will quote that with the print.',
    points: ['Supports and brims removed', 'Measured against the dimensions you gave', 'Sanding, priming and painting on request'],
    image: 17509941,
    alt: 'Freshly printed orange parts being lifted from a build plate',
   },
  ],
  notes: {
   heading: 'What we need from you',
   items: [
    {heading: 'A model', body: 'STL, OBJ, 3MF or STEP. No model yet? Our design service can build one.'},
    {heading: 'The size', body: 'Tell us the finished dimensions, or say "as modelled" and we print it to scale.'},
    {heading: 'Where it is used', body: 'Indoors, outdoors, under load or on show. It decides the material.'},
    {heading: 'How many', body: 'One-offs are welcome. Short runs get a better price per part.'},
   ],
  },
 },
 '/services/design': {
  eyebrow: 'SERVICES',
  title: 'Design service',
  intro: 'Have an idea but no model? We can prepare a printable file for you.',
  hero: {
   image: 19149826,
   alt: 'A laptop showing a part in CAD beside the printer building it',
   kicker: 'From a sketch on paper to a part in your hand',
  },
  points: [
   'Work from a sketch, drawing, photograph or an existing part.',
   'You get a print-ready file, and we can print it for you too.',
   'Tell us the size, tolerance and the material you have in mind.',
  ],
  blocks: [
   {
    heading: 'Start from whatever you have',
    body: 'A sketch on paper, a photograph with a ruler beside it, a drawing from a supplier, or the broken part itself. We work from what you can give us rather than asking you to produce a drawing first.',
    points: ['Hand sketches and dimensioned drawings', 'Photographs of the part in place', 'The original part, measured here'],
    image: 15584332,
    alt: 'The toolhead of a Bambu Lab printer in close-up, the kind of part we are asked to copy',
   },
   {
    heading: 'Modelled in 3D, then checked for print',
    body: 'Built in 3D and modelled parametrically, so a dimension can change later without the model being rebuilt. Clearances, wall thickness and tolerances are set for the material it will be printed in, because a part that fits in PLA can bind in ABS.',
    points: ['Parametric, so changes stay cheap', 'Clearances set for the chosen material', 'Overhangs and supports checked before it goes on the bed'],
    image: 28655002,
    alt: 'A three-dimensional model being built in modelling software on a laptop',
   },
   {
    heading: 'Custom and one-off designs',
    body: 'Customised design is available on its own, not only as a step before printing. Shop fittings, workshop organisers, enclosures for your own electronics, replacement parts no longer sold, awards and gifts carrying your own name or logo.',
    points: ['Bespoke parts designed around your measurements', 'Your logo, name or branding worked into the part', 'Obsolete and discontinued parts recreated'],
    image: 17301204,
    alt: 'A drawer filled with custom printed organiser bins holding components',
   },
  ],
  notes: {
   heading: 'How a design job runs',
   items: [
    {heading: '1. Brief', body: 'Send what you have. We come back with questions and a fixed price.'},
    {heading: '2. First model', body: 'You see a render and the dimensions before anything is printed.'},
    {heading: '3. Revisions', body: 'Two rounds of changes are included in the quoted price.'},
    {heading: '4. Files', body: 'You keep the print-ready file and the editable source.'},
   ],
  },
 },
 '/support/technical': {
  eyebrow: 'SUPPORT',
  title: 'Technical support',
  intro: 'Help with a printer, scanner or engraver you bought from us.',
  hero: {
   image: 12656436,
   alt: 'The extruder and wiring of a 3D printer in close-up',
   kicker: 'Talk to someone who runs these machines daily',
  },
  points: [
   'Setup, levelling, calibration and firmware.',
   'Print quality problems, and which settings to change.',
   'Warranty and spare parts for the brands we stock.',
  ],
  blocks: [
   {
    heading: 'Setup, levelling and calibration',
    body: 'Unboxing through to a first successful print. We walk you through bed levelling, Z-offset, e-steps and flow, and we will stay on the call while you run the test print rather than leaving you with a checklist.',
    points: ['First setup and assembly checks', 'Bed levelling and Z-offset', 'Flow, e-steps and temperature towers'],
    image: 12698670,
    alt: 'A printer hotend positioned just above the build plate',
   },
   {
    heading: 'When prints go wrong',
    body: 'Stringing, warping, layer shifts, under-extrusion, a first layer that will not stick. Send a photograph of the failed print and the profile you used, and we will tell you which setting to change and why.',
    points: ['Send a photo and your slicer profile', 'Adhesion, stringing, warping and layer shifts', 'Profiles tuned for the filament you bought'],
    image: 13513543,
    alt: 'A printer hotend assembly lit against a dark workshop',
   },
  ],
  notes: {
   heading: 'Warranty and spare parts',
   items: [
    {heading: 'In warranty', body: 'Bought from us and still in warranty? We handle the claim with the maker for you.'},
    {heading: 'Spares', body: 'Nozzles, hotends, belts, build plates and boards for the brands we stock.'},
    {heading: 'Out of warranty', body: 'We will still diagnose it and quote the part, whatever its age.'},
    {heading: 'In the workshop', body: 'Bring the machine to Palayamkottai if it is easier than shipping it.'},
   ],
  },
 },
 '/support/sales': {
  eyebrow: 'SUPPORT',
  title: 'Sales support',
  intro: 'Questions before you buy, answered by someone who uses these machines.',
  hero: {
   image: 19124400,
   alt: 'A tablet on a workbench beside a running 3D printer',
   kicker: 'Advice from people who print every day, not a script',
  },
  points: [
   'Which printer or material suits the work you are doing.',
   'Stock, delivery times and order status.',
   'Bulk and institutional pricing for schools, labs and studios.',
  ],
  blocks: [
   {
    heading: 'Which machine suits the work',
    body: 'Tell us what you want to make and how often, and we will point at a machine rather than a price bracket. Sometimes that is a cheaper printer than you were looking at, and we will say so.',
    points: ['Matched to the parts you actually print', 'Running costs, not just the sticker price', 'What it needs around it: space, power, ventilation'],
    image: 17509939,
    alt: 'A printed model resting on the bed of a printer in a busy workshop',
   },
   {
    heading: 'Schools, labs and studios',
    body: 'Bulk and institutional pricing, quotations against a purchase order, and help writing the specification if your procurement needs one. We can set the machines up on site and train the people who will run them.',
    points: ['Quotations against a purchase order', 'Classroom and lab sets priced together', 'On-site setup and training'],
    image: 18296450,
    alt: 'A 3D printer running in a workshop stocked with filament',
   },
  ],
  notes: {
   heading: 'Before you order',
   items: [
    {heading: 'Stock', body: 'Ask and we will confirm what is on the shelf before you pay.'},
    {heading: 'Delivery', body: 'Dispatched from our own warehouse with tracking on every order.'},
    {heading: 'Order status', body: 'Track it yourself at any time, or message us and we will look.'},
    {heading: 'Payment', body: 'UPI, card and net banking through Razorpay, or cash on delivery.'},
   ],
  },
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

 return <main className="service-page">
  <div className="page-wrap service-top">
   <p className="breadcrumb"><Link to="/">Home</Link> / {page.title}</p>

   <PageHero image={page.hero.image} alt={page.hero.alt}
             eyebrow={page.eyebrow} title={page.title} kicker={page.hero.kicker}/>

   <p className="service-intro">{page.intro}</p>

   <ul className="service-points">
    {page.points.map(point => <li key={point}>{point}</li>)}
   </ul>
  </div>

  {/* Alternating rows, so a long page keeps a rhythm rather than becoming a
      column of identical cards. */}
  <div className="page-wrap service-blocks">
   {page.blocks.map((block, index) =>
    <section className={`service-block${index % 2 ? ' flipped' : ''}`} key={block.heading}>
     <div className="service-block-photo">
      <img src={stockPhoto(block.image, 900)} alt={block.alt} loading="lazy"/>
     </div>
     <div className="service-block-text">
      <h2>{block.heading}</h2>
      <p>{block.body}</p>
      {block.points && <ul>{block.points.map(point => <li key={point}>{point}</li>)}</ul>}
     </div>
    </section>)}

   <section className="service-notes">
    <h2>{page.notes.heading}</h2>
    <div className="service-note-grid">
     {page.notes.items.map(note =>
      <article key={note.heading}>
       <h3>{note.heading}</h3>
       <p>{note.body}</p>
      </article>)}
    </div>
   </section>

   <section className="service-contact">
    <h2>Talk to us</h2>
    <p>Send the details and we will reply with what it costs and how long it takes.</p>
    <a className="button" href="mailto:3devolution.in@gmail.com">
     <EnvelopeSimple size={18}/> 3devolution.in@gmail.com
    </a>
    <address><MapPin size={16}/> 11L Saint Thomas Road, Palayamkottai,<br/>Tirunelveli, Tamil Nadu 627002, India</address>
   </section>

   <Link className="service-back" to="/shop">Browse the shop <ArrowRight size={16}/></Link>
  </div>
 </main>;
}
