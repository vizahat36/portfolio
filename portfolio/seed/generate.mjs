import {writeFileSync} from 'node:fs'
const items=[]
const id=()=>`20000000-0000-4000-8000-${String(items.length+1).padStart(12,'0')}`
function add(kind,data,position=items.length*10,publish=true){
  const item={id:id(),kind,draft:data,published:publish?data:null,draft_position:position,published_position:publish?position:null}
  items.push(item)
  return item.id
}
add('profile',{name:'Mohammed Vijahath',headline:'Software Development Engineer · Backend Developer',intro:'I build backend systems that are reliable in production, from payment dispute workflows and audit logging to invoicing and workload analytics.',about:'I’m a Bengaluru-based software engineer and an AI & ML graduate from UVCE. At STAN and Meeraq, I worked across API design, database performance, and production workflows. I enjoy tracing problems through the whole system and turning the findings into simpler, more dependable software.',location:'Bengaluru, India',email:'mohammedvijahath@gmail.com',availability:'Available immediately',open:true,objective:'I’m looking for software engineering and backend roles where I can build and operate reliable services.'})
add('appearance',{name:'Mohammed Vijahath',accent:'#bbef80',theme:'dark',background:'grid',footer:'Software engineer based in Bengaluru, India.',resumeEnabled:true,contactEnabled:true,blogEnabled:false,githubEnabled:true,githubUser:'vizahat36',maintenance:false})
add('seo',{name:'Mohammed Vijahath | Backend Software Engineer',seoDescription:'Mohammed Vijahath is a Bengaluru-based software engineer with backend development experience at STAN and Meeraq. Explore projects, experience, and open-source work.',indexing:true})
for(const [key,name,nav,description] of [
 ['projects','Selected projects','Projects','Case studies in backend APIs, workflow automation, and applied AI.'],
 ['experience','Professional experience','Experience','Go and Django engineering across payments, invoicing, analytics, and operational tooling.'],
 ['about','About me','About',''],['skills','Technical toolkit','Skills',''],
 ['contributions','Open source','Open source','Selected contributions to Java and Spring Boot repositories.'],
 ['github','GitHub activity','GitHub','Public repositories and recent activity.'],
 ['education','Education & achievements','Education',''],
 ['blog','Technical articles','Articles',''],['contact','Let’s get in touch','Contact','Open to backend and software engineering roles.'],
])add('sections',{name,section:key,nav,description},undefined,key!=='blog')
for(const [name,website,icon] of [
 ['GitHub','https://github.com/vizahat36','github'],
 ['LinkedIn','https://www.linkedin.com/in/mohammed-vijahath/','linkedin'],
 ['LeetCode','https://leetcode.com/u/MOHAMMED_VIJAHATH/','code'],
])add('socials',{name,website,icon})

add('experience',{name:'Meeraq · InMuto Consulting',title:'Software Development Engineer Intern',employment:'Internship',location:'Bengaluru, India',start:'2026-09',end:'2026-11',description:'Built Django and MySQL workflows for finance, project operations, and coaching teams.',bullets:[
 'Built proforma invoicing APIs for the full invoice lifecycle, with automatic numbering, multi-currency support, tax calculations, and PDF generation.',
 'Built four REST APIs for the PMO Bandwidth Tracker across seven project categories and restricted project reports to assigned users.',
 'Automated coach and facilitator consent reminders and resends. Used row-level locks and atomic transactions to keep updates consistent, with email audit logs for traceability.',
 'Normalized 1,236 values through a migration and reusable validation. Reduced API overhead by removing N+1 queries and simplifying serialization.',
 'Supported the Frappe HRMS rollout across data migration, recruitment, onboarding, and payroll configuration.',
],stack:['Python','Django REST Framework','MySQL','React.js','Frappe HRMS']})
add('experience',{name:'STAN · Stanverse Technologies',title:'Software Development Engineer Intern',employment:'Internship',location:'Bengaluru, India',start:'2026-04',end:'2026-07',description:'Worked on Go services for payments and inventory, and built audit tooling for production investigations.',bullets:[
 'Built payment dispute workflows across Checkout.com, Razorpay, and Easebuzz, handling gateway webhooks and automated dispute processing.',
 'Built and optimized 10+ REST APIs, tuned MySQL queries, and connected Go endpoints to React admin tools.',
 'Added SQL query timing to help diagnose slow database calls.',
 'Centralized audit logs for admin actions and outbound HTTP calls, making it easier to trace operational changes and gateway requests.',
],stack:['Go','MySQL','Redis','Firebase','React.js']})

