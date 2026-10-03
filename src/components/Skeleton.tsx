import type {CSSProperties,ReactNode} from 'react';
import './Skeleton.css';

/** One placeholder block. Width and height are passed because a placeholder is
 *  only convincing at the size of the thing it replaces. */
export function Skeleton({width,height,radius,className,style}:{
 width?:string|number;height?:string|number;radius?:string|number;className?:string;style?:CSSProperties;
}){
 return <span className={`skel${className?` ${className}`:''}`}
              style={{width,height,borderRadius:radius,...style}}/>;
}

/** Wraps a set of placeholders and announces what is loading.
 *
 *  `aria-busy` tells assistive technology the region is mid-update, and the
 *  label gives it something to read: the blocks inside carry no text, so a
 *  region without this one is silent. */
export function SkeletonRegion({label,className,children}:{
 label:string;className?:string;children:ReactNode;
}){
 return <div className={className} role="status" aria-busy="true">
  <span className="skel-label">{label}</span>
  {children}
 </div>;
}

/** Placeholder rows for a table that has not answered yet.
 *
 *  The real headings are passed in and rendered for real, so the columns are
 *  already in their final places and nothing shifts sideways when the data
 *  lands. `widths` varies the cell lengths; a column of identical bars reads
 *  as a loading bug rather than as text.
 */
export function SkeletonTable({headings,rows=6,widths,wrapClassName}:{
 headings:string[];rows?:number;widths?:string[];wrapClassName?:string;
}){
 const width=(column:number)=>widths?.[column]??(column===0?'62%':column===headings.length-1?'38%':'54%');
 return <SkeletonRegion label="Loading…" className={wrapClassName}>
  <table>
   <thead><tr>{headings.map((heading,column)=><th key={column}>{heading}</th>)}</tr></thead>
   <tbody>{Array.from({length:rows},(_unused,row)=><tr key={row}>
    {headings.map((_heading,column)=><td key={column}>
     <Skeleton className="skel-cell" width={width(column)}/>
    </td>)}
   </tr>)}</tbody>
  </table>
 </SkeletonRegion>;
}
