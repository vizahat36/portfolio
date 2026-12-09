type Profile={public_repos:number;followers:number;html_url:string}
export type Repo={name:string;description:string|null;html_url:string;language:string|null;updated_at:string;created_at:string;fork:boolean;stargazers_count:number}
type Event={id:string;type:string;repo:{name:string;url:string};created_at:string}
export type Pull={title:string;html_url:string;number:number;user:{login:string};merged:boolean;state:string;created_at:string}
export class GitHubError extends Error{}
async function github<T>(path:string,refresh=false):Promise<T>{
  const token=process.env.GITHUB_TOKEN
  const headers:HeadersInit={Accept:'application/vnd.github+json','User-Agent':'Vijahath-Portfolio','X-GitHub-Api-Version':'2022-11-28'}
  if(token)headers.Authorization='Bearer '+token
  const response=await fetch('https://api.github.com/'+path,{headers,signal:AbortSignal.timeout(5000),...(refresh?{cache:'no-store'}:{next:{revalidate:900}})})
  if(response.status===403||response.status===429)throw new GitHubError('GitHub’s request limit was reached. Try again later.')
  if(!response.ok)throw new GitHubError('GitHub data is temporarily unavailable.')
  return response.json()
}
export async function githubActivity(user:string,refresh=false){
  if(!/^[a-z\d](?:[a-z\d-]{0,37}[a-z\d])?$/i.test(user))throw new GitHubError('Enter a valid GitHub username.')
  const repos=async()=>{
    const first=await github<Repo[]>(`users/${user}/repos?per_page=100&sort=updated`,refresh)
    return first
  }
  const [profile,repositoryList,events]=await Promise.all([
    github<Profile>(`users/${user}`,refresh),
    repos(),
    github<Event[]>(`users/${user}/events/public?per_page=10`,refresh).catch(()=>[]),
  ])
  return {profile,repos:repositoryList,events:events.map(({id,type,repo,created_at})=>({id,type,repo:repo.name,created_at})),fetchedAt:new Date().toISOString()}
}
export async function githubPull(url:string,username:string){
  const match=url.match(/^https:\/\/github\.com\/([\w.-]+)\/([\w.-]+)\/pull\/([1-9]\d{0,8})\/?$/i)
  if(!match)throw new GitHubError('Enter a GitHub pull request URL.')
  const [,org,repo,number]=match
  const pull=await github<Pull>(`repos/${org}/${repo}/pulls/${number}`,true)
  if(pull.user.login.toLowerCase()!==username.toLowerCase())throw new GitHubError('This pull request belongs to a different author.')
  return {name:`${org}/${repo}`,repo:`https://github.com/${org}/${repo}`,number:String(pull.number),pull:pull.html_url,description:pull.title,status:pull.merged?'Merged':pull.state==='open'?'Open':'Closed',date:pull.created_at.slice(0,10)}
}
