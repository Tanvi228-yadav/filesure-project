import {useState,useMemo} from 'react'
import tarangini from './samples/filings.json'
import {analyse,story,parse,merge} from './data'
import * as C from './components'
import {TEMPLATE} from './adapter'
const STORE='filesure-companies'
const load=()=>{try{const s=JSON.parse(localStorage.getItem(STORE));return s?.length?s:[tarangini]}catch{return [tarangini]}}
const demo=name=>({company:name,note:'Made-up test sample.',filings:[{id:'T1',form:'Incorporation',filed:'2022-05-02',directors:['Test Director'],capital_inr:200000},{id:'T2',form:'Accounts',filed:'2024-10-20',financial_year:'2023-24',unit:'lakhs',revenue:45,profit:3}]})
const TESTS={'Current company':null,'Sparse Co.':demo('Sample Traders Private Limited'),'Long Name':demo('The Very Long Named Integrated Sustainable Packaging and Logistics Solutions Company of India Private Limited'),'Empty Filings':{company:'Empty Sample Private Limited',filings:[]},'Invalid JSON':'{"company": '}
export default function App(){
 const [items,setItems]=useState(load),[active,setActive]=useState(0),[test,setTest]=useState('Current company'),[sample,setSample]=useState(null),[cur,setCur]=useState('L'),[fix,setFix]=useState(true),[toasts,setToast]=useState(null),[busy,setBusy]=useState(false),[ver,setVer]=useState(0)
 const data=sample||items[active]||tarangini,a=useMemo(()=>analyse(data,fix),[data,fix])
 const say=(text,bad)=>{setToast({text,bad});setTimeout(()=>setToast(null),6000)}
 const runTest=t=>{const s=TESTS[t];if(typeof s==='string'){try{parse(s)}catch(e){say(e.message+' The current data was kept.',true)}return}setTest(t);setSample(s);setVer(v=>v+1)}
 const onFile=async files=>{if(!files.length)return;setBusy(true);let next=[...items],at=active;const msg=[];let bad=false
  for(const f of files){try{const d=parse(await f.text(),f.name),i=next.findIndex(x=>(x.company||'')===(d.company||''))
    if(i<0){at=next.push(d)-1;msg.push(`${f.name}: company added.`)}else{const m=merge(next[i],d);next[i]=m.data;at=i;msg.push(`${f.name}: ${m.added} new filings added.`)}
    const miss=['company','filings'].filter(k=>!d[k]?.length);if(miss.length)msg.push(`Missing or empty: ${miss.join(', ')}.`)
   }catch(e){bad=true;msg.push(`${f.name}: ${e.message}`)}}
  setItems(next);setActive(at);setSample(null);setTest('Current company');setVer(v=>v+1);setBusy(false)
  try{localStorage.setItem(STORE,JSON.stringify(next))}catch{msg.push('Could not save in this browser; data lasts until you close the page.')}
  say(msg.join(' '),bad)}
 const download=()=>{const u=URL.createObjectURL(new Blob([JSON.stringify(data,null,1)],{type:'application/json'})),l=document.createElement('a');l.href=u;l.download=a.name.replace(/\W+/g,'_')+'.json';l.click();setTimeout(()=>URL.revokeObjectURL(u),1000)}
 const save=(text,name)=>{const u=URL.createObjectURL(new Blob([text])),l=document.createElement('a');l.href=u;l.download=name;l.click();setTimeout(()=>URL.revokeObjectURL(u),1000)}
 const remove=()=>{if(sample||!window.confirm(`Remove ${a.name} from this browser?`))return;const next=items.filter((_,i)=>i!==active),list=next.length?next:[tarangini];setItems(list);setActive(0);setVer(v=>v+1);try{localStorage.setItem(STORE,JSON.stringify(list))}catch{}}
 const reset=()=>{try{localStorage.removeItem(STORE)}catch{}setItems([tarangini]);setActive(0);setSample(null);setTest('Current company');setVer(v=>v+1)}
 return <div onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();onFile([...e.dataTransfer.files])}}>
  <C.Header items={items} active={active} pick={i=>{setActive(i);setSample(null);setTest('Current company');setVer(v=>v+1)}} cur={cur} setCur={setCur} onFile={onFile} onDownload={download} onRemove={remove} onTemplate={()=>save(TEMPLATE,'filings-template.csv')} busy={busy}/>
  <details className="tests"><summary>Test scenarios</summary>{Object.keys(TESTS).map(t=><button key={t} className={t===test?'on':''} onClick={()=>runTest(t)}>{t==='Current company'?`${(items[active]?.company||'Current').replace(/ (Private )?Limited$/,'')} (Active)`:t}</button>)}<button onClick={reset}>Reset to sample</button></details>
  {toasts&&<div role="status" className={'toast '+(toasts.bad?'bad':'')} onClick={()=>setToast(null)}>{toasts.text}</div>}
  <main><C.CompanyHeader a={a} data={data}/>
   <section className="split" id="story"><C.OneMinuteStory text={story(a)}/><C.KPIGrid a={a} cur={cur}/></section>
   <C.DataQualitySection a={a} fix={fix} setFix={setFix}/>
   <section className="split wide"><C.FinancialChart a={a} cur={cur}/><C.YearTimeline a={a}/></section>
   <section className="grid3" id="details"><C.LeadershipCard a={a}/><C.ShareCapitalCard a={a} data={data}/><C.BorrowingsCard a={a}/></section>
   <C.FilingAuditLog key={ver} rows={a.rows}/></main><C.Footer/></div>}
