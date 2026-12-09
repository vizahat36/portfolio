import {readFile} from 'node:fs/promises'
import {join} from 'node:path'
import {anonymous,bucket,configured,errorResponse,owner,previewMode,service} from './server'

type Asset={object_key:string;mime:string;filename:string;bytes:number;alternate:string}
function fileResponse(body:BodyInit,mime:string,filename:string,download:boolean){
  return new Response(body,{headers:{
    'Content-Type':mime,'Content-Disposition':`${download?'attachment':'inline'}; filename*=UTF-8''${encodeURIComponent(filename)}`,
    'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"sandbox; default-src 'none'; frame-ancestors 'none'",
  }})
}
export async function serveAsset(request:Request,id:string|null,resume=false){
  const params=new URL(request.url).searchParams
  const download=params.has('download')
  if(previewMode&&resume){
    const filename='Mohammed_Vijahath_Resume.pdf'
    return fileResponse(new Uint8Array(await readFile(join(process.cwd(),'seed',filename))),'application/pdf',filename,download)
  }
  if(!configured)return errorResponse('File unavailable.',404)
  const identity=params.has('private')?await owner():null
  if(params.has('private')&&!identity)return errorResponse('File unavailable.',404)
  const client=identity?.client||anonymous()
  const {data,error}=await client.rpc('portfolio_asset_access',{p_id:id,p_resume:resume})
  const asset=(data as Asset[]|null)?.[0]
  if(error||!asset)return errorResponse('File unavailable.',404)
  const result=await service().storage.from(bucket).download(asset.object_key)
  if(!result.data)return errorResponse('File unavailable.',404)
  return fileResponse(result.data,asset.mime,asset.filename,download)
}
export function sniff(bytes:Uint8Array){
  const head=Buffer.from(bytes.slice(0,16))
  if(head.subarray(0,5).toString()==='%PDF-')return 'application/pdf'
  if(head.subarray(0,3).equals(Buffer.from([255,216,255])))return 'image/jpeg'
  if(head.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])))return 'image/png'
  if(head.subarray(0,4).toString()==='RIFF'&&head.subarray(8,12).toString()==='WEBP')return 'image/webp'
  return null
}
