import { messages } from '@/modules/admin/businesses'

export const card = 'min-w-0 rounded-3xl border border-sand-200 bg-white p-5 sm:p-6'
export const button = 'inline-flex w-fit items-center justify-center rounded-full bg-cocoa-900 px-5 py-3 text-sm font-semibold text-white hover:bg-clay-700'
export const field = 'mt-1.5 block w-full min-w-0 rounded-xl border border-sand-300 bg-cream-50 p-3 text-base font-normal text-cocoa-950 focus:border-clay-600'
export const grid = 'grid gap-4 sm:grid-cols-2'
export const label = 'block min-w-0 text-sm font-semibold text-cocoa-800'
export const eyebrow = 'text-xs font-bold uppercase tracking-[.17em] text-clay-700'

export function Notice({code}:{code?:string}) {
  if (!code || !Object.hasOwn(messages,code)) return null
  const ok = code === 'saved' || code === 'created'
  return <p role={ok ? 'status' : 'alert'} className={ok ? 'rounded-2xl bg-sand-100 p-4' : 'rounded-2xl bg-red-50 p-4 text-red-800'}>{messages[code as keyof typeof messages]}</p>
}

export function Input({title,name,value,type='text',maxLength=191,required=true,min,max,step,minLength}:{
  title:string; name:string; value?:string | number | null; type?:string; maxLength?:number; required?:boolean; min?:number; max?:number; step?:number; minLength?:number
}) {
  return <label className={label}>{title}<input name={name} type={type} required={required} defaultValue={value ?? ''}
    maxLength={maxLength} minLength={minLength} min={min} max={max} step={step} className={field}/></label>
}

export function Contact({record,location=false}:{record?:{name:string;email:string|null;phone:string|null;address?:string|null};location?:boolean}) {
  return <>
    <Input title={location ? 'Location name' : 'Business name'} name="name" value={record?.name} maxLength={120}/>
    {(location || !record) && <Input title="Street address and town" name="address" value={record?.address}/>}
    <Input title="Public email" name="email" type="email" value={record?.email} required={!record}/>
    <Input title="Phone" name="phone" type="tel" minLength={record ? undefined : 7} maxLength={30} value={record?.phone} required={!record}/>
  </>
}

export function Description({value,required=false}:{value?:string|null;required?:boolean}) {
  return <label className={label+' sm:col-span-2'}>Description<textarea className={field} rows={3} required={required} minLength={required ? 2 : undefined} maxLength={2000} name="description" defaultValue={value ?? ''}/></label>
}
