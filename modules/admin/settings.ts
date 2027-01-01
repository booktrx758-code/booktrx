import { prisma } from '@/lib/prisma'
import type { Prisma } from '@prisma/client'
import {trialDays} from '@/modules/organizations/trial'

export function parseSettings(value:string,labels:string) {
  const days=Number(value)
  const categories=[...new Set(labels.split('\n').map(label=>label.trim()).filter(Boolean))]
  if (!Number.isInteger(days) || days<1 || days>90 || !categories.length || categories.length>12 || categories.some(label=>label.length>60)) throw new Error('Invalid settings')
  return {days,categories}
}
export async function platformSettings(db:Prisma.TransactionClient=prisma) {
  const values=await db.platformSettings.findUnique({where:{id:'platform'}})
  return {days:values?.days??trialDays,categories:(values?.categories as string[]|undefined)??['Hair & grooming','Nails & beauty','Wellness','Professional services','Classes & experiences','Home services']}
}
