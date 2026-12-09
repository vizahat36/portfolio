import {z} from 'zod'
import {serveAsset} from '@/lib/files'
import {errorResponse} from '@/lib/server'
export async function GET(request:Request,{params}:{params:Promise<{id:string}>}){
  const {id}=await params
  return z.uuid().safeParse(id).success?serveAsset(request,id):errorResponse('File unavailable.',404)
}
