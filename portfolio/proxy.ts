import {createServerClient} from '@supabase/ssr'
import {type NextRequest,NextResponse} from 'next/server'

export async function proxy(request:NextRequest){
  let response=NextResponse.next({request})
  const url=process.env.NEXT_PUBLIC_SUPABASE_URL
  const key=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  if(!url||!key)return response
  const client=createServerClient(url,key,{
    cookieOptions:{httpOnly:true,secure:process.env.SITE_URL?.startsWith('https://'),sameSite:'lax',path:'/'},
    cookies:{ getAll:()=>request.cookies.getAll(),setAll:values=>{
      for(const {name,value} of values)request.cookies.set(name,value)
      response=NextResponse.next({request})
      for(const {name,value,options} of values)response.cookies.set(name,value,options)
    }},
  })
  if(request.cookies.getAll().some(c=>/^sb-.+-auth-token(?:\.\d+)?$/.test(c.name)))await client.auth.getUser()
  response.headers.set('Cache-Control','private, no-store')
  return response
}
export const config={matcher:['/admin/:path*']}
