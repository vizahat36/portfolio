import {Award,BriefcaseBusiness,CodeXml,Database,FileText,Folder,GitPullRequest,GitBranch,GraduationCap,Layers,Link,ContactRound,Menu,Palette,Search,Server,Terminal,User} from 'lucide-react'
const icons={award:Award,briefcase:BriefcaseBusiness,code:CodeXml,database:Database,file:FileText,folder:Folder,git:GitPullRequest,github:GitBranch,graduation:GraduationCap,layers:Layers,link:Link,linkedin:ContactRound,menu:Menu,palette:Palette,search:Search,server:Server,terminal:Terminal,user:User}
export const iconFor=(key:string)=>icons[key as keyof typeof icons]||Layers
