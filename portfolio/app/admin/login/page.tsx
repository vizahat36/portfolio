import {redirect} from 'next/navigation'
import {AuthForm} from '@/components/auth'
import {configured,owner} from '@/lib/server'
export const dynamic='force-dynamic'
export default async function Login({searchParams}:{searchParams:Promise<{recovery?:string}>}){
  if(await owner())redirect('/admin')
  return <AuthForm configured={configured} invalid={(await searchParams).recovery==='invalid'}/>
}
