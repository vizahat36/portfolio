import {z} from 'zod'
import {allowedOrigin,configured,errorResponse,limit,session,siteUrl} from '@/lib/server'

const body=z.object({action:z.enum(['login','request','reset','logout']),email:z.email().max(254).optional(),password:z.string().max(128).optional()})
export async function POST(request:Request){
  if(!allowedOrigin(request))return errorResponse('Invalid request origin.',403)
  if(!configured)return errorResponse('Connect Supabase to enable administration.',503)
  const parsed=body.safeParse(await request.json().catch(()=>null))
  if(!parsed.success)return errorResponse('Check the submitted fields.')
  const {action,email,password}=parsed.data
  try{
    const client=await session()
    if(action==='logout'){
      await client.auth.signOut()
      return Response.json({ok:true})
    }
    if(!(await limit(request,'auth',35)))return errorResponse('Too many attempts. Try again later.',429)
    if(action==='request'&&email){
      if(await limit(request,'reset-email',3,email.toLowerCase())){
        await client.auth.resetPasswordForEmail(email,{redirectTo:siteUrl()+'/auth/callback'})
      }
      return Response.json({ok:true})
    }
    if(action==='login'&&email&&password){
      if(!(await limit(request,'login-email',8,email.toLowerCase())))return errorResponse('Too many attempts. Try again later.',429)
      const {error}=await client.auth.signInWithPassword({email,password})
      if(!error){
        const {data}=await client.rpc('is_portfolio_owner')
        if(data===true)return Response.json({ok:true})
        await client.auth.signOut()
      }
      return errorResponse('Invalid administrator credentials.',401)
    }
    if(action==='reset'&&password&&password.length>=12){
      const {data:{user}}=await client.auth.getUser()
      const {data}=await client.rpc('is_portfolio_owner')
      if(!user||data!==true)return errorResponse('A valid administrator session is required.',401)
      const {error}=await client.auth.updateUser({password})
      if(error)return errorResponse('The password could not be changed.')
      await client.auth.signOut({scope:'global'})
      return Response.json({ok:true})
    }
    return errorResponse('Check the submitted fields. New passwords need at least 12 characters.')
  }catch{return errorResponse('Authentication is temporarily unavailable.',503)}
}
