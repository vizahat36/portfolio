import type {Metadata} from 'next'
import {getPublic,siteUrl} from './server'
import {str,yes} from './schema'
type DetailKind='projects'|'articles'
export async function getDetail(kind:DetailKind,slug:string){
  return (await getPublic()).find(record=>record.kind===kind&&str(record.data,'slug')===slug)
}
export async function detailMetadata(kind:DetailKind,slug:string):Promise<Metadata>{
  const item=await getDetail(kind,slug)
  if(!item)return {robots:{index:false,follow:false}}
  const seo=(await getPublic()).find(x=>x.kind==='seo')?.data
  const data=item.data
  const canonical=new URL('/'+kind+'/'+slug,str(seo,'canonical')||siteUrl()).href
  const title=str(data,'seoTitle')||str(data,'name')
  const description=str(data,'seoDescription')||str(data,'intro')
  return {title,description,alternates:{canonical},openGraph:{title,description,url:canonical,images:str(data,'image')?[new URL('/api/media/'+str(data,'image'),canonical).href]:undefined},robots:{index:yes(seo,'indexing'),follow:yes(seo,'indexing')}}
}
