import { expect, it } from 'vitest'
import { summarizeVisits } from '@/modules/dashboard/insights'
import { noticeMinutes } from '@/modules/bookings/policies'

it('respects service cancellation minimums and separate move windows', () => {
  const policy = { cancellationNoticeHours:24, reschedulingNoticeHours:2 }
  expect(noticeMinutes(30,policy,'cancel')).toBe(1440)
  expect(noticeMinutes(1500,policy,'cancel')).toBe(1500)
  expect(noticeMinutes(1500,policy,'reschedule')).toBe(120)
  expect(noticeMinutes(60,null,'reschedule')).toBe(60)
})

it('counts distinct completed orders for repeat visits, excluding cancelled and missed service value', () => {
  const visit = {orderId:'a',status:'COMPLETED',priceCents:1000,offering:{name:'Cut'},membership:null,order:{customerId:'c',status:'COMPLETED'}}
  expect(summarizeVisits([visit,visit]).repeat).toBe(0)
  expect(summarizeVisits([visit,visit,{...visit,orderId:'b'},{...visit,status:'NO_SHOW'},{...visit,status:'CANCELLED'}]))
    .toMatchObject({completed:3,repeat:1,value:3000,missed:1,cancelled:1,services:[['Cut',3]]})
})
