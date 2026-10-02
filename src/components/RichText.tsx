/** The plain writing convention the admin teaches once and two screens read:
 *  blank line between blocks, and a line opening with "## " is a heading.
 *
 *  A heading is taken off the front of its block rather than needing a blank
 *  line after it. Written the obvious way —
 *
 *      ## Bed adhesion
 *      If the first layer sticks, the rest gets easier.
 *
 *  — the old split-on-blank-lines rule swallowed the sentence into the
 *  heading and set the whole paragraph in display type. Nobody writing a post
 *  should have to know that, so both shapes work.
 */
export function RichText({text, className}:{text:string; className?:string}){
 const blocks = text.split(/\n{2,}/).map(block=>block.trim()).filter(Boolean);
 return <div className={className}>
  {blocks.flatMap((block,index)=>{
   if(!block.startsWith('## ')) return [<p key={index}>{block}</p>];
   const [heading,...rest] = block.split('\n');
   const body = rest.join('\n').trim();
   return body
    ? [<h2 key={`${index}-h`}>{heading.slice(3).trim()}</h2>, <p key={index}>{body}</p>]
    : [<h2 key={`${index}-h`}>{heading.slice(3).trim()}</h2>];
  })}
 </div>;
}
