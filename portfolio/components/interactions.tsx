'use client'
import {ArrowUp,Menu,Moon,Sun,X} from 'lucide-react'
import {useEffect,useRef,useState,type ReactNode} from 'react'
import {useForm} from 'react-hook-form'
import {zodResolver} from '@hookform/resolvers/zod'
import {messageSchema} from '@/lib/schema'
import {Button} from './ui'

export function ThemeButton(){
  const [theme,setTheme]=useState('')
  function toggle(){
    const current=document.documentElement.dataset.theme||document.querySelector<HTMLElement>('.site')?.dataset.theme||'dark'
    const next=current==='dark'?'light':'dark'
    document.documentElement.dataset.theme=next
    localStorage.setItem('viz-theme',next)
    setTheme(next)
  }
  return <Button className="icon-button" variant="ghost" onClick={toggle} aria-label="Toggle color theme">{theme==='light'?<Moon size={18}/>:<Sun size={18}/>}</Button>
}
export function Navigation({links,children}:{links:{href:string;name:string}[];children?:ReactNode}){
  const [open,setOpen]=useState(false)
  const [active,setActive]=useState('')
  const toggleRef=useRef<HTMLButtonElement>(null)

  useEffect(()=>{
    const header=document.querySelector('.site-header')
    const main=document.getElementById('main')
    if(!header||!main)return
    const sections=[...main.querySelectorAll<HTMLElement>(':scope > section')].reverse()
    let frame=0
    function update(){
      frame=0
      const marker=(header?.getBoundingClientRect().bottom??0)+Math.min(window.innerHeight*.26,180)
      const atBottom=window.scrollY>0&&Math.ceil(window.scrollY+window.innerHeight)>=document.documentElement.scrollHeight
      const current=atBottom?sections[0]:sections.find(section=>section.getBoundingClientRect().top<=marker)
      setActive(current?.id||'')
    }
    function schedule(){
      if(!frame)frame=window.requestAnimationFrame(update)
    }
    const observer=new ResizeObserver(schedule)
    observer.observe(main)
    observer.observe(header)
    window.addEventListener('scroll',schedule,{passive:true})
    window.addEventListener('resize',schedule)
    schedule()
    return ()=>{
      observer.disconnect()
      window.cancelAnimationFrame(frame)
      window.removeEventListener('scroll',schedule)
      window.removeEventListener('resize',schedule)
    }
  },[])

  return <div className="nav-controls" onKeyDown={event=>{
    if(event.key==='Escape'&&open){
      setOpen(false)
      toggleRef.current?.focus()
    }
  }}>
    <Button ref={toggleRef} className="mobile-toggle icon-button" variant="ghost" aria-label={open?'Close navigation':'Open navigation'} aria-expanded={open} aria-controls="nav-links" onClick={()=>setOpen(!open)}>{open?<X/>:<Menu/>}</Button>
    <nav id="nav-links" className={'nav-links '+(open?'nav-open':'')} aria-label="Portfolio sections">
      {links.map(link=><a key={link.href} href={link.href} aria-current={link.href==='#'+active?'location':undefined} onClick={()=>setOpen(false)}>{link.name}</a>)}{children}
    </nav>
    <ThemeButton/>
    <a className="back-to-top" href="#main" aria-label="Back to top" hidden={!active}><ArrowUp size={19}/></a>
  </div>
}
type MessageFields={name:string;email:string;message:string;website?:string}
export function ContactForm(){
  const [status,setStatus]=useState('')
  const [failed,setFailed]=useState(false)
  const {register,handleSubmit,reset,formState:{errors,isSubmitting}}=useForm<MessageFields>({resolver:zodResolver(messageSchema)})
  return <form className="contact-form panel" onSubmit={handleSubmit(async values=>{
    setStatus('')
    try{
      const response=await fetch('/api/contact',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(values)})
      const result=await response.json()
      if(!response.ok)throw new Error(result.error)
      setFailed(false)
      setStatus('Thanks. Your message was submitted.')
      reset()
    }catch(e){setFailed(true);setStatus(e instanceof Error?e.message:'Message could not be submitted.')}
  })}>
    <label>Name<input autoComplete="name" {...register('name')}/>{errors.name&&<small className="field-error">{errors.name.message}</small>}</label>
    <label>Email<input type="email" autoComplete="email" {...register('email')}/>{errors.email&&<small className="field-error">{errors.email.message}</small>}</label>
    <label>Message<textarea rows={4} {...register('message')}/>{errors.message&&<small className="field-error">{errors.message.message}</small>}</label>
    <div hidden><label>Website<input tabIndex={-1} autoComplete="off" {...register('website')}/></label></div>
    <Button variant="primary" disabled={isSubmitting}>{isSubmitting?'Sending…':'Send message'}</Button>
    {status&&<p role={failed?'alert':'status'} className={failed?'field-error':'good'}>{status}</p>}
  </form>
}
