import {serveAsset} from '@/lib/files'
export const GET=(request:Request)=>serveAsset(request,null,true)
