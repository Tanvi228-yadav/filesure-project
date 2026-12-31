import {Upload,Hexagon,FileText} from 'lucide-react'
export default function Landing({onFile,onTemplate,busy,hasData}){
 return <div className="home" onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();onFile([...e.dataTransfer.files])}}>
  <header><span className="brand"><span className="logo"><Hexagon size={30} strokeWidth={2.5}/><FileText size={12}/></span><b>FileSure</b></span>{hasData&&<a className="btn primary" href="#app">Open dashboard</a>}</header>
  <section className="hero"><h1>Every company filing, turned into one clear story</h1><p>Upload a company’s filing records in our Excel template or as JSON.</p>
   <label className="btn primary big"><Upload size={22}/>{busy?'Reading…':'Select filing files'}<input type="file" accept=".xlsx,.json,.csv" multiple onChange={e=>{onFile([...e.target.files]);e.target.value=''}}/></label>
   <small>or drop files here. <button className="link" onClick={onTemplate}>Download the template</button></small></section></div>}
