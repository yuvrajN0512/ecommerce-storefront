import {Skeleton,SkeletonRegion} from './Skeleton';

/** A card-shaped placeholder, matching ProductCard block for block. */
function CardSkeleton(){
 return <div className="skel-card">
  <Skeleton className="skel-card-photo"/>
  <div className="skel-card-text">
   <Skeleton className="skel-text" width="34%"/>
   <Skeleton className="skel-text" width="88%"/>
   <Skeleton className="skel-text" width="46%"/>
  </div>
  <Skeleton className="skel-card-button"/>
 </div>;
}

/** A grid of them, in the same container the real cards land in. */
function GridSkeleton({count}:{count:number}){
 return <div className="product-grid">
  {Array.from({length:count},(_unused,index)=><CardSkeleton key={index}/>)}
 </div>;
}

function HomeSkeleton(){
 return <>
  <Skeleton className="skel-hero"/>
  <section className="band">
   <div className="skel-head"><Skeleton className="skel-text" width={190} height={22}/></div>
   <div className="range-grid">
    {Array.from({length:5},(_unused,index)=>
     <div className="skel-tile" key={index}>
      <Skeleton className="skel-tile-mark"/>
      <Skeleton className="skel-text" width="72%"/>
     </div>)}
   </div>
  </section>
  <section className="shelf">
   <div className="skel-head"><Skeleton className="skel-text" width={230} height={22}/></div>
   <GridSkeleton count={4}/>
  </section>
 </>;
}

function CatalogueSkeleton(){
 return <main className="page-wrap">
  <div className="shop-head">
   <Skeleton className="skel-text" width={200} height={26}/>
   <Skeleton className="skel-text" width={88}/>
  </div>
  <div className="skel-filters">
   {Array.from({length:3},(_unused,index)=><Skeleton key={index} className="skel-pill"/>)}
  </div>
  <GridSkeleton count={8}/>
 </main>;
}

function DetailSkeleton(){
 return <main className="page-wrap">
  <Skeleton className="skel-text" width={260} style={{marginBottom:14}}/>
  <div className="detail-layout">
   <div>
    <Skeleton className="skel-detail-photo"/>
    <div className="skel-thumbs">
     {Array.from({length:4},(_unused,index)=><Skeleton key={index} className="skel-thumb"/>)}
    </div>
   </div>
   <div>
    <Skeleton className="skel-text" width="78%" height={26}/>
    <Skeleton className="skel-text" width="40%" height={26} style={{margin:'18px 0 10px'}}/>
    <Skeleton className="skel-text" width="30%"/>
    <Skeleton className="skel-text" width="54%" style={{marginTop:28}}/>
    <Skeleton className="skel-pill" width="100%" style={{margin:'12px 0 24px',maxWidth:340}}/>
    <Skeleton className="skel-card-button" width="100%" style={{maxWidth:340}}/>
    {Array.from({length:4},(_unused,index)=>
     <Skeleton key={index} className="skel-text" width={`${86-index*9}%`} style={{marginTop:14}}/>)}
   </div>
  </div>
 </main>;
}

/** Anything that is not one of the shapes above: a heading and some prose. */
function PageSkeleton(){
 return <main className="page-wrap">
  <Skeleton className="skel-text" width={320} height={30} style={{marginBottom:26}}/>
  {Array.from({length:6},(_unused,index)=>
   <Skeleton key={index} className="skel-text" width={`${92-index*7}%`} style={{marginBottom:14}}/>)}
 </main>;
}

/** What the storefront shows while the catalogue is still in flight.
 *
 *  Shaped by route rather than one placeholder for everything: the point of a
 *  skeleton is that the page does not jump when the data arrives, and that only
 *  holds if the placeholder already has the layout the route is about to draw.
 */
export function StorefrontSkeleton({pathname}:{pathname:string}){
 const shape=pathname==='/'
  ? <HomeSkeleton/>
  : pathname.startsWith('/shop')||pathname.startsWith('/category/')
   ? <CatalogueSkeleton/>
   : pathname.startsWith('/product/')
    ? <DetailSkeleton/>
    : <PageSkeleton/>;
 return <SkeletonRegion label="Loading the shop…">{shape}</SkeletonRegion>;
}
