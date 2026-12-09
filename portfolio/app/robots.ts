import type {MetadataRoute} from 'next'
import {getPublic,previewMode,siteUrl} from '@/lib/server'
import {str,yes} from '@/lib/schema'
export const dynamic='force-dynamic'
export default async function robots():Promise<MetadataRoute.Robots>{
  const seo=(await getPublic().catch(()=>[])).find(x=>x.kind==='seo')?.data
  if(previewMode||!yes(seo,'indexing'))return {rules:{userAgent:'*',disallow:'/'}}
  return {rules:{userAgent:'*',allow:'/',disallow:['/admin','/api','/auth']},sitemap:new URL('/sitemap.xml',str(seo,'canonical')||siteUrl()).href}
}
