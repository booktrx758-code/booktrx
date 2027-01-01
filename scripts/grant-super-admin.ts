import { prisma } from '../lib/prisma'
async function grant() {
  const [id,email] = process.argv.slice(2)
  if (!id || !email) throw new Error('Supply the verified ADMIN user ID and matching email address')
  await prisma.$transaction(async tx=>{
    const result = await tx.user.updateMany({where:{id,email,role:'ADMIN',suspendedAt:null,platformSuperAdmin:false},data:{platformSuperAdmin:true,sessionVersion:{increment:1}}})
    if (result.count !== 1) throw new Error('Expected one active, matching, non-elevated ADMIN')
    await tx.auditLog.create({data:{userId:id,actorRole:'ADMIN',action:'SUPER_ADMIN_GRANTED_BY_OPERATOR'}})
  })
  console.log('Access granted. Sign in again to verify your email.')
}
grant().catch(error=>{console.error(error.message);process.exitCode=1}).finally(()=>prisma.$disconnect())
