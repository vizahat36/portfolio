import {randomUUID} from 'node:crypto'
import {z} from 'zod'
import {allowedOrigin,bucket,errorResponse,fileName,owner,service} from '@/lib/server'
import {backupSchema,changeSchema,dataSchema} from '@/lib/schema'
import {sniff} from '@/lib/files'
import {githubActivity,githubPull,GitHubError} from '@/lib/github'

const action=z.object({op:z.string(),id:z.uuid().optional(),intent:z.string().optional(),value:z.string().max(500).optional()})
const friendly=(error:{code?:string;message:string})=>{
  if(error.code==='23505')return errorResponse('A record with that slug, section, or settings type already exists.',409)
  if(error.code==='23503')return errorResponse('This file is still linked to a resume version.',409)
  if(error.code==='40001')return errorResponse('This record changed elsewhere. Reload and try again.',409)
  if(error.code==='P0001')return errorResponse(error.message,409)
  return errorResponse('The change could not be saved.',500)
}
export async function POST(req:Request){
  if(!allowedOrigin(req))return errorResponse('Invalid request origin.',403)
  const identity=await owner()
  if(!identity)return errorResponse('Administrator authorization required.',401)
  const {client,user}=identity
  const done=(extra:Record<string,unknown>={})=>Response.json({ok:true,...extra})
  try{
    if(req.headers.get('content-type')?.startsWith('multipart/form-data')){
      const form=await req.formData()
      const file=form.get('file')
      const resume=form.get('resume')==='1'
      const replace=z.uuid().safeParse(form.get('replace'))
      const alt=String(form.get('alt')||'').slice(0,250)
      if(!(file instanceof File)||!file.size||file.size>4_000_000)return errorResponse('Choose a file smaller than 4 MB.')
      const bytes=new Uint8Array(await file.arrayBuffer())
      const mime=sniff(bytes)
      if(!mime||file.type!==mime||(resume&&mime!=='application/pdf'))return errorResponse('Choose a valid JPEG, PNG, WebP, or PDF. Resumes must be PDFs.')
      const filename=resume?fileName(file.name.replace(/\.pdf$/i,'')).slice(0,100)+'.pdf':fileName(file.name)
      const id=replace.success?replace.data:randomUUID()
      const storage=service()
      const objectKey=id+'/'+randomUUID()
      const upload=await storage.storage.from(bucket).upload(objectKey,bytes,{contentType:mime,upsert:false})
      if(upload.error)return errorResponse('File upload failed.',502)
      const result=replace.success
        ?await storage.rpc('portfolio_replace_asset',{p_id:id,p_mime:mime,p_bytes:bytes.length,p_object:objectKey,p_actor:user.id})
        :await storage.rpc('portfolio_register_asset',{p_id:id,p_filename:filename,p_alternate:alt,p_mime:mime,p_bytes:bytes.length,p_object:objectKey,p_resume:resume,p_actor:user.id})
      if(result.error){
        await storage.storage.from(bucket).remove([objectKey])
        return friendly(result.error)
      }
      if(typeof result.data==='string'){
        const removal=await storage.storage.from(bucket).remove([result.data])
        if(removal.error)return done({id,warning:'Replacement saved. The old private object needs storage cleanup.'})
      }
      return done({id})
    }
    const payload=await req.json()
    const parsed=action.safeParse(payload)
    if(!parsed.success)return errorResponse('Invalid request.')
    const {op,id,intent,value}=parsed.data
    if(op==='content'){
      const edit=changeSchema.safeParse(payload)
      if(!edit.success)return errorResponse('Invalid content record.')
      const input=edit.data
      const fields=dataSchema(input.kind).safeParse(input.data)
      if(['draft','publish'].includes(input.intent)&&!fields.success)return errorResponse('Check the content fields. '+fields.error.issues.map(i=>i.path.join('.')+' '+i.message).join(' '))
      if(input.expected&&!Number.isFinite(Date.parse(input.expected)))return errorResponse('Invalid record revision.')
      const result=await client.rpc('portfolio_content_change',{p_id:input.id,p_kind:input.kind,p_intent:input.intent,p_data:fields.success?fields.data:null,p_position:input.position,p_expected:input.expected})
      return result.error?friendly(result.error):done()
    }
    if(op==='restore'&&['preview','apply'].includes(intent||'')){
      const b=backupSchema.safeParse(payload.backup)
      if(!b.success)return errorResponse('Invalid backup format or more than 500 records.')
      const invalid=b.data.items.find(i=>!dataSchema(i.kind).safeParse(i.draft).success||(i.published!==null&&!dataSchema(i.kind).safeParse(i.published).success)||(i.published===null)!==(i.published_position===null))
      if(invalid||new Set(b.data.items.map(i=>i.id)).size!==b.data.items.length)return errorResponse('Invalid content or duplicate IDs in backup.')
      const {data,error}=await client.from('portfolio_items').select('id')
      if(error)return friendly(error)
      const incoming=new Set(b.data.items.map(x=>x.id))
      const existing=new Set(data.map(x=>x.id))
      const diff={added:b.data.items.filter(x=>!existing.has(x.id)).length,replaced:b.data.items.filter(x=>existing.has(x.id)).length,removed:data.filter(x=>!incoming.has(x.id)).length}
      if(intent==='preview')return done({diff})
      const outcome=await client.rpc('portfolio_restore',{p_items:b.data.items})
      return outcome.error?friendly(outcome.error):done({diff})
    }
    if(op==='github'){
      const {data}=await client.from('portfolio_items').select('draft').eq('kind','appearance').maybeSingle()
      const username=String(data?.draft?.githubUser||'')
      if(intent==='pull'&&value)return done({pull:await githubPull(value,username)})
      if(intent==='refresh')return done({activity:await githubActivity(username,true)})
    }
    if(!id||!intent)return errorResponse('An entry and action are required.')
    if(op==='inbox'&&['unread','read','archived','delete'].includes(intent)){
      const {error}=await client.rpc('portfolio_inbox_change',{p_id:id,p_intent:intent})
      return error?friendly(error):done()
    }
    if(op==='resume'&&['activate','rename','delete'].includes(intent)){
      if(intent==='rename'&&!/^[A-Za-z0-9][A-Za-z0-9_.-]{0,100}\.pdf$/.test(value||''))return errorResponse('Use a filename ending in .pdf with letters, numbers, dots, underscores, or dashes.')
      const {error}=await client.rpc('portfolio_resume_change',{p_id:id,p_intent:intent,p_filename:value||''})
      return error?friendly(error):done()
    }
    if(op==='media'&&['delete','alt'].includes(intent)){
      const {data,error}=await client.rpc('portfolio_asset_change',{p_id:id,p_intent:intent,p_text:(value||'').slice(0,250)})
      if(error)return friendly(error)
      if(typeof data==='string'){
        const {error}=await service().storage.from(bucket).remove([data])
        if(error)return done({warning:'The file is inaccessible. Its private storage object needs cleanup.'})
      }
      return done()
    }
    return errorResponse('Unknown operation.')
  }catch(error){
    return error instanceof GitHubError?errorResponse(error.message,502):errorResponse('The request could not be processed.',500)
  }
}
