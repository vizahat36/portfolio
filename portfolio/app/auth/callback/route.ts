import {NextResponse} from 'next/server'
import {configured,session,siteUrl} from '@/lib/server'
export async function GET(request:Request){
  const code=new URL(request.url).searchParams.get('code')
  if(configured&&code){
    const client=await session()
    if(!(await client.auth.exchangeCodeForSession(code)).error){
      return NextResponse.redirect(siteUrl()+'/admin/reset')
    }
  }
  return NextResponse.redirect(siteUrl()+'/admin/login?recovery=invalid')
}
