import {redirect} from 'next/navigation'
import {Admin} from '@/components/admin'
import {owner} from '@/lib/server'
import type {Audit,Item,Media,Message,Resume} from '@/lib/schema'
export const dynamic='force-dynamic'
export default async function Dashboard(){
  const identity=await owner()
  if(!identity)redirect('/admin/login')
  const {client,user}=identity
  const results=await Promise.all([
    client.from('portfolio_items').select('*').order('draft_position'),
    client.from('media_assets').select('id,filename,alternate,mime,bytes,created_at').order('created_at',{ascending:false}),
    client.from('resume_versions').select('*').order('version',{ascending:false}),
    client.from('contact_messages').select('*').order('created_at',{ascending:false}),
    client.from('portfolio_audit').select('id,action,target,created_at').order('created_at',{ascending:false}).limit(70),
  ])
  if(results.some(x=>x.error))throw new Error('Dashboard data is unavailable.')
  const [items,media,resumes,messages,audit]=results.map(x=>x.data)
  return <Admin email={user.email||''} items={items as Item[]} media={media as Media[]} resumes={resumes as Resume[]} messages={messages as Message[]} audit={audit as Audit[]}/>
}
