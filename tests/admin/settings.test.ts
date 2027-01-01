import {it,expect} from 'vitest'
import {parseSettings} from '@/modules/admin/settings'
it('bounds trial lengths and homepage categories, deduplicating labels',()=>{
  expect(parseSettings('30',' Hair \nHair\nNails')).toEqual({days:30,categories:['Hair','Nails']})
  for (const days of ['0','91','1.5']) expect(()=>parseSettings(days,'Hair')).toThrow()
  expect(()=>parseSettings('7','  ')).toThrow()
})
