import {useEffect, useState} from 'react';
import {Link, useParams} from 'react-router-dom';
import {ArrowLeft, ArrowRight, Notebook} from '@phosphor-icons/react';
import {apiGet} from '../services/api';
import {PageHero} from './PageHero';
import {useStoreDetails} from '../hooks/useStoreDetails';
import {RichText} from './RichText';

type Post = {
 title:string; slug:string; excerpt:string; body:string; image_url:string;
 author:string; tags:string[]; seo_title:string; seo_description:string; published_at:string|null;
};

/** Fallbacks for the blog index's own wording, used until the admin's values
 *  arrive and if the request fails. The picture is a full URL rather than a
 *  Pexels id so the owner can point it at their own photograph. */
const FALLBACK = {
 eyebrow: 'BLOG',
 heading: 'From the workshop.',
 intro: 'What we learn running these machines every day — settings, materials and the things nobody tells you.',
 hero: 'https://images.pexels.com/photos/19588197/pexels-photo-19588197.jpeg?auto=compress&cs=tinysrgb&w=1600',
};

const when = (value:string|null) => value
 ? new Date(value).toLocaleDateString('en-IN',{day:'numeric',month:'long',year:'numeric'})
 : '';

/** The blog index: every published post, newest first. */
export function BlogPage(){
 const store=useStoreDetails();
 const [posts,setPosts] = useState<Post[]|null>(null);
 const [failed,setFailed] = useState(false);

 useEffect(()=>{document.title='Blog | 3D Evolution'},[]);
 useEffect(()=>{
  const controller=new AbortController();
  apiGet<{results:Post[]}|Post[]>('blog/',controller.signal)
   .then(data=>{ if(!controller.signal.aborted) setPosts(Array.isArray(data)?data:data.results) })
   .catch(()=>{ if(!controller.signal.aborted) setFailed(true) });
  return ()=>controller.abort();
 },[]);

 return <main className="page-wrap blog-page">
  <p className="breadcrumb"><Link to="/">Home</Link> / Blog</p>
  <PageHero src={store?.blog_hero_url||FALLBACK.hero}
            alt="The picture at the head of the blog"
            eyebrow={store?.blog_eyebrow??FALLBACK.eyebrow}
            title={store?.blog_heading||FALLBACK.heading}
            kicker={store?.blog_intro??FALLBACK.intro}/>

  {!posts && !failed && <p className="loading-state">Loading…</p>}
  {failed && <p className="blog-note">The blog could not be loaded. Please try again shortly.</p>}
  {posts && !posts.length && <div className="blog-empty">
   <Notebook size={30}/>
   <strong>Nothing published yet</strong>
   <p>The first post will appear here. In the meantime, the shop is open.</p>
   <Link className="button" to="/shop">Browse the shop <ArrowRight size={17}/></Link>
  </div>}

  {posts && posts.length>0 && <div className="blog-grid">
   {posts.map(post=>
    <article className="blog-card" key={post.slug}>
     <Link to={`/blog/${post.slug}`} className="blog-card-photo">
      {post.image_url
       ? <img src={post.image_url} alt="" loading="lazy"/>
       : <span className="blog-card-fallback"><Notebook size={26}/></span>}
     </Link>
     <div className="blog-card-text">
      {post.published_at && <time dateTime={post.published_at}>{when(post.published_at)}</time>}
      <h2><Link to={`/blog/${post.slug}`}>{post.title}</Link></h2>
      {post.excerpt && <p>{post.excerpt}</p>}
      <Link className="blog-card-more" to={`/blog/${post.slug}`}>Read more <ArrowRight size={15}/></Link>
     </div>
    </article>)}
  </div>}
 </main>;
}

/** One post. */
export function BlogPostPage(){
 const {slug} = useParams();
 // The slug is held with the result rather than cleared on the way in, so
 // moving from one post to the next shows the loader instead of the post you
 // just left, without reaching for setState inside the effect body.
 const [loaded,setLoaded] = useState<{slug:string;post:Post|null}|null>(null);
 const current = loaded && loaded.slug===slug ? loaded : null;
 const post = current?.post ?? null;
 const missing = current !== null && current.post === null;

 useEffect(()=>{
  if(!slug) return;
  const controller=new AbortController();
  apiGet<Post>(`blog/${slug}/`,controller.signal)
   .then(row=>{ if(!controller.signal.aborted) setLoaded({slug,post:row}) })
   .catch(()=>{ if(!controller.signal.aborted) setLoaded({slug,post:null}) });
  return ()=>controller.abort();
 },[slug]);

 useEffect(()=>{
  if(post) document.title = `${post.seo_title||post.title} | 3D Evolution`;
 },[post]);

 if(missing) return <main className="page-wrap"><div className="empty-state">
  <h1>That post does not exist.</h1>
  <Link className="button" to="/blog">Back to the blog</Link>
 </div></main>;

 if(!post) return <main className="page-wrap"><p className="loading-state">Loading…</p></main>;

 return <main className="page-wrap blog-post">
  <Link className="breadcrumb" to="/blog"><ArrowLeft size={16}/> Blog</Link>
  <article>
   <header className="blog-post-head">
    {post.published_at && <time dateTime={post.published_at}>{when(post.published_at)}</time>}
    <h1>{post.title}</h1>
    {post.excerpt && <p className="blog-post-lead">{post.excerpt}</p>}
    {post.author && <p className="blog-post-author">By {post.author}</p>}
   </header>
   {post.image_url && <img className="blog-post-photo" src={post.image_url} alt="" loading="eager"/>}
   <RichText text={post.body} className="blog-body"/>
   {post.tags?.length>0 && <ul className="blog-tags">
    {post.tags.map(tag=><li key={tag}>{tag}</li>)}
   </ul>}
  </article>
  <Link className="blog-back" to="/blog">More from the workshop <ArrowRight size={16}/></Link>
 </main>;
}
