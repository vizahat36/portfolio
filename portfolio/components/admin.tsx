'use client'
import Link from 'next/link'
import {useEffect,useState,useTransition,type FormEvent,type ReactNode} from 'react'
import {useRouter} from 'next/navigation'
import {Bar,BarChart,ResponsiveContainer,Tooltip,XAxis,YAxis} from 'recharts'
import {Archive,ClipboardCopy,Download,Eye,FileText,Folder,LayoutDashboard,LogOut,Mail,Menu,Plus,Save,Shield,Upload} from 'lucide-react'
import Markdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import {z} from 'zod'
import {arr,booleanFields,choices,dataSchema,kinds,listFields,longFields,mediaFields,modules,singleton,str,yes,type Audit,type Content,type Item,type Kind,type Media,type Message,type Resume,type Value} from '@/lib/schema'
import {authAction} from './auth'
import {ThemeButton} from './interactions'
import {Button,Confirm} from './ui'
import {iconFor} from './icons'

type View=Kind|'overview'|'media'|'resumes'|'inbox'|'backup'|'history'
type Props={email:string;items:Item[];media:Media[];resumes:Resume[];messages:Message[];audit:Audit[]}
const titleFor:Partial<Record<string,string>>={name:'Name',nav:'Navigation label',repo:'Repository URL',intro:'Short introduction',about:'About me',bullets:'Achievements',publicPhone:'Show phone publicly',open:'Open to work',skillCategory:'Skill category',articleCategory:'Article category',image:'Cover image or thumbnail',images:'Screenshots',website:'Website URL',pull:'Pull request URL',number:'Pull request number',current:'Currently working',resumeEnabled:'Enable public résumé',contactEnabled:'Enable contact form',githubEnabled:'Enable GitHub activity',blogEnabled:'Enable blog',githubUser:'GitHub username',ogTitle:'Open Graph title',ogDescription:'Open Graph description',seoTitle:'SEO title',seoDescription:'Meta description',start:'Start date',end:'End date',alternate:'Alternative text'}
const label=(key:string)=>titleFor[key]||key.replace(/([A-Z])/g,' $1').replace(/^./,s=>s.toUpperCase())
const viewLabels={overview:'Overview',media:'Media library',resumes:'Résumés',inbox:'Contact inbox',backup:'Backup and restore',history:'Activity history'} as const
const viewIcons={overview:LayoutDashboard,media:Folder,resumes:FileText,inbox:Mail,backup:Archive,history:Shield} as const
const kindOf=(value:View):value is Kind=>Object.hasOwn(modules,value)
const bundle=(items:Item[])=>({version:1,items:items.map(({id,kind,draft,published,draft_position,published_position})=>({id,kind,draft,published,draft_position,published_position}))})
const recordStatus=(item:Item)=>!item.published?'Draft':JSON.stringify(item.published)!==JSON.stringify(item.draft)||item.published_position!==item.draft_position?'Live with edits':'Published'
const prettyDate=(date:string)=>new Date(date).toLocaleDateString('en-IN',{year:'numeric',month:'short',day:'numeric'})
const humanSize=(bytes:number)=>bytes>999999?(bytes/1000000).toFixed(1)+' MB':Math.ceil(bytes/1000)+' KB'
const privateAsset=(id:string)=>'/api/media/'+id+'?private=1'
const defaultData=(kind:Kind):Content=>Object.fromEntries(modules[kind].fields.split(' ').map(key=>[key,booleanFields.includes(key)?false:listFields.includes(key)||key==='images'?[]:choices[key]?.[0]|| (key==='accent'?'#bbef80':'')]))
function makeItem(kind:Kind,position=0):Item{
  return {id:crypto.randomUUID(),kind,draft:defaultData(kind),published:null,draft_position:position,published_position:null,updated_at:''}
}
async function request(data:unknown|FormData){
  const file=data instanceof FormData
  const response=await fetch('/api/admin',{method:'POST',...(file?{}:{headers:{'Content-Type':'application/json'}}),body:file?data:JSON.stringify(data)})
  const result=await response.json()
  if(!response.ok)throw new Error(result.error)
  return result
}
function download(name:string,text:string,type:string){
  const src=URL.createObjectURL(new Blob([text],{type}))
  const link=document.createElement('a')
  link.href=src;link.download=name;link.click()
  setTimeout(()=>URL.revokeObjectURL(src),1000)
}
function csv(value:string){
  return '"'+(/^[\s]*[=+\-@\t\r\n]/.test(value)?"'":"")+value.replaceAll('"','""')+'"'
}
function Status({children}:{children:ReactNode}){return <span className="record-status">{children}</span>}
function Pages<T>({rows,render}:{rows:T[];render:(rows:T[])=>ReactNode}){
  const [page,setPage]=useState(0)
  const size=10
  const max=Math.max(0,Math.ceil(rows.length/size)-1)
  const current=Math.min(page,max)
  return <>{rows.length?render(rows.slice(current*size,(current+1)*size)):<div className="empty">No matching entries.</div>}{max>0&&<div className="pager"><span>Page {current+1} of {max+1}</span><Button onClick={()=>setPage(current-1)} disabled={current===0}>Previous</Button><Button onClick={()=>setPage(current+1)} disabled={current===max}>Next</Button></div>}</>
}
function UploadForm({resume=false,replace,onUpload}:{resume?:boolean;replace?:string;onUpload:(form:FormData)=>Promise<void>}){
  return <form className="form-stack upload-form" onSubmit={async e=>{e.preventDefault();const form=e.currentTarget;const values=new FormData(form);if(resume)values.set('resume','1');if(replace)values.set('replace',replace);await onUpload(values);form.reset()}}>
    <label>{resume?'PDF résumé':'Image or PDF'}<input type="file" name="file" accept={resume?'application/pdf':'image/jpeg,image/png,image/webp,application/pdf'} required/></label>
    {!resume&&!replace&&<label>Alternative text<input name="alt" maxLength={250}/></label>}
    <Button><Upload size={16}/> {replace?'Replace file':'Upload file'}</Button>
  </form>
}
function Editor({item,items,media,change,save,cancel,busy}:{item:Item;items:Item[];media:Media[];change:(item:Item)=>void;save:(intent:'draft'|'publish'|'unpublish'|'delete')=>void;cancel:()=>void;busy:boolean}){
  const data=item.draft
  const kind=item.kind
  const [markdownPreview,setMarkdownPreview]=useState(false)
  const fields=modules[kind].fields.split(' ')
  function set(key:string,value:Value){change({...item,draft:{...data,[key]:value}})}
  function field(key:string){
    const caption=label(key)
    if(booleanFields.includes(key))return <label className="check-field" key={key}><input type="checkbox" checked={yes(data,key)} onChange={e=>set(key,e.target.checked)}/>{caption}</label>
    if(choices[key])return <label key={key}>{caption}<select value={str(data,key)} onChange={e=>set(key,e.target.value)}>{choices[key].map(v=><option key={v}>{v}</option>)}</select></label>
    if(key==='skillCategory'||key==='articleCategory')return <label key={key}>{caption}<select required={key==='skillCategory'} value={str(data,key)} onChange={e=>set(key,e.target.value)}><option value="">Choose a category</option>{items.filter(i=>i.kind===(key==='skillCategory'?'categories':'articleCategories')).map(i=><option key={i.id} value={i.id}>{str(i.draft,'name')}</option>)}</select></label>
    if(mediaFields.includes(key)){
      const files=media.filter(m=>key==='certificate'||m.mime.startsWith('image/'))
      if(key==='images')return <label key={key}>{caption}<select multiple size={4} value={arr(data,key)} onChange={e=>set(key,Array.from(e.target.selectedOptions,opt=>opt.value))}>{files.map(m=><option key={m.id} value={m.id}>{m.filename}</option>)}</select><small className="muted">Select one or more images from the Media library.</small></label>
      return <label key={key}>{caption}<select value={str(data,key)} onChange={e=>set(key,e.target.value)}><option value="">No file</option>{files.map(m=><option key={m.id} value={m.id}>{m.filename}</option>)}</select></label>
    }
    if(listFields.includes(key))return <div className="list-field" key={key}><span>{caption}</span>{arr(data,key).map((line,i)=><div key={i} className="list-row"><input aria-label={caption+' '+(i+1)} value={line} onChange={e=>set(key,arr(data,key).map((v,j)=>j===i?e.target.value:v))}/><Button type="button" onClick={()=>set(key,arr(data,key).filter((_,j)=>j!==i))}>Remove</Button></div>)}<Button type="button" onClick={()=>set(key,[...arr(data,key),''])}><Plus size={15}/> Add {key==='stack'?'technology':'item'}</Button></div>
    if(longFields.includes(key))return <label className="wide" key={key}>{caption}<textarea rows={key==='description'&&kind==='articles'?12:3} value={str(data,key)} onChange={e=>set(key,e.target.value)}/></label>
    const type=key==='email'?'email':key==='accent'?'color':['website','repo','demo','pull','credential','canonical'].includes(key)?'url':'text'
    return <label key={key}>{caption}<input type={type} required={key==='name'||key==='slug'} value={str(data,key)} onChange={e=>set(key,e.target.value)} placeholder={['date','start','end'].includes(key)?'YYYY-MM':undefined}/></label>
  }
  return <form className="panel form-stack" onSubmit={e=>{e.preventDefault();save('draft')}}>
    <div className="editor-heading"><h2>{item.updated_at?'Edit':'Create'} {modules[kind].label.toLowerCase()}</h2><Status>{recordStatus(item)}</Status></div>
    <div className="editor-grid">{fields.map(field)}{!singleton(kind)&&<label>Display order<input type="number" min={0} max={10000} value={item.draft_position} onChange={e=>change({...item,draft_position:Number(e.target.value)})}/></label>}</div>
    {kind==='articles'&&<><Button type="button" onClick={()=>setMarkdownPreview(!markdownPreview)}>{markdownPreview?'Hide Markdown preview':'Preview Markdown'}</Button>{markdownPreview&&<div className="panel rich"><Markdown remarkPlugins={[remarkGfm]} skipHtml components={{img:()=>null}}>{str(data,'description')}</Markdown></div>}</>}
    <div className="actions">
      <Button type="submit" disabled={busy}><Save size={16}/> Save draft</Button><Button type="button" variant="primary" disabled={busy} onClick={()=>save('publish')}>Publish</Button>
      {item.updated_at&&['projects','articles'].includes(kind)&&<Button asChild><a href={'/admin/preview/'+item.id}>Preview saved draft</a></Button>}
      {item.published&&<Confirm trigger={<Button type="button" disabled={busy}>Unpublish</Button>} title="Unpublish this entry?" description="It will be removed from the live portfolio. Its draft stays in the dashboard." onConfirm={()=>save('unpublish')}/>}
      {item.updated_at&&!singleton(kind)&&<Confirm trigger={<Button type="button" disabled={busy} variant="danger">Delete</Button>} title="Delete this entry?" description="This deletes the draft and its published version. An earlier backup can restore it." onConfirm={()=>save('delete')}/>}
      <Button type="button" variant="ghost" onClick={cancel}>Close</Button>
    </div>
  </form>
}
function Chart({items}:{items:Item[]}){
  const counts=['projects','experience','skills','contributions','articles'].map(kind=>({name:modules[kind as Kind].label,total:items.filter(x=>x.kind===kind).length,live:items.filter(x=>x.kind===kind&&x.published).length}))
  return <div className="panel chart-panel"><h2>Publishing activity</h2><div className="chart" aria-label="Content totals and published items by section"><ResponsiveContainer width="100%" height={235}><BarChart data={counts}><XAxis dataKey="name" tick={{fontSize:11,fill:'#879487'}}/><YAxis allowDecimals={false} tick={{fontSize:11,fill:'#879487'}}/><Tooltip formatter={(value,name)=>[value,name==='live'?'Published':'Total']}/><Bar dataKey="total" fill="#657862" radius={[4,4,0,0]}/><Bar dataKey="live" fill="#a6db6b" radius={[4,4,0,0]}/></BarChart></ResponsiveContainer></div></div>
}
export function Admin({email,items,media,resumes,messages,audit}:Props){
  const router=useRouter()
  const [view,setView]=useState<View>('overview')
  const [collapsed,setCollapsed]=useState(false)
  const [mobile,setMobile]=useState(false)
  const [query,setQuery]=useState('')
  const [filter,setFilter]=useState('all')
  const [edit,setEdit]=useState<Item|null>(null)
  const [dirty,setDirty]=useState(false)
  const [notice,setNotice]=useState<{error:boolean;text:string}|null>(null)
  const [busy,setBusy]=useState(false)
  const [transition,startTransition]=useTransition()
  const [backup,setBackup]=useState<unknown>(null)
  const [diff,setDiff]=useState<{added:number;replaced:number;removed:number}|null>(null)
  const [selectedMessage,setSelectedMessage]=useState('')
  const [github,setGithub]=useState<{fetchedAt:string;repos:{name:string;html_url:string;description:string|null;language:string|null;updated_at:string;created_at:string;fork:boolean}[]}|null>(null)
  const [pull,setPull]=useState('')
  const working=busy||transition
  useEffect(()=>{
    if(!dirty)return
    const listener=(e:BeforeUnloadEvent)=>{e.preventDefault();e.returnValue=''}
    window.addEventListener('beforeunload',listener)
    return ()=>window.removeEventListener('beforeunload',listener)
  },[dirty])
  function leave(){return !dirty||window.confirm('Discard unsaved changes?')}
  function open(next:View,item?:Item){
    if(!leave())return
    const single=kindOf(next)&&singleton(next)
    setView(next);setEdit(item??(single?items.find(i=>i.kind===next)||makeItem(next):null))
    setDirty(false);setNotice(null);setQuery('');setFilter('all');setMobile(false)
  }
  function fresh(kind:Kind){
    const position=Math.min(10000,Math.max(-10,...items.filter(i=>i.kind===kind).map(i=>i.draft_position))+10)
    open(kind,makeItem(kind,position))
  }
  async function run(op:unknown,success:string,onDone?:(data:Awaited<ReturnType<typeof request>>)=>void,refresh=true){
    setBusy(true);setNotice(null)
    try {
      const result=await request(op)
      onDone?.(result)
      if(success)setNotice({text:result.warning||success,error:false})
      if(refresh)startTransition(()=>router.refresh())
    }catch(e){setNotice({error:true,text:e instanceof Error?e.message:'The request failed.'})}
    finally{setBusy(false)}
  }
  function save(intent:'draft'|'publish'|'unpublish'|'delete'){
    if(!edit||working)return
    const clean={...edit.draft}
    for(const key of listFields)if(Array.isArray(clean[key]))clean[key]=arr(clean,key).map(v=>v.trim()).filter(Boolean)
    const parsed=dataSchema(edit.kind).safeParse(clean)
    if(['draft','publish'].includes(intent)&&!parsed.success){setNotice({error:true,text:parsed.error.issues.map(i=>label(String(i.path[0]))+'. '+i.message).join(' ')});return}
    void run({op:'content',id:edit.id,kind:edit.kind,intent,data:parsed.success?parsed.data:undefined,position:edit.draft_position,expected:edit.updated_at||null},({draft:'Draft saved.',publish:'Published to your portfolio.',unpublish:'Entry unpublished.',delete:'Entry deleted.'})[intent],()=>{setDirty(false);setEdit(null)})
  }
  const visibleItems=items.filter(i=>i.kind===view&&str(i.draft,'name').toLowerCase().includes(query.toLowerCase())&&(filter==='all'||(filter==='draft'?!i.published:Boolean(i.published))))
  const mediaRows=media.filter(m=>!resumes.some(r=>r.asset_id===m.id)&&m.filename.toLowerCase().includes(query.toLowerCase()))
  const inbox=messages.filter(m=>(filter==='all'||m.status===filter)&&[m.name,m.email,m.message].join(' ').toLowerCase().includes(query.toLowerCase()))
  const active=resumes.find(r=>r.active)
  const selected=messages.find(m=>m.id===selectedMessage)
  const headline=kindOf(view)?modules[view].label:viewLabels[view]
  const navigation=(v:View)=>{
    const Icon=kindOf(v)?iconFor(modules[v].icon):viewIcons[v]
    return <button key={v} className={'admin-nav-item '+(v===view?'active':'')} aria-current={v===view?'page':undefined} onClick={()=>open(v)}><Icon size={18}/><span>{kindOf(v)?modules[v].label:viewLabels[v]}</span></button>
  }
  return <div className={'admin-shell '+(collapsed?'sidebar-collapsed':'')+' '+(mobile?'sidebar-open':'')}>
    <aside className="admin-sidebar" aria-label="Dashboard navigation"><div className="sidebar-brand"><span className="monogram">MV</span><span>Portfolio CMS</span></div>
    {['overview',...kinds,'resumes','media','inbox','history','backup'].map(v=>navigation(v as View))}
    </aside>
    <div className="admin-body"><header className="admin-top">
      <Button className="icon-button admin-menu" variant="ghost" aria-label="Toggle sidebar" onClick={()=>{if(window.matchMedia('(max-width:760px)').matches)setMobile(!mobile);else setCollapsed(!collapsed)}}><Menu size={20}/></Button>
      <span className="admin-title">{headline}</span>
      <Link className="button button-outline public-action" href="/" onClick={e=>{if(!leave())e.preventDefault()}}>View portfolio</Link>
      <ThemeButton/><Button variant="ghost" className="icon-button" aria-label="Sign out" onClick={async()=>{if(!leave())return;try{await authAction({action:'logout'});router.replace('/admin/login');router.refresh()}catch{setNotice({error:true,text:'Sign out failed.'})}}}><LogOut size={19}/></Button>
    </header>
    <main className="admin-main">
      <div className="admin-page-heading"><div><p className="eyebrow">{email}</p><h1>{headline}</h1></div>{kindOf(view)&&!edit&&<Button variant="primary" onClick={()=>singleton(view)?open(view):fresh(view)}><Plus size={16}/> {singleton(view)?'Edit':'Add entry'}</Button>}</div>
      {notice&&<div className={'notice '+(notice.error?'notice-error':'')} role={notice.error?'alert':'status'}>{notice.text}</div>}
      {working&&<p role="status" className="muted">Saving changes…</p>}
      {view==='overview'&&<>
        <div className="metric-grid">{[
          ['Projects',items.filter(i=>i.kind==='projects').length],['Published projects',items.filter(i=>i.kind==='projects'&&i.published).length],
          ['Draft projects',items.filter(i=>i.kind==='projects'&&!i.published).length],['Experience',items.filter(i=>i.kind==='experience').length],
          ['Skills',items.filter(i=>i.kind==='skills').length],['Open-source entries',items.filter(i=>i.kind==='contributions').length],
          ['Achievements',items.filter(i=>i.kind==='achievements').length],['Messages',messages.length],['Unread',messages.filter(m=>m.status==='unread').length],
          ['Published articles',items.filter(i=>i.kind==='articles'&&i.published).length],
        ].map(([name,value])=><div className="panel metric" key={name}><span>{name}</span><strong>{value}</strong></div>)}</div>
        <div className="admin-grid"><Chart items={items}/><div className="panel"><h2>Quick actions</h2><div className="quick-actions">
          <Button onClick={()=>fresh('projects')}>Add project</Button><Button onClick={()=>fresh('experience')}>Add experience</Button><Button onClick={()=>fresh('skills')}>Add skill</Button>
          <Button onClick={()=>open('resumes')}>Upload résumé</Button><Button onClick={()=>fresh('articles')}>Create article</Button><Button onClick={()=>open('profile')}>Edit profile</Button>
          <Button asChild><Link href="/admin/preview/portfolio"><Eye size={16}/> Preview drafts</Link></Button></div><p className="muted">{active?'Active résumé · Version '+active.version+' · '+active.filename:'No active résumé.'}</p></div></div>
        <div className="panel"><h2>Recently updated</h2><ul className="recent-list">{[...items].sort((a,b)=>b.updated_at.localeCompare(a.updated_at)).slice(0,6).map(i=><li key={i.id}><button onClick={()=>open(i.kind,i)}>{str(i.draft,'name')}</button><small className="muted">{prettyDate(i.updated_at)}</small></li>)}</ul></div>
      </>}
      {kindOf(view)&&edit&&<Editor key={edit.id} item={edit} items={items} media={media.filter(m=>!resumes.some(r=>r.asset_id===m.id))} busy={working} change={value=>{setEdit(value);setDirty(true)}} save={save} cancel={()=>{if(leave()){setEdit(null);setDirty(false)}}}/>}
      {kindOf(view)&&!edit&&<>
        <div className="toolbar"><label>Search entries<input type="search" value={query} onChange={e=>setQuery(e.target.value)}/></label><label>Publication<select value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">All</option><option value="published">Published</option><option value="draft">Drafts</option></select></label></div>
        {view==='repositories'&&<div className="panel form-stack"><h2>GitHub import</h2><p className="muted">Set your GitHub username in Appearance & settings. Import creates a new repository draft when one does not already exist.</p>
          <Button disabled={working} onClick={()=>run({op:'github',intent:'refresh'},'GitHub refreshed.',x=>setGithub(x.activity),false)}>Refresh GitHub</Button>
          {github&&<><small className="muted">Last fetch {new Date(github.fetchedAt).toLocaleString()}</small><Pages rows={github.repos.filter(x=>!x.fork)} render={list=><ul className="recent-list">{list.map(r=><li key={r.html_url}><span>{r.name}</span><Button disabled={items.some(i=>i.kind==='repositories'&&i.draft.repo===r.html_url)} onClick={()=>{
            const item=makeItem('repositories');setEdit({...item,draft:{name:r.name,description:r.description||'',repo:r.html_url,stack:r.language?[r.language]:[],date:r.created_at.slice(0,10),featured:false}});setDirty(true)
          }}>Import draft</Button></li>)}</ul>}/></>}
        </div>}
        {view==='contributions'&&<form className="panel import-form" onSubmit={e=>{e.preventDefault();void run({op:'github',intent:'pull',value:pull},'Pull request verified. Review and save the draft.',x=>{setEdit({...makeItem('contributions'),draft:x.pull});setDirty(true)},false)}}>
          <label>GitHub pull request URL<input type="url" value={pull} onChange={e=>setPull(e.target.value)} required/></label><Button disabled={working}>Verify and import</Button>
        </form>}
        <Pages key={view} rows={visibleItems} render={list=><div className="table-wrap"><table><thead><tr><th>Name</th><th>Status</th><th>Order</th><th>Updated</th><th>Actions</th></tr></thead><tbody>{list.map(i=><tr key={i.id}><td>{str(i.draft,'name')}</td><td><Status>{recordStatus(i)}</Status></td><td>{i.draft_position}</td><td>{prettyDate(i.updated_at)}</td><td><div className="actions"><Button onClick={()=>{setEdit(i);setDirty(false);setNotice(null)}}>Edit</Button>{i.kind==='projects'&&<Button onClick={()=>{setEdit({...makeItem('projects',i.draft_position+1),draft:{...i.draft,name:str(i.draft,'name')+' copy',slug:str(i.draft,'slug')+'-copy'}});setDirty(true)}}>Duplicate</Button>}</div></td></tr>)}</tbody></table></div>}/>
      </>}
      {view==='media'&&<><div className="panel"><h2>Upload media</h2><UploadForm onUpload={async values=>{await run(values,'File uploaded.')}}/></div>
      <label>Search files<input type="search" value={query} onChange={e=>setQuery(e.target.value)}/></label>
      <Pages rows={mediaRows} render={rows=><div className="media-grid">{rows.map(asset=><article className="panel" key={asset.id}>
        {asset.mime.startsWith('image/')?<a href={privateAsset(asset.id)}><img className="media-thumb" src={privateAsset(asset.id)} alt={asset.alternate||asset.filename}/></a>:<a className="file-preview" href={privateAsset(asset.id)}><FileText size={30}/> Preview PDF</a>}
        <h3>{asset.filename}</h3><p className="muted">{humanSize(asset.bytes)} · {prettyDate(asset.created_at)}</p>
        <form className="form-stack" onSubmit={e=>{e.preventDefault();void run({op:'media',id:asset.id,intent:'alt',value:new FormData(e.currentTarget).get('alt')},'Alternative text saved.')}}><label>Alternative text<input name="alt" defaultValue={asset.alternate} maxLength={250}/></label><Button>Save text</Button></form>
        <details><summary>Replace file</summary><UploadForm replace={asset.id} onUpload={async values=>{await run(values,'File replaced.')}}/></details>
        <div className="actions"><Button onClick={async()=>{try{await navigator.clipboard.writeText(new URL('/api/media/'+asset.id,location.origin).href);setNotice({error:false,text:'Media URL copied. It opens publicly while the asset is published.'})}catch{setNotice({error:true,text:'Clipboard is unavailable.'})}}}><ClipboardCopy size={15}/> Copy URL</Button>
          <Confirm trigger={<Button variant="danger">Delete</Button>} title="Delete file?" description="Remove references to this file before deleting it." onConfirm={()=>void run({op:'media',id:asset.id,intent:'delete'},'File deleted.')}/></div>
      </article>)}</div>}/></>}
      {view==='resumes'&&<><div className="panel"><h2>Upload a résumé</h2><p className="muted">Upload a PDF up to 4 MB. Activate it when you want it visible to visitors.</p><UploadForm resume onUpload={async values=>{await run(values,'Résumé uploaded as an inactive version.')}}/></div>
      <Pages rows={resumes} render={list=><div className="table-wrap"><table><thead><tr><th>Download filename</th><th>Version</th><th>Size</th><th>Uploaded</th><th>Actions</th></tr></thead><tbody>{list.map(r=><tr key={r.id}><td><form className="list-row" onSubmit={e=>{e.preventDefault();void run({op:'resume',id:r.id,intent:'rename',value:new FormData(e.currentTarget).get('name')},'Filename updated.')}}><input aria-label={'Filename version '+r.version} name="name" defaultValue={r.filename} required/><Button>Rename</Button></form></td><td>{r.version} {r.active&&<Status>Active</Status>}</td><td>{humanSize(media.find(m=>m.id===r.asset_id)?.bytes||0)}</td><td>{prettyDate(r.created_at)}</td><td><div className="actions"><Button asChild><a href={privateAsset(r.asset_id)}>Preview</a></Button><Button asChild><a href={privateAsset(r.asset_id)+'&download=1'}>Download</a></Button>{!r.active&&<><Button variant="primary" onClick={()=>void run({op:'resume',id:r.id,intent:'activate'},'This is now the public résumé.')}>Activate</Button><Confirm trigger={<Button variant="danger">Delete version</Button>} title="Delete inactive résumé version?" description="The PDF remains available privately in Media library, where it can also be removed." onConfirm={()=>void run({op:'resume',id:r.id,intent:'delete'},'Version deleted.')}/></>}</div></td></tr>)}</tbody></table></div>}/></>}
      {view==='inbox'&&<>
        <div className="toolbar"><label>Search messages<input type="search" value={query} onChange={e=>setQuery(e.target.value)}/></label><label>Status<select value={filter} onChange={e=>setFilter(e.target.value)}>{['all','unread','read','archived'].map(s=><option key={s} value={s}>{label(s)}</option>)}</select></label>
          <Button onClick={()=>download('portfolio-messages.csv','Name,Email,Message,Status,Submitted\r\n'+inbox.map(m=>[m.name,m.email,m.message,m.status,m.created_at].map(csv).join(',')).join('\r\n'),'text/csv')}><Download size={16}/> Export CSV</Button></div>
        {selected&&<article className="panel"><h2>{selected.name}</h2><p><a href={'mailto:'+selected.email}>{selected.email}</a> · {prettyDate(selected.created_at)}</p><p className="message-body">{selected.message}</p><div className="actions">
          <Button asChild><a href={'mailto:'+selected.email}>Reply by email</a></Button>{(['read','unread','archived'] as const).filter(status=>status!==selected.status).map(status=><Button key={status} onClick={()=>void run({op:'inbox',id:selected.id,intent:status},'Message updated.')}>{status==='archived'?'Archive':'Mark '+status}</Button>)}
          <Confirm trigger={<Button variant="danger">Delete</Button>} title="Delete this contact message?" description="This permanently deletes the message from your inbox." onConfirm={()=>void run({op:'inbox',id:selected.id,intent:'delete'},'Message deleted.',()=>setSelectedMessage(''))}/><Button onClick={()=>setSelectedMessage('')}>Close</Button></div></article>}
        <Pages rows={inbox} render={list=><div className="table-wrap"><table><thead><tr><th>Sender</th><th>Message</th><th>Status</th><th>Received</th><th>Actions</th></tr></thead><tbody>{list.map(m=><tr key={m.id}><td>{m.name}<small className="block muted">{m.email}</small></td><td>{m.message.slice(0,95)}</td><td><Status>{m.status}</Status></td><td>{prettyDate(m.created_at)}</td><td><Button onClick={()=>{setSelectedMessage(m.id);if(m.status==='unread')void run({op:'inbox',id:m.id,intent:'read'},'')}}>Open</Button></td></tr>)}</tbody></table></div>}/>
      </>}
      {view==='history'&&<Pages rows={audit} render={rows=><div className="table-wrap"><table><thead><tr><th>Action</th><th>Record</th><th>Time</th></tr></thead><tbody>{rows.map(a=><tr key={a.id}><td>{a.action}</td><td>{a.target}</td><td>{new Date(a.created_at).toLocaleString()}</td></tr>)}</tbody></table></div>}/>}
      {view==='backup'&&<div className="panel form-stack"><h2>Portfolio backup</h2><p className="muted">This export contains draft and published content. Keep it private. Media, résumés, and contact messages are backed up separately.</p>
        <Button onClick={()=>download('portfolio-backup.json',JSON.stringify(bundle(items),null,2),'application/json')}><Download size={16}/> Export content</Button>
        <form className="form-stack" onSubmit={async(e:FormEvent<HTMLFormElement>)=>{e.preventDefault();const file=new FormData(e.currentTarget).get('backup');setDiff(null)
          if(!(file instanceof File)||file.size>3_000_000){setNotice({error:true,text:'Choose a JSON backup under 3 MB.'});return}
          try{const parsed=JSON.parse(await file.text());if(!z.object({version:z.literal(1),items:z.array(z.unknown())}).safeParse(parsed).success)throw new Error();setBackup(parsed);await run({op:'restore',intent:'preview',backup:parsed},'Backup validated.',data=>setDiff(data.diff),false)}catch{setNotice({error:true,text:'Invalid JSON backup.'})}
        }}><label>Import backup<input type="file" name="backup" accept=".json,application/json" onChange={()=>setDiff(null)} required/></label><Button disabled={working}>Validate and preview</Button></form>
        {diff&&<><p>{diff.added} added · {diff.replaced} replaced · {diff.removed} removed.</p><Confirm trigger={<Button variant="danger" disabled={working}>Restore backup</Button>} title="Replace portfolio content?" description="This applies the reviewed backup to all live and draft content in one transaction." onConfirm={()=>void run({op:'restore',intent:'apply',backup},'Backup restored.',()=>{setDiff(null);setBackup(null)})}/></>}
      </div>}
    </main></div>
  </div>
}
