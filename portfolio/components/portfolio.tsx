import {Suspense,type CSSProperties,type ReactNode} from 'react'
import {ArrowDownToLine,ArrowUpRight,BookOpen,BriefcaseBusiness,Database,GitPullRequest,MapPin,MessageCircle,Network,FileSearch,Mail} from 'lucide-react'
import Markdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import {arr,str,yes,type Content,type Kind,type PublicItem} from '@/lib/schema'
import {previewMode} from '@/lib/server'
import {githubActivity} from '@/lib/github'
import {ContactForm,Navigation} from './interactions'
import {iconFor} from './icons'

export const mediaUrl=(id:string,privateView=false)=>'/api/media/'+id+(privateView?'?private=1':'')
export function RichText({children}:{children:string}){
  return <div className="rich"><Markdown remarkPlugins={[remarkGfm]} skipHtml components={{img:()=>null}}>{children}</Markdown></div>
}
export function Tags({items}:{items:string[]}){
  return <div className="tags">{items.map((label,i)=><span key={label+i}>{label}</span>)}</div>
}
function LinkButton({children,href,primary=false}:{children:ReactNode;href:string;primary?:boolean}){
  return <a className={'button '+(primary?'button-primary':'button-outline')} href={href}>{children}</a>
}
export function formatDate(value:string){
  if(!/^\d{4}-\d{2}/.test(value))return value
  const date=new Date(value.length===7?value+'-01':value)
  return Number.isNaN(date.getTime())?value:new Intl.DateTimeFormat('en',{month:'short',year:'numeric',timeZone:'UTC'}).format(date)
}
function Socials({items}:{items:PublicItem[]}){
  return <div className="socials">{items.map(({id,data})=>{const Icon=iconFor(str(data,'icon'));return <a key={id} href={str(data,'website')}><Icon size={17}/>{str(data,'name')}</a>})}</div>
}
function ProjectGraphic({data,index,privateView}:{data:Content;index:number;privateView:boolean}){
  const image=str(data,'image')
  if(image)return <div className="project-graphic project-cover"><img src={mediaUrl(image,privateView)} alt={str(data,'name')+' project cover'} loading="lazy"/></div>
  const Icon=[BookOpen,MessageCircle,FileSearch][index%3]
  const layers=arr(data,'stack').slice(0,3)
  return <div className={'project-graphic graphic-'+(index%3)}>
    <div className="graph-grid"/>
    <div className="graph-center"><Icon size={37} strokeWidth={1.35}/></div>
    <div className="graph-labels" aria-hidden="true">{layers.map(label=><span key={label}>{label}</span>)}</div>
  </div>
}
export function ProjectDetail({data,privateView=false}:{data:Content;privateView?:boolean}){
  return <article className="detail-content">
    <p className="eyebrow">{str(data,'category')}</p><h1>{str(data,'name')}</h1>
    <p className="lead">{str(data,'intro')}</p><Tags items={arr(data,'stack')}/>
    <div className="actions">{str(data,'repo')&&<LinkButton href={str(data,'repo')}>View repository</LinkButton>}{str(data,'demo')&&<LinkButton href={str(data,'demo')} primary>Live demo</LinkButton>}</div>
    {(str(data,'status')||str(data,'date'))&&<p className="muted">{[str(data,'status'),formatDate(str(data,'date'))].filter(Boolean).join(' · ')}</p>}
    {str(data,'image')&&<img className="detail-image" src={mediaUrl(str(data,'image'),privateView)} alt={str(data,'name')+' cover'}/>}
    {str(data,'description')&&<RichText>{str(data,'description')}</RichText>}
    {str(data,'problem')&&<><h2>Problem</h2><RichText>{str(data,'problem')}</RichText></>}
    {str(data,'architecture')&&<><h2>Architecture</h2><div className="architecture"><Network size={20}/><RichText>{str(data,'architecture')}</RichText></div></>}
    {arr(data,'features').length>0&&<><h2>Key features</h2><ul>{arr(data,'features').map(feature=><li key={feature}>{feature}</li>)}</ul></>}
    <div className="project-screens">{arr(data,'images').map((id,i)=><img className="detail-image" key={id+i} src={mediaUrl(id,privateView)} alt={str(data,'name')+' screenshot '+(i+1)}/>)}</div>
  </article>
}
export function ArticleDetail({data,privateView=false}:{data:Content;privateView?:boolean}){
  return <article className="detail-content"><h1>{str(data,'name')}</h1><p className="lead">{str(data,'intro')}</p><Tags items={arr(data,'tags')}/>{str(data,'image')&&<img className="detail-image" src={mediaUrl(str(data,'image'),privateView)} alt={str(data,'name')+' cover'}/>}<RichText>{str(data,'description')}</RichText></article>
}
async function GithubPanel({user,items}:{user:string;items:PublicItem[]}){
  const activity=user?await githubActivity(user).catch(()=>null):null
  const repos=activity?.repos.filter(r=>!r.fork)||[]
  const featured=items.filter(({data})=>yes(data,'featured'))
  const display=featured.length?featured.map(({data})=>({name:str(data,'name'),url:str(data,'repo'),description:str(data,'description')})):repos.slice(0,3).map(r=>({name:r.name,url:r.html_url,description:r.description}))
  const languages=[...new Set(repos.map(r=>r.language).filter((x):x is string=>Boolean(x)))].slice(0,10)
  return <div className="github-grid"><div className="panel"><h3>Repositories</h3>{activity?<p><strong>{activity.profile.public_repos}</strong> public repositories</p>:<p className="muted">Live GitHub data is temporarily unavailable.</p>}
  <Tags items={languages}/>{display.map(r=><p key={r.url}><a href={r.url}>{r.name}</a>{r.description&&<small className="block muted">{r.description}</small>}</p>)}</div>
  <div className="panel"><h3>Recent public events</h3>{activity?.events.length?<ul className="events">{activity.events.slice(0,5).map(e=><li key={e.id}><a href={'https://github.com/'+e.repo}>{e.repo}</a><small>{e.type.replace(/Event$/,'').replace(/([a-z])([A-Z])/g,'$1 $2')} · {formatDate(e.created_at.slice(0,10))}</small></li>)}</ul>:<p className="muted">No recent events to display.</p>}{user&&<a className="text-link" href={'https://github.com/'+user}>View GitHub profile</a>}</div></div>
}
export async function Portfolio({items,privateView=false}:{items:PublicItem[];privateView?:boolean}){
  const group=(kind:Kind)=>items.filter(v=>v.kind===kind)
  const profile=group('profile')[0]?.data
  const appearance=group('appearance')[0]?.data
  const sections=group('sections')
  const social=group('socials')
  const name=str(profile,'name')
  const photo=str(profile,'photo')
  const accent=str(appearance,'accent')||'#bbef80'
  const visible=(key:string)=>sections.some(({data})=>data.section===key)
  if(yes(appearance,'maintenance'))return <main className="maintenance"><h1>Portfolio under maintenance</h1><p>Please check back later.</p></main>
  if(!profile)return <main className="maintenance"><h1>Portfolio setup</h1><p>Publish a profile from the administrator dashboard to open the portfolio.</p><a className="button button-outline" href="/admin">Open administration</a></main>
  const hasContent=(k:string)=>({
    projects:group('projects').length>0,experience:group('experience').length>0,skills:group('skills').length>0,
    about:Boolean(str(profile,'about')||str(profile,'objective')),contributions:group('contributions').length>0,
    github:yes(appearance,'githubEnabled'),education:Boolean(group('education').length||group('achievements').length),
    blog:yes(appearance,'blogEnabled')&&group('articles').length>0,contact:Boolean(str(profile,'email')||social.length||yes(appearance,'contactEnabled')),
  })[k]
  const shownSections=sections.filter(({data})=>hasContent(str(data,'section')))
  const sortedProjects=[...group('projects')].sort((a,b)=>Number(yes(b.data,'featured'))-Number(yes(a.data,'featured'))||a.position-b.position)
  const resume=yes(appearance,'resumeEnabled')
  const initials=name.split(/\s+/).slice(0,2).map(part=>part[0]).join('')
  return <div className={'site '+(str(appearance,'background')==='plain'?'no-pattern':'')} data-theme={str(appearance,'theme')||'dark'} style={{'--accent':accent} as CSSProperties}>
    <a className="skip-link" href="#main">Skip to content</a>
    {privateView&&<div className="preview-banner"><a href="/admin">Back to dashboard</a><span>Private draft preview</span></div>}
    <header className="site-header"><div className="frame navigation">
      <a className="wordmark" href={privateView?'#main':'/'}>{str(appearance,'logo')?<img className="monogram" src={mediaUrl(str(appearance,'logo'),privateView)} alt=""/>:<span className="monogram">{initials}</span>}<span>{str(appearance,'name')||name}</span></a>
      <Navigation links={shownSections.filter(({data})=>str(data,'nav')).map(({data})=>({href:'#'+str(data,'section'),name:str(data,'nav')}))}/>
    </div></header>
    <main id="main" tabIndex={-1}>
      <section className="hero">
        <div className="frame hero-grid">
          <div>
            <div className="hero-meta">{yes(profile,'open')&&<span className="status"><i/> Open to work</span>}{str(profile,'location')&&<span><MapPin size={15}/> {str(profile,'location')}</span>}</div>
            <h1>{name}</h1><p className="headline">{str(profile,'headline')}</p>
            <p className="lead">{str(profile,'intro')}</p>
            <div className="actions hero-actions">
              {shownSections.some(x=>x.data.section==='projects')&&<LinkButton href="#projects" primary>View projects</LinkButton>}
              {resume&&<LinkButton href="/api/resume?download=1"><ArrowDownToLine size={17}/> Download résumé</LinkButton>}
              {visible('contact')&&hasContent('contact')&&<a className="button button-ghost" href="#contact">Contact me</a>}
            </div>
            <Socials items={social}/>
          </div>
          <div className="hero-aside">
            {photo?<div className="portrait-wrap"><img width="225" height="225" alt={name} src={mediaUrl(photo,privateView)}/></div>:<div className="portrait-wrap portrait-fallback"><span>{initials}</span></div>}
            {(str(profile,'availability')||str(profile,'location'))&&<div className="portrait-caption"><BriefcaseBusiness size={19}/><div>{str(profile,'availability')&&<strong>{str(profile,'availability')}</strong>}{str(profile,'location')&&<small>{str(profile,'location')}</small>}</div></div>}
          </div>
        </div>
      </section>
      {shownSections.map(({id,data})=>{
        const k=str(data,'section')
        return <section className="frame section" id={k} key={id}><div className="section-heading"><h2>{str(data,'name')}</h2>{str(data,'description')&&<p>{str(data,'description')}</p>}</div>
          {k==='projects'&&<div className="projects-grid">{sortedProjects.map(({id,data},index)=><a className="project-card" key={id} href={privateView?'/admin/preview/'+id:'/projects/'+str(data,'slug')}><ProjectGraphic data={data} index={index} privateView={privateView}/><div className="project-body"><p className="eyebrow">{str(data,'category')}</p><h3>{str(data,'name')}</h3><p>{str(data,'intro')}</p><Tags items={arr(data,'stack')}/><span className="project-action" aria-hidden="true">View case study <ArrowUpRight size={17}/></span></div></a>)}</div>}
          {k==='experience'&&<div className="timeline">{group('experience').map(({id,data})=><article className="panel timeline-entry" key={id}><div className="timeline-date">{formatDate(str(data,'start'))} – {yes(data,'current')?'Present':formatDate(str(data,'end'))}</div><div>{str(data,'logo')&&<img className="entry-logo" src={mediaUrl(str(data,'logo'),privateView)} alt=""/>}<h3>{str(data,'website')?<a href={str(data,'website')}>{str(data,'name')}</a>:str(data,'name')}</h3><p className="job-title">{[str(data,'title'),str(data,'location')].filter(Boolean).join(' · ')}</p><RichText>{str(data,'description')}</RichText><ul>{[...arr(data,'responsibilities'),...arr(data,'bullets')].map((b,i)=><li key={i}>{b}</li>)}</ul><Tags items={arr(data,'stack')}/></div></article>)}</div>}
          {k==='about'&&<div className="panel about-panel"><div><RichText>{str(profile,'about')}</RichText><RichText>{str(profile,'objective')}</RichText></div>{resume&&<LinkButton href="/api/resume">View résumé</LinkButton>}</div>}
          {k==='skills'&&<div className="skills-grid">{group('categories').map(({id,data})=>{const Icon=iconFor(str(data,'icon'));const skills=group('skills').filter(s=>s.data.skillCategory===id);return skills.length>0&&<article className="panel" key={id}><h3><Icon size={21}/> {str(data,'name')}</h3>{str(data,'description')&&<p className="muted">{str(data,'description')}</p>}<div className="tags">{skills.map(s=>{const SkillIcon=iconFor(str(s.data,'icon'));return <span key={s.id}>{str(s.data,'image')?<img src={mediaUrl(str(s.data,'image'),privateView)} alt=""/>:str(s.data,'icon')&&<SkillIcon size={13}/>} {str(s.data,'name')}</span>})}</div></article>})}</div>}
          {k==='contributions'&&<div className="contributions">{group('contributions').sort((a,b)=>Number(yes(b.data,'featured'))-Number(yes(a.data,'featured'))||a.position-b.position).map(({id,data})=><article className="panel contribution" key={id}><GitPullRequest size={21}/><div><h3><a href={str(data,'pull')||str(data,'repo')}>{str(data,'name')}{str(data,'number')&&' #'+str(data,'number')}</a></h3><p>{str(data,'description')}</p><Tags items={arr(data,'stack')}/></div><span className="muted">{[str(data,'status'),formatDate(str(data,'date'))].filter(Boolean).join(' · ')}</span></article>)}</div>}
          {k==='github'&&<Suspense fallback={<div className="github-grid github-loading" role="status" aria-label="Loading GitHub activity"><div className="skeleton"/><div className="skeleton"/></div>}><GithubPanel user={str(appearance,'githubUser')} items={group('repositories')}/></Suspense>}
          {k==='education'&&<div className="skills-grid">{[...group('education'),...group('achievements')].map(({id,data,kind})=><article className="panel" key={id}>{str(data,'logo')&&<img className="entry-logo" src={mediaUrl(str(data,'logo'),privateView)} alt=""/>}<h3>{str(data,'name')}</h3><p>{kind==='education'?[str(data,'title'),str(data,'specialization')].filter(Boolean).join(' · '):str(data,'issuer')}</p><p className="muted">{[str(data,'start')&&[str(data,'start'),str(data,'end')].filter(Boolean).join(' – '),str(data,'score'),formatDate(str(data,'date'))].filter(Boolean).join(' · ')}</p><RichText>{str(data,'description')}</RichText>{str(data,'credential')&&<a className="text-link" href={str(data,'credential')}>View credential</a>}{str(data,'certificate')&&<a className="text-link" href={mediaUrl(str(data,'certificate'),privateView)}>View certificate</a>}{str(data,'image')&&<img className="detail-image" src={mediaUrl(str(data,'image'),privateView)} alt={str(data,'name')}/>}</article>)}</div>}
          {k==='blog'&&<div className="skills-grid">{group('articles').map(({id,data})=><a className="panel article-card" key={id} href={privateView?'/admin/preview/'+id:'/articles/'+str(data,'slug')}><h3>{str(data,'name')}</h3><p>{str(data,'intro')}</p><Tags items={arr(data,'tags')}/></a>)}</div>}
          {k==='contact'&&<div className="contact-grid"><div className="contact-info">{str(profile,'email')&&<a className="text-link" href={'mailto:'+str(profile,'email')}><Mail size={18}/> {str(profile,'email')}</a>}{yes(profile,'publicPhone')&&str(profile,'phone')&&<a className="text-link" href={'tel:'+str(profile,'phone').replace(/[^+\d]/g,'')}>{str(profile,'phone')}</a>}<Socials items={social}/></div>{yes(appearance,'contactEnabled')&&!previewMode&&!privateView&&<ContactForm/>}</div>}
        </section>
      })}
    </main>
    <footer className="site-footer"><div className="frame footer-inner"><div><span className="wordmark"><span className="monogram">{initials}</span>{name}</span>{str(appearance,'footer')&&<p>{str(appearance,'footer')}</p>}</div><p>{str(appearance,'copyright')||'© '+new Date().getFullYear()+' '+name}</p></div></footer>
  </div>
}
export function LoadingPortfolio(){
  return <main className="frame section" aria-busy="true" aria-label="Loading portfolio"><div className="skeleton skeleton-heading"/><div className="skeleton"/><div className="projects-grid">{[0,1,2].map(n=><div className="skeleton skeleton-card" key={n}/>)}</div><Database className="muted" size={22}/></main>
}
