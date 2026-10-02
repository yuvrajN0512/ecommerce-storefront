/** A photograph from Pexels, whose licence allows commercial use with no
 *  attribution. Sized through their CDN rather than shipped with the build, so
 *  a page costs nothing in the repo and the browser fetches only the width it
 *  draws. Swap this one function if the pictures ever move to our own storage. */
export function stockPhoto(id:number,width:number){
 return `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=${width}`;
}
