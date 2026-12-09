import type {Metadata} from 'next'
import {headers} from 'next/headers'
import type {ReactNode} from 'react'
import '@fontsource-variable/manrope'
import '@fontsource-variable/space-grotesk'
import './styles.css'
import {getPublic,previewMode} from '@/lib/server'
import {str,yes} from '@/lib/schema'

export async function generateMetadata():Promise<Metadata>{
  await headers()
  const content=await getPublic().catch(()=>[])
  const seo=content.find(i=>i.kind==='seo')?.data
  const settings=content.find(i=>i.kind==='appearance')?.data
  const description=str(seo,'seoDescription')
  const title=str(seo,'name')||'Developer portfolio'
  const canonical=str(seo,'canonical')
  return {title:{default:title,template:'%s | '+(str(settings,'name')||'Portfolio')},description,
    alternates:canonical?{canonical}:undefined,
    openGraph:{title:str(seo,'ogTitle')||title,description:str(seo,'ogDescription')||description,
      images:str(seo,'image')&&canonical?[new URL('/api/media/'+str(seo,'image'),canonical).href]:undefined},
    robots:{index:!previewMode&&yes(seo,'indexing'),follow:!previewMode&&yes(seo,'indexing')},
    icons:{icon:str(settings,'favicon')?'/api/media/'+str(settings,'favicon'):'/brand.svg'},
  }
}
export default function Layout({children}:{children:ReactNode}){
  return <html lang="en" suppressHydrationWarning><head><script dangerouslySetInnerHTML={{__html:"try{const t=localStorage.getItem('viz-theme');if(t==='dark'||t==='light')document.documentElement.dataset.theme=t}catch{}"}}/></head><body>{children}</body></html>
}
