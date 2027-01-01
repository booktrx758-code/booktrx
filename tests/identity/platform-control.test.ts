import {expect,it} from 'vitest'
import {validSession,verifiedAdmin} from '@/modules/admin/policy'
const account={role:'ADMIN',sessionVersion:2,suspendedAt:null,platformSuperAdmin:true}
it('rejects stale and suspended sessions',()=>{
  expect(validSession(account,2)).toBe(true)
  expect(validSession(account,1)).toBe(false)
  expect(validSession({...account,suspendedAt:new Date()},2)).toBe(false)
  expect(validSession(null,2)).toBe(false)
})
it('requires a current challenge bound to a specific admin session',()=>{
  const proof={verifiedAt:new Date(1000),sessionKey:'a',userId:'u'}
  expect(verifiedAdmin(proof,'u','a',2000)).toBe(true)
  expect(verifiedAdmin(proof,'u','b',2000)).toBe(false)
  expect(verifiedAdmin(proof,'v','a',2000)).toBe(false)
  expect(verifiedAdmin(proof,'u','a',86400000)).toBe(false)
  expect(verifiedAdmin({...proof,verifiedAt:null},'u','a',2000)).toBe(false)
})
