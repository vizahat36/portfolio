import { createClient } from '@supabase/supabase-js'
import {readFile} from 'node:fs/promises'

const {NEXT_PUBLIC_SUPABASE_URL:url,SUPABASE_SECRET_KEY:key}=process.env
if(!url||!key)throw new Error('Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY in .env.local.')
const client=createClient(url,key,{auth:{persistSession:false}})
const ensure=({data,error})=>{if(error)throw new Error(error.message);return data}
if(ensure(await client.from('portfolio_seed_history').select('key').eq('key','initial-v1').maybeSingle())){console.log('Initial seed already applied. No changes made.');process.exit(0)}
const source=path=>new URL('../seed/'+path,import.meta.url)
const items=JSON.parse(await readFile(source('content.json'),'utf8'))
const assets=[
  {id:'30000000-0000-4000-8000-000000000002',filename:'Mohammed_Vijahath_Resume.pdf',mime:'application/pdf',alternate:''},
]
for(const a of assets){
  if(ensure(await client.from('media_assets').select('id').eq('id',a.id).maybeSingle())) continue
  const file=await readFile(source(a.filename))
  const object_key='seed/'+a.filename
  const upload=await client.storage.from('portfolio-private').upload(object_key,file,{contentType:a.mime,upsert:false})
  if(upload.error&&!/exist|duplicate/i.test(upload.error.message))throw upload.error
  ensure(await client.from('media_assets').upsert({...a,object_key,bytes:file.length},{onConflict:'id',ignoreDuplicates:true}))
}
ensure(await client.rpc('portfolio_seed',{p_items:items,p_resume:'30000000-0000-4000-8000-000000000002'}))
console.log('Initial portfolio content seeded. Existing rows were preserved.')
