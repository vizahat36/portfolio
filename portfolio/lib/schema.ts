import {z} from 'zod'

export const modules = {
  profile:{label:'Profile', icon:'user', fields:'name headline intro about location email phone publicPhone availability open photo objective',single:true},
  experience:{label:'Experience',icon:'briefcase',fields:'name title employment location start end current description responsibilities bullets stack website logo'},
  projects:{label:'Projects',icon:'layers',fields:'name slug category intro description problem features architecture stack image images repo demo status featured date seoTitle seoDescription'},
  categories:{label:'Skill categories',icon:'folder',fields:'name description icon'},
  skills:{label:'Skills',icon:'code',fields:'name skillCategory icon image'},
  education:{label:'Education',icon:'graduation',fields:'name title specialization start end score logo description'},
  achievements:{label:'Achievements',icon:'award',fields:'name issuer date description credential image certificate'},
  contributions:{label:'Open source',icon:'git',fields:'name description repo pull number date status stack featured'},
  repositories:{label:'GitHub',icon:'github',fields:'name description repo stack status featured date'},
  articles:{label:'Articles',icon:'file',fields:'name slug articleCategory intro description image tags seoTitle seoDescription'},
  articleCategories:{label:'Article categories',icon:'folder',fields:'name description'},
  socials:{label:'Social links',icon:'link',fields:'name website icon'},
  sections:{label:'Navigation & sections',icon:'menu',fields:'name section nav description'},
  appearance:{label:'Appearance & settings',icon:'palette',fields:'name accent theme background logo favicon footer copyright resumeEnabled contactEnabled blogEnabled githubEnabled githubUser maintenance',single:true},
  seo:{label:'SEO',icon:'search',fields:'name seoDescription ogTitle ogDescription image canonical indexing',single:true},
} as const

export type Kind = keyof typeof modules
export const kinds = Object.keys(modules) as Kind[]
export const singleton = (kind: Kind) => 'single' in modules[kind]
export const isKind = (value: string): value is Kind => Object.hasOwn(modules,value)

const url=z.string().max(500).refine(value=>{if(!value)return true;try{return new URL(value).protocol==='https:'}catch{return false}},'Enter an HTTPS URL')
const uuid=z.uuid()
const string=z.string().trim().max(180)
const text=z.string().trim().max(18000)
const list=z.array(z.string().trim().min(1).max(500)).max(35)
const media=z.string().refine(v=>!v||uuid.safeParse(v).success,'Choose an uploaded file')
const date=z.string().refine(v=>!v||/^\d{4}(-\d{2}(-\d{2})?)?$/.test(v),'Use YYYY, YYYY-MM, or YYYY-MM-DD')
export const sectionKeys=['projects','experience','about','skills','contributions','github','education','blog','contact'] as const
export const choices:Record<string,readonly string[]>={theme:['dark','light'],background:['grid','plain'],section:sectionKeys}
export const mediaFields=['photo','logo','favicon','image','certificate','images']
export const booleanFields=['publicPhone','open','current','featured','resumeEnabled','contactEnabled','blogEnabled','githubEnabled','maintenance','indexing']
export const listFields=['bullets','responsibilities','stack','features','tags']
export const longFields=['intro','description','about','objective','problem','architecture','footer','seoDescription','ogDescription']
const special: Record<string,z.ZodType> = {
  slug:z.string().max(100).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  email:z.union([z.literal(''), z.email().max(254)]),
  accent:z.string().regex(/^#[0-9a-f]{6}$/i,'Use a six-digit hex color'),
  theme:z.enum(['dark','light']),background:z.enum(['grid','plain']),
  section:z.enum(sectionKeys),
  githubUser:z.string().max(39).regex(/^([a-zA-Z0-9](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?)?$/),
  skillCategory:uuid,articleCategory:z.union([z.literal(''),uuid]),
  images:z.array(uuid).max(20),
  number:z.string().regex(/^(|[1-9][0-9]{0,8})$/),
}
for(const key of ['website','repo','demo','pull','credential','canonical'])special[key]=url
for(const key of ['start','end','date'])special[key]=date
for(const key of mediaFields.filter(key=>key!=='images'))special[key]=media
for(const key of booleanFields)special[key]=z.boolean()
for(const key of listFields)special[key]=list
for(const key of longFields)special[key]=text

export type Value = string | boolean | string[]
export type Content = Record<string,Value>
export const dataSchema=(kind:Kind)=>z.object(Object.fromEntries(modules[kind].fields.split(' ').map(key=>[key,key==='name'?string.min(1):['slug','section','skillCategory'].includes(key)?special[key]:(special[key]??string).optional()]))).strict()

export const positionSchema=z.number().int().min(0).max(10000)
export const changeSchema=z.object({id:uuid,kind:z.enum(kinds),intent:z.enum(['draft','publish','unpublish','delete']),data:z.record(z.string(),z.unknown()).optional(),position:positionSchema.default(0),expected:z.string().nullable().default(null)})
export const messageSchema=z.object({name:z.string().trim().min(2).max(100),email:z.email().max(254),message:z.string().trim().min(10).max(4000),website:z.string().max(200).optional()}).strict()
export const backupSchema=z.object({version:z.literal(1),items:z.array(z.object({id:uuid,kind:z.enum(kinds),draft:z.record(z.string(),z.unknown()),published:z.record(z.string(),z.unknown()).nullable(),draft_position:positionSchema,published_position:positionSchema.nullable()})).max(500)}).strict()
export type Item={id:string;kind:Kind;draft:Content;published:Content|null;draft_position:number;published_position:number|null;updated_at:string}
export type PublicItem={kind:Kind;id:string;data:Content;position:number}
export type Media={id:string;filename:string;alternate:string;mime:string;bytes:number;created_at:string}
export type Resume={id:string;asset_id:string;filename:string;active:boolean;created_at:string;version:number}
export type Message={id:string;name:string;email:string;message:string;status:'unread'|'read'|'archived';created_at:string}
export type Audit={id:number;action:string;target:string;created_at:string}
export const str=(obj:Content|undefined,key:string)=>typeof obj?.[key]==='string'?obj[key] as string:''
export const arr=(obj:Content|undefined,key:string)=>Array.isArray(obj?.[key])?obj[key] as string[]:[]
export const yes=(obj:Content|undefined,key:string)=>obj?.[key]===true
