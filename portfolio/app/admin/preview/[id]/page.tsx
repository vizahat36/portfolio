import {notFound,redirect} from 'next/navigation'
import {owner} from '@/lib/server'
import {ArticleDetail,Portfolio,ProjectDetail} from '@/components/portfolio'
import type {Item} from '@/lib/schema'
export const dynamic='force-dynamic'
export default async function Preview({params}:{params:Promise<{id:string}>}){
  const identity=await owner()
  if(!identity)redirect('/admin/login')
  const {id}=await params
  if(id==='portfolio'){
    const {data,error}=await identity.client.from('portfolio_items').select('*').order('draft_position')
    if(error)throw new Error('Draft preview is unavailable.')
    const items=(data as Item[]).map(x=>({id:x.id,kind:x.kind,data:x.draft,position:x.draft_position}))
    return <Portfolio items={items} privateView/>
  }
  const {data}=await identity.client.from('portfolio_items').select('*').eq('id',id).maybeSingle()
  const item=data as Item|null
  if(!item||!['projects','articles'].includes(item.kind))notFound()
  return <main className="detail-page"><div className="detail-nav"><a href="/admin">Back to dashboard</a><span>Private draft preview</span></div>{item.kind==='projects'?<ProjectDetail data={item.draft} privateView/>:<ArticleDetail data={item.draft} privateView/>}</main>
}
