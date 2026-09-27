/** A cube printing itself on a bed, built from CSS 3D transforms.
 *  No canvas and no library: six faces, a nozzle and a gantry, so it costs
 *  nothing in the bundle and stops moving under prefers-reduced-motion. */
export function PrintCube({label}:{label?:string}){
 return <div className="print-scene" role="img" aria-label={label||'A cube being 3D printed'}>
  <div className="print-stage">
   <div className="print-gantry"><span className="print-nozzle"/></div>
   <div className="print-cube">
    <span className="face front"/><span className="face back"/>
    <span className="face right"/><span className="face left"/>
    <span className="face top"/><span className="face bottom"/>
   </div>
   <div className="print-bed"><span className="print-grid"/></div>
  </div>
  {label&&<p className="print-label">{label}</p>}
 </div>;
}
