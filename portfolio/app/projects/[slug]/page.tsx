import Link from 'next/link'
import {notFound} from 'next/navigation'
import {ProjectDetail} from '@/components/portfolio'
import {getDetail,detailMetadata} from '@/lib/detail'
import {ThemeButton} from '@/components/interactions'
import {getPublic} from '@/lib/server'
import {str} from '@/lib/schema'
import type {CSSProperties} from 'react'
export const dynamic='force-dynamic'
type Props={params:Promise<{slug:string}>}
export async function generateMetadata({params}:Props){return detailMetadata('projects',(await params).slug)}
export default async function Detail({params}:Props){
  const item=await getDetail('projects',(await params).slug)
  if(!item)notFound()
  const settings=(await getPublic()).find(x=>x.kind==='appearance')?.data
  return <main className="site detail-page" data-theme={str(settings,'theme')||'dark'} style={{'--accent':str(settings,'accent')||'#bbef80'} as CSSProperties}><div className="detail-nav"><Link href="/#projects">Back to portfolio</Link><ThemeButton/></div><ProjectDetail data={item.data}/></main>
}
