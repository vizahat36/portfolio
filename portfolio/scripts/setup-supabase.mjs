import {spawnSync} from 'node:child_process'
import {randomBytes} from 'node:crypto'
import {readFile, writeFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {parseArgs, parseEnv} from 'node:util'
import {createClient} from '@supabase/supabase-js'

const root = fileURLToPath(new URL('../', import.meta.url))
const envFile = new URL('../.env.local', import.meta.url)
const exampleFile = new URL('../.env.example', import.meta.url)
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

async function configureLocalEnv() {
  let contents
  try {
    contents = await readFile(envFile, 'utf8')
  } catch (error) {
    if (error.code !== 'ENOENT') throw new Error('Could not read .env.local.')
    contents = await readFile(exampleFile, 'utf8')
    contents = contents.replace(/^CONTACT_HASH_SECRET=.*$/m, 'CONTACT_HASH_SECRET=' + randomBytes(32).toString('hex'))
    await writeFile(envFile, contents, {flag:'wx', mode:0o600})
    console.log('Created .env.local and generated CONTACT_HASH_SECRET.')
  }
  const values = parseEnv(contents)
  if (!(values.CONTACT_HASH_SECRET || '').length) {
    const generated = 'CONTACT_HASH_SECRET=' + randomBytes(32).toString('hex')
    const lastAssignment = [...contents.matchAll(/^\s*(?:export\s+)?CONTACT_HASH_SECRET\s*=.*$/gm)].at(-1)
    const lines = lastAssignment
      ? contents.slice(0,lastAssignment.index) + '\n' + generated + contents.slice(lastAssignment.index + lastAssignment[0].length)
      : contents.trimEnd() + '\n' + generated + '\n'
    await writeFile(envFile, lines, {mode:0o600})
    console.log('Generated the missing CONTACT_HASH_SECRET in .env.local.')
    return parseEnv(lines)
  }
  if (values.CONTACT_HASH_SECRET.length < 32) throw new Error('CONTACT_HASH_SECRET in .env.local must contain at least 32 characters.')
  return values
}

function checkResult(result, message) {
  if (result.error) throw new Error(message)
  return result.data
}

async function main() {
  const {values:flags} = parseArgs({options:{owner:{type:'string'}, help:{type:'boolean'}}})
  if (flags.help) {
    console.log('Usage: npm run setup:supabase -- [--owner AUTH_USER_UUID]')
    console.log('Creates local settings and, once credentials are present, verifies Supabase and loads the initial portfolio.')
    return
  }
  if (flags.owner && !uuid.test(flags.owner)) throw new Error('Pass the Auth user UUID with --owner.')
  const local = await configureLocalEnv()
  const keys = ['NEXT_PUBLIC_SUPABASE_URL','NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY','SUPABASE_SECRET_KEY']
  const missing = keys.filter(key => !local[key]?.trim())
  if (missing.length) throw new Error('Fill in these values in .env.local, then rerun this command: '+missing.join(', ')+'.')
  if (local.PORTFOLIO_PREVIEW === '1') throw new Error('Remove PORTFOLIO_PREVIEW=1 from .env.local to use the real Supabase project.')
  const [url, publishableKey, secretKey] = keys.map(key => local[key].trim())
  if (publishableKey === secretKey || publishableKey.startsWith('sb_secret_')) throw new Error('Set the publishable and server-only keys in their corresponding fields.')
  let endpoint
  try { endpoint = new URL(url) } catch {}
  if (!endpoint || (endpoint.protocol !== 'https:' && !['localhost','127.0.0.1'].includes(endpoint.hostname)) || endpoint.username || endpoint.password) {
    throw new Error('Use the HTTPS Project URL from the Supabase dashboard.')
  }
  const options = {auth:{persistSession:false,autoRefreshToken:false}}
  const admin = createClient(url, secretKey, options)
  const visitor = createClient(url, publishableKey, options)
  const ownerQuery = () => admin.from('portfolio_owner').select('user_id').eq('singleton',true).maybeSingle()
  const existing = checkResult(await ownerQuery(),'Could not read the owner table. Check the project URL and secret key, and apply the portfolio schema migration.')
  checkResult(await admin.from('portfolio_seed_history').select('key').limit(1),'Could not read the seed history table. Apply the operations migration.')
  checkResult(await visitor.rpc('portfolio_public_items'),'The published-content API is unavailable. Check the publishable key and migrations.')
  const bucket = checkResult(await admin.storage.getBucket('portfolio-private'),'The portfolio storage bucket is unavailable. Check the migrations and secret key.')
  if (bucket.public) throw new Error('Set the portfolio-private bucket to Private before continuing.')
  const requestedOwner = flags.owner?.toLowerCase()
  if (existing && requestedOwner && existing.user_id !== requestedOwner) {
    throw new Error('Another administrator already owns this portfolio. Keep that owner or review the ownership change in Supabase.')
  }
  const owner = existing?.user_id || requestedOwner
  if (!owner) throw new Error('Create and confirm an Auth user in Supabase, then rerun with --owner followed by its user UUID.')
  const auth = checkResult(await admin.auth.admin.getUserById(owner),'Could not verify the administrator Auth account. Check the user UUID and server secret key.')
  if (!auth.user?.email_confirmed_at) throw new Error('Confirm the administrator email in Supabase before continuing.')
  if (!existing) {
    checkResult(await admin.from('portfolio_owner').upsert({singleton:true,user_id:owner},{onConflict:'singleton',ignoreDuplicates:true}),'Could not register the portfolio owner.')
    const stored = checkResult(await ownerQuery(),'Could not verify the registered owner.')
    if (stored?.user_id !== owner) throw new Error('Another owner was registered while this command was running.')
  }
  console.log('Verified the migrations, private storage, and confirmed administrator.')
  const seed = spawnSync(process.execPath,['scripts/seed.mjs'],{
    cwd:root,
    env:{...process.env,NEXT_PUBLIC_SUPABASE_URL:url,SUPABASE_SECRET_KEY:secretKey},
    encoding:'utf8',
  })
  if (seed.status !== 0) throw new Error('Could not seed the portfolio. Check the Supabase database and Storage logs, then rerun setup.')
  const records = checkResult(await visitor.rpc('portfolio_public_items'),'The seed ran, but the published-content API could not be verified.')
  console.log(`Setup complete. Supabase returned ${records.length} published portfolio entries.`)
  console.log('Run npm run dev and open http://localhost:3000/admin/login to sign in.')
}

main().catch(error => {
  console.error(error.message)
  process.exitCode = 1
})
