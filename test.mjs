import assert from 'node:assert/strict'
import fs from 'node:fs'
import {analyse,parse,merge,story} from './src/data.js'
const d=parse(fs.readFileSync('src/samples/filings.json','utf8')),a=analyse(d),y=Object.fromEntries(a.years.map(x=>[x.fy,x]))
assert.equal(a.valid,17);assert.deepEqual(a.gaps,['2020-21']);assert.equal(y['2016-17'].revenue,18.4);assert.equal(y['2021-22'].revenue,412.9)
assert.equal(y['2022-23'].revenue,638);assert.equal(y['2023-24'].revenue,891);assert.equal(analyse(d,false).years.find(x=>x.fy==='2023-24').revenue,8.91)
assert.equal(a.charges[0].status,'Needs review');assert.equal(merge(d,d).added,0);assert.throws(()=>parse('{'));assert.throws(()=>parse(''))
assert.equal(analyse({filings:[]}).years.length,0);console.log('data tests passed\n'+story(a))

const csv=parse('company,form,filed,fy,unit,turnover,pat\nAcme Ltd,AOC-4,30-10-2024,FY2023-24,Crore,"1,2",(0.5)\n','a.csv'),c=analyse(csv)
assert.equal(c.years[0].fy,'2023-24');assert.equal(c.years[0].revenue,1200);assert.equal(c.years[0].profit,-50);assert.equal(c.rows[0].date,'2024-10-30');console.log('csv and alias tests passed')
