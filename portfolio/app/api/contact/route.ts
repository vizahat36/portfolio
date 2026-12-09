import {allowedOrigin,configured,errorResponse,getPublic,limit,service} from '@/lib/server'
import {messageSchema,yes} from '@/lib/schema'
export async function POST(request:Request){
  if(!allowedOrigin(request))return errorResponse('Invalid request origin.',403)
  if(!configured)return errorResponse('The contact form is unavailable in preview. Please use the email link.',503)
  const body=messageSchema.safeParse(await request.json().catch(()=>null))
  if(!body.success)return errorResponse('Enter a valid name, email, and message of at least 10 characters.')
  if(body.data.website)return errorResponse('Invalid submission.')
  try{
    const live=await getPublic()
    if(!yes(live.find(x=>x.kind==='appearance')?.data,'contactEnabled')||!live.some(x=>x.kind==='sections'&&x.data.section==='contact'))return errorResponse('Contact form is unavailable.',404)
    if(!(await limit(request,'contact-ip',5))||!(await limit(request,'contact-email',3,body.data.email.toLowerCase())))return errorResponse('Too many messages. Try again later.',429)
    const {name,email,message}=body.data
    const {error}=await service().from('contact_messages').insert({name,email,message})
    if(error)throw error
    return Response.json({ok:true},{status:201})
  }catch{return errorResponse('Your message could not be saved. Please try again or use email.',503)}
}
