import {after,before,test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {PGlite} from '@electric-sql/pglite'

const db=new PGlite()
const admin='10000000-0000-4000-8000-000000000001'
const stranger='10000000-0000-4000-8000-000000000002'
const draftId='10000000-0000-4000-8000-000000000003'
const resumeAsset='10000000-0000-4000-8000-000000000004'
const altAsset='10000000-0000-4000-8000-000000000005'
const seed=JSON.parse(await readFile(new URL('../seed/content.json',import.meta.url),'utf8'))
const query=async(sql,params=[]) => (await db.query(sql,params)).rows
const publicRows=()=>query('select * from public.portfolio_public_items()')
const ownerRole=async()=>{await db.exec('set role authenticated');await query("select set_config('request.jwt.claim.sub',$1,false)",[admin])}
const root=()=>db.exec('reset role')
const live=(kind)=>seed.find(x=>x.kind===kind)
const edit=(record,action,data=record.draft,expected=null,position=10)=>query('select public.portfolio_content_change($1,$2,$3,$4,$5,$6)',[record.id,record.kind,action,JSON.stringify(data),position,expected])
const revision=async id=>(await query('select updated_at::text from public.portfolio_items where id=$1',[id]))[0]?.updated_at

before(async()=>{
  await db.exec(`
    create role anon; create role authenticated; create role service_role bypassrls;
    create schema auth; create schema storage;
    create table auth.users(id uuid primary key);
    create function auth.uid() returns uuid language sql stable as 'select nullif(current_setting(''request.jwt.claim.sub'',true),'''')::uuid';
    create table storage.buckets(id text primary key,name text,public boolean,file_size_limit integer,allowed_mime_types text[]);
  `)
  for(const file of ['202612060001_portfolio.sql','202612060002_operations.sql']){
    await db.exec(await readFile(new URL('../supabase/migrations/'+file,import.meta.url),'utf8'))
  }
  await query('insert into auth.users values ($1),($2)',[admin,stranger])
  await query('insert into public.portfolio_owner(user_id) values ($1)',[admin])
  await query("insert into public.media_assets(id,filename,mime,bytes,object_key) values ($1,'avatar.jpg','image/jpeg',180,'avatar'),($2,'resume.pdf','application/pdf',720,'resume-1'),($3,'resume-v2.pdf','application/pdf',900,'resume-2')",['30000000-0000-4000-8000-000000000001',resumeAsset,altAsset])
  await query('select public.portfolio_seed($1,$2)',[JSON.stringify(seed),resumeAsset])
})
after(()=>db.close())

test('anonymous reads published records, never the administrative tables',async()=>{
  await db.exec(`set role anon; select set_config('request.jwt.claim.sub','',false)`)
  try{
    assert.ok((await publicRows()).some(i=>i.data.slug==='focuslearn'))
    assert.ok(!(await publicRows()).some(i=>i.kind==='articles'))
    await assert.rejects(query('select * from public.portfolio_items'),{code:'42501'})
    await assert.rejects(query('select * from public.contact_messages'),{code:'42501'})
  }finally{await root()}
})
test('authenticated accounts do not acquire owner permissions automatically',async()=>{
  await db.exec('set role authenticated')
  try{
    await query("select set_config('request.jwt.claim.sub',$1,false)",[stranger])
    assert.deepEqual(await query('select * from public.portfolio_items'),[])
    await assert.rejects(edit(live('profile'),'publish'),{code:'42501'})
    await assert.rejects(query('select public.portfolio_restore($1)',['[]']),{code:'42501'})
  }finally{await root()}
})
test('draft, publish, edit, stale edit and unpublish respect revision boundaries',async()=>{
  const item={id:draftId,kind:'projects',draft:{name:'Temporary project',slug:'temporary-project'}}
  await ownerRole()
  try{
    await edit(item,'draft')
    assert.equal((await publicRows()).some(x=>x.id===draftId),false)
    const first=await revision(draftId)
    await edit(item,'publish',item.draft,first)
    assert.equal((await publicRows()).find(x=>x.id===draftId).data.name,'Temporary project')
    const updated={...item.draft,name:'Revised project'}
    await edit(item,'draft',updated,await revision(draftId))
    assert.equal((await publicRows()).find(x=>x.id===draftId).data.name,'Temporary project')
    await assert.rejects(edit(item,'publish',updated,first),{code:'40001'})
    await edit(item,'publish',updated,await revision(draftId))
    assert.equal((await publicRows()).find(x=>x.id===draftId).data.name,'Revised project')
    await edit(item,'unpublish',updated,await revision(draftId))
    assert.equal((await publicRows()).some(x=>x.id===draftId),false)
  }finally{await root()}
})
test('profile privacy, accent, section order and publication update from the database',async()=>{
  const profile=live('profile')
  const appearance=live('appearance')
  const projects=seed.find(i=>i.draft.section==='projects')
  await ownerRole()
  try{
    await edit(profile,'publish',{...profile.draft,phone:'5551234567',publicPhone:false,headline:'Updated headline'},await revision(profile.id))
    const published=(await publicRows()).find(i=>i.kind==='profile').data
    assert.equal(published.headline,'Updated headline')
    assert.equal('phone' in published,false)
    await edit(appearance,'publish',{...appearance.draft,accent:'#445566'},await revision(appearance.id))
    assert.equal((await publicRows()).find(i=>i.kind==='appearance').data.accent,'#445566')
    await edit(projects,'unpublish',projects.draft,await revision(projects.id))
    assert.ok(!(await publicRows()).some(i=>i.kind==='projects'))
    await edit(projects,'publish',projects.draft,await revision(projects.id),550)
    assert.equal((await publicRows()).find(i=>i.id===projects.id).position,550)
    await edit(profile,'publish',{...profile.draft,headline:'Updated headline',photo:'30000000-0000-4000-8000-000000000001'},await revision(profile.id))
  }finally{await root()}
})
test('active résumé changes atomically and inactive assets are private',async()=>{
  await query("insert into public.resume_versions(id,asset_id,filename) values($1,$1,'resume-v2.pdf')",[altAsset])
  await db.exec(`set role anon; select set_config('request.jwt.claim.sub','',false)`)
  try{
    assert.equal((await query("select filename from public.portfolio_asset_access(null,true)"))[0].filename,'Mohammed_Vijahath_Resume.pdf')
    assert.deepEqual(await query('select * from public.portfolio_asset_access($1,false)',[altAsset]),[])
  }finally{await root()}
  await ownerRole()
  try{
    await query("select public.portfolio_resume_change($1,'activate')",[altAsset])
    assert.equal((await query('select count(*)::int as total from public.resume_versions where active'))[0].total,1)
    assert.equal((await query('select filename from public.portfolio_asset_access(null,true)'))[0].filename,'resume-v2.pdf')
    await assert.rejects(query("select public.portfolio_resume_change($1,'delete')",[altAsset]),{code:'P0001'})
    await assert.rejects(query("select public.portfolio_asset_change($1,'delete')",['30000000-0000-4000-8000-000000000001']),{code:'P0001'})
  }finally{await root()}
})
test('seed is idempotent and backup restore rolls back on invalid links',async()=>{
  await query('select public.portfolio_seed($1,$2)',[JSON.stringify(seed),resumeAsset])
  assert.equal((await publicRows()).find(i=>i.kind==='profile').data.headline,'Updated headline')
  await ownerRole()
  try{
    const broken=structuredClone(seed)
    const profile=broken.find(x=>x.kind==='profile')
    profile.draft.photo=draftId
    await assert.rejects(query('select public.portfolio_restore($1)',[JSON.stringify(broken)]),{code:'P0001'})
    assert.equal((await publicRows()).find(i=>i.kind==='profile').data.headline,'Updated headline')
    await query('select public.portfolio_restore($1)',[JSON.stringify(seed)])
    assert.equal((await publicRows()).find(i=>i.kind==='profile').data.headline,live('profile').draft.headline)
  }finally{await root()}
})
test('inbox transitions and durable rate limiting work with restricted roles',async()=>{
  const [msg]=await query("insert into public.contact_messages(name,email,message) values ('Test Person','test@example.com','Testing persistent contact storage') returning id")
  await ownerRole()
  try{
    assert.equal((await query('select status from public.contact_messages where id=$1',[msg.id]))[0].status,'unread')
    await query("select public.portfolio_inbox_change($1,'read')",[msg.id])
    assert.equal((await query('select status from public.contact_messages where id=$1',[msg.id]))[0].status,'read')
  }finally{await root()}
  await db.exec('set role service_role')
  try{
    assert.equal((await query("select public.portfolio_rate('contact','digest',1) as accepted"))[0].accepted,true)
    assert.equal((await query("select public.portfolio_rate('contact','digest',1) as accepted"))[0].accepted,false)
  }finally{await root()}
})
