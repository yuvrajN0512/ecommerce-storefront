/** The product video the owner pastes in the admin.
 *
 *  A merchant will paste whatever their browser showed them: a YouTube watch
 *  link, a youtu.be share link, a Vimeo page, or a direct file. Each needs a
 *  different element, so the URL is read rather than assumed.
 */

const YOUTUBE_ID = /(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{6,20})/;
const VIMEO_ID = /vimeo\.com\/(?:video\/)?(\d{6,12})/;
const FILE = /\.(mp4|webm|ogv|ogg|mov)(\?|#|$)/i;

type Embed = {kind:'iframe'|'file'; src:string};

function resolveVideo(raw:string|undefined):Embed|null {
 const url = (raw||'').trim();
 if(!url) return null;
 // Only http(s): a javascript: or data: URL must never reach an iframe or <video>.
 if(!/^https?:\/\//i.test(url)) return null;

 const youtube = url.match(YOUTUBE_ID);
 if(youtube) return {kind:'iframe', src:`https://www.youtube-nocookie.com/embed/${youtube[1]}`};

 const vimeo = url.match(VIMEO_ID);
 if(vimeo) return {kind:'iframe', src:`https://player.vimeo.com/video/${vimeo[1]}`};

 if(FILE.test(url)) return {kind:'file', src:url};

 // An unrecognised host is not embedded; the caller offers a plain link instead.
 return null;
}

export function ProductVideo({url,title}:{url?:string; title:string}){
 const video = resolveVideo(url);

 if(!video){
  const plain = (url||'').trim();
  if(!/^https?:\/\//i.test(plain)) return null;
  return <div className="detail-video">
   <h2>Video</h2>
   <a className="detail-video-link" href={plain} target="_blank" rel="noreferrer noopener">
    Watch a video of this product
   </a>
  </div>;
 }

 return <div className="detail-video">
  <h2>Video</h2>
  <div className="detail-video-frame">
   {video.kind==='iframe'
    ? <iframe src={video.src} title={`${title} video`} loading="lazy"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              referrerPolicy="strict-origin-when-cross-origin" allowFullScreen/>
    : <video src={video.src} controls preload="metadata" playsInline/>}
  </div>
 </div>;
}
