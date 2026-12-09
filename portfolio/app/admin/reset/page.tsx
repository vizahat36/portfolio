import {redirect} from 'next/navigation'
import {AuthForm} from '@/components/auth'
import {owner} from '@/lib/server'
export const dynamic='force-dynamic'
export default async function Reset(){
  if(!await owner())redirect('/admin/login?recovery=invalid')
  return <AuthForm mode="reset" configured/>
}
