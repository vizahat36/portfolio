'use client'
import Link from 'next/link'
import {useState,type FormEvent} from 'react'
import {useRouter} from 'next/navigation'
import {LockKeyhole} from 'lucide-react'
import {Button} from './ui'
import {ThemeButton} from './interactions'

export async function authAction(values:Record<string,string>){
  const response=await fetch('/api/auth',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(values)})
  const result=await response.json()
  if(!response.ok)throw new Error(result.error)
}
export function AuthForm({mode='login',configured,invalid=false}:{mode?:'login'|'reset';configured:boolean;invalid?:boolean}){
  const router=useRouter()
  const [recover,setRecover]=useState(false)
  const [busy,setBusy]=useState(false)
  const [notice,setNotice]=useState(invalid?'This recovery link is invalid or expired. Request a new one.':'')
  const [failed,setFailed]=useState(invalid)
  async function submit(e:FormEvent<HTMLFormElement>){
    e.preventDefault()
    const fields=new FormData(e.currentTarget)
    const action=recover?'request':mode
    const email=String(fields.get('email')||'')
    const password=String(fields.get('password')||'')
    if(mode==='reset'&&password!==fields.get('confirm')){
      setFailed(true);setNotice('Passwords do not match.');return
    }
    setBusy(true);setNotice('')
    try{
      await authAction({action,...(email?{email}:{}),...(password?{password}:{})})
      setFailed(false)
      if(recover)setNotice('If that account can receive a reset link, check your inbox.')
      else{router.replace(mode==='reset'?'/admin/login':'/admin');router.refresh()}
    }catch(error){setFailed(true);setNotice(error instanceof Error?error.message:'Authentication unavailable.')}
    finally{setBusy(false)}
  }
  return <main className="auth-page"><div className="auth-top"><Link href="/">View portfolio</Link><ThemeButton/></div><section className="panel auth-panel">
    <span className="auth-mark"><LockKeyhole size={24}/></span>
    <h1>{recover?'Reset password':mode==='reset'?'Choose a new password':'Portfolio administration'}</h1>
    <p className="muted">{recover?'Enter your administrator email address.':mode==='reset'?'Use at least 12 characters.':'Sign in with your administrator account.'}</p>
    {!configured&&<p className="notice">Connect Supabase to sign in and manage this portfolio.</p>}
    <form className="form-stack" onSubmit={submit}>
      {mode!=='reset'&&<label>Email<input name="email" type="email" autoComplete="username" required/></label>}
      {!recover&&<label>{mode==='reset'?'New password':'Password'}<input name="password" type="password" autoComplete={mode==='reset'?'new-password':'current-password'} required minLength={mode==='reset'?12:1} maxLength={128}/></label>}
      {mode==='reset'&&<label>Confirm password<input name="confirm" type="password" autoComplete="new-password" required minLength={12} maxLength={128}/></label>}
      <Button variant="primary" disabled={busy||!configured}>{busy?'Please wait…':recover?'Send reset link':mode==='reset'?'Set password':'Sign in'}</Button>
      {notice&&<p role={failed?'alert':'status'} className={failed?'field-error':'good'}>{notice}</p>}
      {mode==='login'&&<Button type="button" variant="ghost" onClick={()=>{setRecover(!recover);setNotice('')}}>{recover?'Back to sign in':'Forgot your password?'}</Button>}
    </form></section></main>
}