add('projects',{name:'FocusLearn',slug:'focuslearn',category:'Full-stack platform',intro:'Turn YouTube playlists into learning journeys with chapter tracking, notes, and progress dashboards.',description:'FocusLearn helps learners organize tutorials, notes, and completion in one place. Its Spring Boot API supports account management, playlist import, journey sharing, and progress tracking. React provides the learning interface and MySQL persists journey and progress data.',problem:'Give learners one place to organize and navigate structured learning workflows.',features:['Import a YouTube playlist into a structured learning journey','Take and download notes beside each video','Track chapter completion and overall progress','Explore and fork public learning journeys'],architecture:'React client → Spring Boot REST API → MySQL. Spring Security handles authentication and the import workflow processes YouTube playlist data.',stack:['Java','Spring Boot','React.js','MySQL'],repo:'https://github.com/vizahat36/FocusLearn',demo:'https://focuslearn-frontend.onrender.com/',status:'Built',featured:true})
add('projects',{name:'Chat Room',slug:'chat-room',category:'Real-time application',intro:'A browser-based messaging app with WebSocket transport and Spring Boot authentication.',description:'Chat Room exchanges messages over WebSockets and uses Spring Boot for authentication. It handles user sessions without persisting chat history in the database.',problem:'Enable low-latency browser messaging with authenticated user sessions.',features:['WebSocket messaging','Spring Boot authentication','Responsive Bootstrap UI','Docker deployment'],architecture:'Browser + Bootstrap → Spring Boot WebSocket service',stack:['Java','Spring Boot','WebSockets','Docker'],repo:'https://github.com/vizahat36/Chat_Room',status:'Built',featured:true})
add('projects',{name:'Ragna',slug:'ragna',category:'Applied AI',intro:'Ask natural-language questions about uploaded documents, with retrieval and answer generation in one workflow.',description:'Ragna retrieves relevant document sections through ChromaDB and sends the selected context to Gemma via OpenRouter. Streamlit provides the query interface.',problem:'Find specific information in documents through natural-language questions.',features:['Document upload and chunking','Semantic retrieval with ChromaDB','Gemma answer generation'],architecture:'Streamlit → FastAPI → ChromaDB retrieval → Gemma via OpenRouter',stack:['Python','ChromaDB','Streamlit','FastAPI'],repo:'https://github.com/vizahat36/Ragna',status:'Built',featured:true})

