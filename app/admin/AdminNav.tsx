'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'

export function AdminNav({ elevated }: { elevated:boolean }) {
  const path=usePathname()
  const links=[['','Overview'],['applications','Applications'],...(elevated ? [['businesses','Businesses'],['users','Users'],['finance','Finance'],['support','Support'],['activity','Activity'],['settings','Settings']] : [])]
  return <nav aria-label="Control centre" className="flex flex-wrap gap-1 py-3">
    {links.map(([route,title])=>{
      const href=route?'/admin/'+route:'/admin'
      const active=path===href || (route && path.startsWith(href+'/'))
      return <Link key={href} href={href} aria-current={active?'page':undefined} className={'rounded-full px-3 py-2 text-sm font-semibold sm:px-4 '+(active?'bg-cocoa-900 text-white':'text-cocoa-700 hover:bg-sand-100')}>{title}</Link>
    })}
  </nav>
}
