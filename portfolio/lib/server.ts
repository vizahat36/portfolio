import {createHmac} from 'node:crypto'
import {cache} from 'react'
import {cookies} from 'next/headers'
import {createServerClient} from '@supabase/ssr'
import {createClient} from '@supabase/supabase-js'
import seed from '@/seed/content.json'
import {isKind, dataSchema, type Content, type PublicItem} from './schema'

const url=process.env.NEXT_PUBLIC_SUPABASE_URL
const key=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
export const configured=Boolean(url&&key)
export const previewMode=process.env.PORTFOLIO_PREVIEW==='1'&&!configured&&process.env.VERCEL_ENV!=='production'
export const bucket='portfolio-private'
const options={auth:{persistSession:false,autoRefreshToken:false}}
export const anonymous=()=>createClient(url!,key!,options)
export const service=()=>createClient(url!,process.env.SUPABASE_SECRET_KEY!,options)
export const siteUrl=()=>process.env.SITE_URL?.replace(/\/$/,'')||'http://localhost:3000'
export async function session(){
  const jar=await cookies()
  return createServerClient(url!,key!,{
    cookieOptions:{httpOnly:true,secure:new URL(siteUrl()).protocol==='https:',sameSite:'lax',path:'/'},
    cookies:{getAll:()=>jar.getAll(),setAll:values=>{
      try {for(const {name,value,options} of values)jar.set(name,value,options)} catch { /* Request proxy refreshes cookies during page rendering. */ }
    }},
  })
}
export const owner=cache(async()=>{
  if(!configured)return null
  const client=await session()
  const {data:{user}}=await client.auth.getUser()
  if(!user)return null
  const {data}=await client.rpc('is_portfolio_owner')
  return data===true?{client,user}:null
})
export const getPublic=cache(async():Promise<PublicItem[]>=>{
  if(previewMode)return seed.flatMap(item=>item.published&&isKind(item.kind)?[{id:item.id,kind:item.kind,data:dataSchema(item.kind).parse(item.published) as Content,position:item.published_position!}]:[])
  if(!configured)return []
  const {data,error}=await anonymous().rpc('portfolio_public_items')
  if(error)throw new Error('Portfolio data is temporarily unavailable.')
  return data as PublicItem[]
})
export function allowedOrigin(request:Request){
  const origin=request.headers.get('origin')
  return origin!==null&&origin===new URL(siteUrl()).origin
}
export const errorResponse=(message:string,status=400)=>Response.json({error:message},{status,headers:{'Cache-Control':'private, no-store'}})
export function fileName(value:string){
  return value.normalize('NFKD').replace(/[^a-zA-Z0-9_.-]/g,'_').replace(/^[^a-zA-Z0-9]+/,'').slice(0,145)||'file'
}
export async function limit(request:Request,bucket:string,cap:number,identity?:string){
  const secret=process.env.CONTACT_HASH_SECRET
  if(!secret||secret.length<32)throw new Error('Rate limiter is not configured.')
  const ip=process.env.VERCEL?request.headers.get('x-vercel-forwarded-for')?.split(',')[0]?.trim():'local'
  const hash=createHmac('sha256',secret).update(identity||ip||'unknown').digest('hex')
  const {data,error}=await service().rpc('portfolio_rate',{p_bucket:bucket,p_hash:hash,p_cap:cap})
  if(error)throw new Error('Rate limiter is temporarily unavailable.')
  return data===true
}
