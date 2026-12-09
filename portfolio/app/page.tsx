import {Portfolio} from '@/components/portfolio'
import {getPublic} from '@/lib/server'
export const dynamic='force-dynamic'
export default async function Home(){return <Portfolio items={await getPublic()}/>}
