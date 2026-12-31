import {useState,useMemo,useEffect} from 'react'
import Landing from './Landing'
import {analyse,story,parse,merge} from './data'
import * as C from './components'
import {fromRows} from './adapter'
import readXlsx from 'read-excel-file'
import template from './template.xlsx?inline'
const STORE='filesure-uploads'
const load=()=>{try{return JSON.parse(localStorage.getItem(STORE))||[]}catch{return []}}
export default function App(){
 const [items,setItems]=useState(load),[active,setActive]=useState(0),[cur,setCur]=useState('L'),[fix,setFix]=useState(true),[toasts,setToast]=useState(null),[busy,setBusy]=useState(false),[ver,setVer]=useState(0)
 const data=items[active],a=useMemo(()=>analyse(data||{filings:[]},fix),[data,fix])
 const [view,setView]=useState(location.hash.slice(1))
 useEffect(()=>{const h=()=>setView(location.hash.slice(1));window.addEventListener('hashchange',h);return()=>window.removeEventListener('hashchange',h)},[])
 useEffect(()=>{const el=document.getElementById(view);if(el)el.scrollIntoView();else window.scrollTo(0,0);if(view==='report'){const t=setTimeout(()=>window.print(),500);return()=>clearTimeout(t)}},[view])
 const say=(text,bad)=>{setToast({text,bad});setTimeout(()=>setToast(null),6000)}
 const onFile=async files=>{if(!files.length)return;setBusy(true);let next=[...items],at=active;const msg=[];let bad=false
  for(const f of files){try{const d=parse(/\.xlsx$/i.test(f.name)?JSON.stringify(fromRows(await readXlsx(f))):await f.text(),/\.xlsx$/i.test(f.name)?'':f.name),i=next.findIndex(x=>(x.company||'')===(d.company||''))
    if(i<0){at=next.push(d)-1;msg.push(`${f.name}: company added.`)}else{const m=merge(next[i],d);next[i]=m.data;at=i;msg.push(`${f.name}: ${m.added} new filings added.`)}
    const miss=['company','filings'].filter(k=>!d[k]?.length);if(miss.length)msg.push(`Missing or empty: ${miss.join(', ')}.`)
   }catch(e){bad=true;msg.push(`${f.name}: ${e.message}`)}}
  setItems(next);setActive(at);setVer(v=>v+1);setBusy(false)
  try{localStorage.setItem(STORE,JSON.stringify(next))}catch{msg.push('Could not save in this browser; data lasts until you close the page.')}
  say(msg.join(' '),bad);if(next.length&&(!location.hash||location.hash==='#home'))location.hash='app'}
 const download=()=>{const u=URL.createObjectURL(new Blob([JSON.stringify(data,null,1)],{type:'application/json'})),l=document.createElement('a');l.href=u;l.download=a.name.replace(/\W+/g,'_')+'.json';l.click();setTimeout(()=>URL.revokeObjectURL(u),1000)}
 const save=(text,name)=>{const u=URL.createObjectURL(new Blob([text])),l=document.createElement('a');l.href=u;l.download=name;l.click();setTimeout(()=>URL.revokeObjectURL(u),1000)}
 const clear=()=>{if(!window.confirm('Delete all uploaded data from this browser?'))return;try{localStorage.removeItem(STORE)}catch{}setItems([]);setActive(0);location.hash='home'}
 const toast=toasts&&<div role="status" className={'toast '+(toasts.bad?'bad':'')} onClick={()=>setToast(null)}>{toasts.text}</div>
 if(!data||!view||view==='home')return <><Landing onFile={onFile} busy={busy} hasData={!!data} onTemplate={()=>{const l=document.createElement('a');l.href=template;l.download='template.xlsx';l.click()}}/>{toast}</>
 return <div onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();onFile([...e.dataTransfer.files])}}>
  <C.Header items={items} active={active} pick={i=>{setActive(i);setVer(v=>v+1)}} cur={cur} setCur={setCur} onFile={onFile} onDownload={download} busy={busy}/>
  {toast}
  <main><C.CompanyHeader a={a} data={data}/>
   <section className="split" id="story"><C.OneMinuteStory text={story(a)}/><C.KPIGrid a={a} cur={cur}/></section>
   <C.DataQualitySection a={a} fix={fix} setFix={setFix}/>
   <section className="split wide"><C.FinancialChart a={a} cur={cur}/><C.YearTimeline a={a}/></section>
   <section className="grid3" id="details"><C.LeadershipCard a={a}/><C.ShareCapitalCard a={a} data={data}/><C.BorrowingsCard a={a}/></section>
   <C.FilingAuditLog key={ver} rows={a.rows}/><button className="btn clear" onClick={clear}>Delete uploaded data</button></main><C.Footer/></div>}