for(const [name,icon,skills] of [
 ['Languages','code',['Go','Java','Python','SQL']],
 ['Backend','server',['Django','Django REST Framework','Spring Boot','REST APIs']],
 ['Frontend','layers',['React.js','HTML','CSS']],
 ['Data','database',['MySQL','MongoDB','Redis']],
 ['Tools','terminal',['Git','GitHub','Docker','Postman','Firebase','n8n']],
 ['Foundations','graduation',['Data Structures & Algorithms','DBMS','Operating Systems','Computer Networks','Artificial Intelligence']],
]){
 const skillCategory=add('categories',{name,icon})
 for(const name of skills)add('skills',{name,skillCategory,icon})
}
add('education',{name:'University Visvesvaraya College of Engineering',title:'B.Tech',specialization:'Artificial Intelligence and Machine Learning',start:'2023',end:'2026',description:'Bengaluru, India'})
add('education',{name:'Government Polytechnic, Ballari',title:'Diploma',specialization:'Computer Science and Engineering',start:'2020',end:'2023',score:'9.17 CGPA'})
add('achievements',{name:'3rd place · GDSC Bit-n-Build Hackathon',description:'Karnataka',issuer:'Google Developer Student Clubs'})
add('achievements',{name:'500+ problems solved',issuer:'LeetCode',credential:'https://leetcode.com/u/MOHAMMED_VIJAHATH/'})
for (const [name,path,number,description,status,date] of [
 ['TheAlgorithms/Java','TheAlgorithms/Java','7231','Fixed MyAtoi handling of non-ASCII Unicode digits.','Merged','2026-01-22'],
 ['TheAlgorithms/Java','TheAlgorithms/Java','7235','Added a recursive Tower of Hanoi implementation.','Merged','2026-01-22'],
 ['Vault-Web','Vault-Web/vault-web','175','Added JUnit 5 and Mockito tests for UserService and AuthService.','Merged','2026-01-20'],
 ['Vault-Web','Vault-Web/vault-web','177','Added unit tests for chat and private chat services.','Merged','2026-01-21'],
 ['Vault-Web','Vault-Web/vault-web','178','Added unit tests for group management services.','Merged','2026-01-22'],
]) add('contributions',{name,repo:'https://github.com/'+path,pull:'https://github.com/'+path+'/pull/'+number,number,description,status,date,stack:['Java'],featured:true})
add('projects',{name:'Employee Onboarding Tracker',slug:'employee-onboarding-tracker',category:'Workflow management',intro:'A Django and React onboarding app with scoped task access, interview scheduling, and private admin notes.',description:'The tracker gives admins one place to assign tasks, schedule interviews, and monitor employee progress. Attendees can update their own tasks and confirm their own interviews. Server-side permissions enforce role and record boundaries.',problem:'Track onboarding progress across employees while keeping individual tasks, interviews, and internal notes appropriately scoped.',features:['Token-based sign-in with separate admin and attendee permissions','Employee task and interview management','Owner-scoped attendee endpoints and private admin notes','Per-employee progress summaries by task status'],architecture:'React and Vite client → Django REST Framework APIs → MySQL. Separate Django modules handle accounts, employees, tasks, and interviews.',stack:['Python','Django REST Framework','React','MySQL'],repo:'https://github.com/vizahat36/Employee-Onboarding-Tracker',status:'Built',featured:true},171)
add('projects',{name:'AI Support Agent',slug:'ai-support-agent',category:'Applied AI · Take-home project',intro:'A Python support pipeline that classifies requests, retrieves past conversations, drafts replies, and decides when to escalate.',description:'The agent uses historical customer-support conversations for one brand. It retrieves evidence for response drafting and applies YAML-defined rules to decide whether a request should be handled or escalated. An evaluation harness checks intent, retrieval, escalation, and response quality against labeled examples.',problem:'Draft support replies grounded in prior evidence and flag cases that need a person to review them.',features:['Intent classification with k-nearest-neighbor and logistic regression baselines','Brand-specific retrieval backed by embeddings and FAISS','Configurable escalation rules and an offline evidence fallback','Labeled evaluation set and a pytest suite'],architecture:'Message → intent classifier → evidence retrieval → response draft → escalation decision. An independent evaluation harness checks the pipeline.',stack:['Python','FAISS','pytest','YAML'],repo:'https://github.com/vizahat36/hiver-ai-support-agent',status:'Built',featured:true},172)
add('achievements',{name:'SQL badge',issuer:'HackerRank'},545)
for(const item of items.filter(i=>i.kind==='projects'&&['focuslearn','employee-onboarding-tracker','ai-support-agent'].includes(i.published.slug))){
 const {name,repo,intro,stack}=item.published
 add('repositories',{name,repo,description:intro,stack,featured:true},item.published_position)
}
writeFileSync(new URL('./content.json',import.meta.url),JSON.stringify(items,null,2)+'\n')
