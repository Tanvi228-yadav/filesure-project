import {normalise,fromCsv} from './adapter.js'
const UNIT={rupees:1e-5,thousands:.01,millions:10,lakhs:1,crores:100}
export const money=(l,c='L')=>l==null?'Not filed':(l<0?'−':'')+'₹'+(Math.abs(l)/(c==='Cr'?100:1)).toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2})+(c==='Cr'?' Cr':' L')
export const rupees=v=>v==null?'Not in filings':'₹'+Number(v).toLocaleString('en-IN')
export function isoDate(s){const m=/^(\d{2})\/(\d{2})\/(\d{4})$/.exec(s||''),v=m?`${m[3]}-${m[2]}-${m[1]}`:s,d=new Date(v);return /^\d{4}-\d{2}-\d{2}$/.test(v||'')&&!isNaN(d)&&d.toISOString().startsWith(v)?v:null}
export const day=s=>{const i=isoDate(s);return i?new Date(i).toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}):s||'Not stated'}
export function parse(text,filename=''){
 if(!text.trim())throw Error('The file is empty.')
 let j;if(/\.csv$/i.test(filename))j=fromCsv(text);else try{j=JSON.parse(text)}catch(e){throw Error('Invalid JSON: '+e.message)}
 if(!j||typeof j!=='object'||!Array.isArray(j.filings))throw Error('Expected an object with a "filings" array.')
 if(j.filings.some(f=>!f||typeof f!=='object'||!normalise(f).form))throw Error('Every filing needs a form type, such as AOC-4 or Accounts.')
 return j
}
const key=f=>JSON.stringify({...f,filed:isoDate(f.filed)||f.filed},Object.keys(f).sort())
export function merge(a,b){const seen=new Set(a.filings.map(key));const add=b.filings.filter(f=>!seen.has(key(f)));return {data:{...a,...b,filings:[...a.filings,...add]},added:add.length}}
const start=fy=>/^\d{4}-\d{2}$/.test(fy||'')?+fy.slice(0,4):null
const fyName=y=>`${y}-${String(y+1).slice(2)}`
export function analyse(data,fix=true){
 const issues=[],issue=(tone,title,fy,text,how)=>issues.push({tone,title,fy,text,how})
 const seen=new Map(),ids=new Set()
 const rows=data.filings.map((source,i)=>{const f=normalise(source,i);const r={...f,source,key:i,date:isoDate(f.filed),status:'Verified',used:true}
  const k=key(normalise(source))
  if(seen.has(k)){r.status='Duplicate Removed';r.used=false;issue('green','Duplicate Filing Removed',f.financial_year,`${f.form} ${f.id} appears twice with the same details.`,'Counted once. Both copies stay in the audit log.')}
  else{seen.set(k,r);if(ids.has(f.id))issue('amber','Reused filing ID',f.financial_year,`Two different records share ID ${f.id}.`,'Both kept. Check the source filing.')}
  ids.add(f.id)
  if(!r.date){r.status='Needs Review';issue('red','Unreadable filing date',f.financial_year,`${f.id} has the date “${f.filed??'blank'}”.`,'Record kept and flagged.')}
  else if(source.filed&&r.date!==source.filed)issue('green','Mixed Date Formats Standardized',f.financial_year,`${f.id} is dated ${source.filed} instead of year-month-day.`,`Read as ${day(r.date)}.`)
  const y=start(f.financial_year)
  if(r.date&&y!=null&&r.date<`${y+1}-03-31`){r.status='Needs Review';issue('red','Filed before year end',f.financial_year,`${f.id} was filed before its financial year closed.`,'Flagged for checking.')}
  return r})
 const groups={}
 for(const r of rows.filter(r=>r.form==='Accounts'&&r.used)){
  if(start(r.financial_year)==null){r.used=false;r.status='Needs Review';issue('red','Missing financial year',null,`Accounts ${r.id} have no valid year.`,'Left out of the chart.');continue}
  (groups[r.financial_year]??=[]).push(r)}
 const years=[],mixed=new Set()
 for(const fy of Object.keys(groups).sort()){
  const g=groups[fy].sort((a,b)=>(a.date||'').localeCompare(b.date||'')),last=g[g.length-1]
  for(const old of g.slice(0,-1)){
   const changed=old.revenue!==last.revenue||old.profit!==last.profit||old.unit!==last.unit,revised=/revis/i.test(last.note||'')
   old.used=false;old.status='Superseded'
   if(changed&&revised){last.status='Revised Used';issue('blue','Revised Accounts',fy,`Revenue ${old.revenue} → ${last.revenue}, profit ${old.profit} → ${last.profit} (${last.unit}).`,`Latest revision ${last.id} used.`)}
   else if(changed){last.status='Needs Review';issue('red','Conflicting financial records',fy,`${old.id} and ${last.id} report different figures without a revision note.`,`Latest filing ${last.id} used for now. Please confirm.`)}}
  const k=UNIT[String(last.unit).toLowerCase()],val=v=>typeof v==='number'&&k?+(v*k).toFixed(5):null
  const x={fy,revenue:val(last.revenue),profit:val(last.profit),row:last,flag:''}
  if(!k){last.status='Needs Review';issue('red','Unknown money unit',fy,`Unit “${last.unit??'blank'}” cannot be converted.`,'Figures left out, not guessed.')}
  else{if(x.revenue==null||x.profit==null){last.status='Needs Review';issue('amber','Missing financial information',fy,'Revenue or profit is blank.','Shown as a gap, not zero.')}
   if(k!==1){if(last.status==='Verified')last.status='Unit Converted';x.flag='Converted';mixed.add(last.unit)}}
  years.push(x)}
 if(mixed.size)issue('blue','Mixed Units Normalized',null,`Some filings used ${[...mixed].join(' and ')}.`,'Converted to lakhs; originals kept.')
 years.forEach((x,i)=>{const near=[years[i-1],years[i+1]].filter(n=>n?.revenue>0).map(n=>n.revenue);if(!near.length||!(x.revenue>0))return
  const avg=near.reduce((a,b)=>a+b)/near.length
  if(x.revenue<avg/20&&x.revenue*100>avg/4&&x.revenue*100<avg*4){
   const was=money(x.revenue)
   if(fix){x.revenue=+(x.revenue*100).toFixed(2);if(x.profit!=null)x.profit=+(x.profit*100).toFixed(2);x.row.status='Unit Auto-Corrected';x.flag='Auto-corrected'}else{x.row.status='Needs Review';x.flag='Suspected typo'}
   issue('amber','Likely Unit Error',x.fy,`Revenue reads ${was}, about 100 times smaller than nearby years. It was probably filed in crores but labelled lakhs.`,fix?`Assumed crores: now ${money(x.revenue)}. Please confirm with the company.`:'Shown as filed. Turn on auto-correct to adjust.')}})
 const inc=rows.find(r=>r.form==='Incorporation'&&r.used)
 const ys=years.map(x=>start(x.fy)),gaps=[]
 if(ys.length)for(let y=Math.min(...ys);y<=Math.max(...ys);y++)if(!ys.includes(y)){gaps.push(fyName(y));issue('red','Missing Accounts',fyName(y),'No annual accounts were found for this year.','Left as a gap in the chart. Nothing was estimated.')}
 const noReturn=years.map(x=>x.fy).filter(fy=>!rows.some(r=>r.form==='Annual return'&&r.financial_year===fy))
 if(noReturn.length)issue('amber','Annual returns not in file',noReturn.join(', '),'Accounts exist for these years but no annual return was supplied.','Check the MCA records. This file may be incomplete.')
 const used=rows.filter(r=>r.used).sort((a,b)=>(a.date||'').localeCompare(b.date||''))
 const directors=(inc?.directors||[]).map(n=>({name:n,since:inc.date,left:null}))
 for(const r of used){if(r.form==='Director joined')directors.push({name:r.name,since:r.date,left:null});if(r.form==='Director left'){const d=directors.find(d=>d.name===r.name&&!d.left);if(d)d.left=r.date;else directors.push({name:r.name,since:null,left:r.date})}}
 const charges=used.filter(r=>r.form==='Loan registered').map(r=>({lender:r.lender,amount:r.amount_inr,date:r.date,status:'No repayment filed',note:''}))
 for(const r of used.filter(r=>r.form==='Loan repaid')){const c=charges.find(c=>c.lender===r.lender&&c.amount===r.amount_inr)
  if(c&&c.date<=r.date){c.status='Repaid';c.note=`Repayment filed ${day(r.date)}.`;continue}
  r.status='Needs Review';const note=`Repayment filed ${day(r.date)} ${c?'is dated before the loan was registered':'has no matching loan'}.`
  issue('red','Loan Repayment Date Conflict',null,`${r.lender||'Lender not stated'}: ${note}`,'Loan status not confirmed. Verify the charge on MCA.')
  if(c){c.status='Needs review';c.note=note}else charges.push({lender:r.lender,amount:r.amount_inr,date:null,status:'Needs review',note})}
 const holders=[...used].reverse().find(r=>r.shareholders!=null)
 const order=['Duplicate','Mixed Date','Mixed Units','Revised','Likely','Missing Accounts','Loan'],rank=i=>{const n=order.findIndex(o=>i.title.startsWith(o));return n<0?order.length:n}
 issues.sort((a,b)=>rank(a)-rank(b))
 return {name:data.company||'Unnamed company',rows,issues,years,gaps,inc,directors,charges,holders,allot:used.filter(r=>r.form==='Share allotment'),valid:rows.filter(r=>r.used).length}
}
export function story(a){
 const y=a.years.filter(x=>x.revenue!=null),f=y[0],l=y.at(-1),p=a.years.filter(x=>x.profit!=null),loss=p.filter(x=>x.profit<0),s=[]
 if(y.length>1&&f.revenue>0){const t=l.revenue/f.revenue;s.push(t>=1?`Since ${f.fy}, yearly revenue has grown ${t.toFixed(1)} times.`:`Since ${f.fy}, yearly revenue has fallen by ${((1-t)*100).toFixed(0)}%.`)}
 else s.push(y.length?'Only one year of revenue is available, so there is no trend yet.':'There are no usable annual accounts yet.')
 if(p.length){s.push(loss.length?`It lost money in ${loss.length} of the ${p.length} years with figures.`:'It made no loss in any year with figures.')
  if(loss.length)s.push(p.at(-1).profit<0?'The latest year was one of them.':'It was back in profit by the latest year.')}
 if(a.issues.some(i=>i.tone==='red'||i.tone==='amber'))s.push('Some records need checking before you rely on these figures.')
 return s.join(' ')
}
