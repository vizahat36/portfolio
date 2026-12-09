'use client'
export default function ErrorPage({reset}:{reset:()=>void}){
  return <main className="maintenance"><h1>Something went wrong</h1><p>The portfolio is temporarily unavailable.</p><button className="button button-primary" onClick={reset}>Try again</button></main>
}
