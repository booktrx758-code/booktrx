import { redirect } from 'next/navigation'
import { requirePlatformAdmin } from '@/modules/organizations/access'
import { prisma } from '@/lib/prisma'

export async function adminAccess() {
  const actor = await requirePlatformAdmin()
  const account = await prisma.user.findUnique({where:{id:actor.id},select:{platformSuperAdmin:true,role:true,suspendedAt:true}})
  if (!account || account.suspendedAt || account.role !== 'ADMIN') redirect('/auth/sign-in')
  return {actor, elevated: account.platformSuperAdmin}
}

export async function requireSuperAdmin() {
  const {actor,elevated} = await adminAccess()
  if (!elevated) redirect('/admin')
  return actor
}
