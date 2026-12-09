import type {MetadataRoute} from 'next'
import {getPublic,previewMode,siteUrl} from '@/lib/server'
import {str,yes} from '@/lib/schema'
export const dynamic='force-dynamic'
export default async function sitemap():Promise<MetadataRoute.Sitemap>{
  const rows=await getPublic().catch(()=>[])
  const seo=rows.find(x=>x.kind==='seo')?.data
  if(previewMode||!yes(seo,'indexing'))return []
  const base=str(seo,'canonical')||siteUrl()
  return [{url:new URL('/',base).href},...rows.filter(x=>x.kind==='projects'||x.kind==='articles').map(x=>({url:new URL('/'+x.kind+'/'+str(x.data,'slug'),base).href}))]
}
