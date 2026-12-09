'use client'
import {Menu,Moon,Sun,X} from 'lucide-react'
import {motion,MotionConfig} from 'motion/react'
import {useState,type ReactNode} from 'react'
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
  return <div className="nav-controls"><Button className="mobile-toggle icon-button" variant="ghost" aria-label={open?'Close navigation':'Open navigation'} aria-expanded={open} aria-controls="nav-links" onClick={()=>setOpen(!open)}>{open?<X/>:<Menu/>}</Button><div id="nav-links" className={'nav-links '+(open?'nav-open':'')}>{links.map(l=><a key={l.href} href={l.href} onClick={()=>setOpen(false)}>{l.name}</a>)}{children}</div><ThemeButton/></div>
}
export function Reveal({children}:{children:ReactNode}){
  return <MotionConfig reducedMotion="user"><motion.div initial={{y:14}} whileInView={{y:0}} transition={{duration:.4}} viewport={{once:true,amount:.15}}>{children}</motion.div></MotionConfig>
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
