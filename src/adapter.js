// Maps the ways different sources name things onto one schema. Original records are never changed.
const FIELDS={id:['srn','filing_id'],form:['form_type','type','e_form'],filed:['filed_date','date_of_filing','filing_date','date'],financial_year:['fy','year'],unit:['units','currency_unit'],revenue:['turnover','total_revenue','revenue_from_operations'],profit:['pat','net_profit','profit_after_tax'],shareholders:['members','no_of_shareholders'],raised_inr:['amount_raised'],amount_inr:['charge_amount','loan_amount'],lender:['charge_holder','bank'],name:['director_name'],capital_inr:['initial_capital']}
const FORMS=[[/aoc.?4|financial statement|annual accounts|^accounts$/i,'Accounts'],[/mgt.?7|annual return/i,'Annual return'],[/inc.?(32|7|2)\b|spice|incorporation/i,'Incorporation'],[/pas.?3|allotment/i,'Share allotment'],[/chg.?4|loan repaid|satisfaction/i,'Loan repaid'],[/chg.?1|loan registered|charge creat/i,'Loan registered'],[/director (left|resign|cessation)|resignation/i,'Director left'],[/director (join|appoint)|appointment/i,'Director joined']]
const UNITS={rupees:'rupees',rupee:'rupees',inr:'rupees','₹':'rupees',thousands:'thousands',thousand:'thousands',lakhs:'lakhs',lakh:'lakhs',lacs:'lakhs',lac:'lakhs',millions:'millions',million:'millions',crores:'crores',crore:'crores',cr:'crores'}
const num=v=>{if(typeof v!=='string')return v;const t=v.trim().replace(/[,₹\s]/g,'').replace(/^\((.*)\)$/,'-$1');return t===''?undefined:isNaN(+t)?v:+t}
export function normalise(src,i=0){
 const f={};for(const[k,v]of Object.entries(src))if(v!==''&&v!=null)f[k.trim().toLowerCase().replace(/[\s-]+/g,'_')]=v
 for(const[k,al]of Object.entries(FIELDS))for(const a of al)if(f[k]==null&&f[a]!=null){f[k]=f[a];delete f[a]}
 if(f.form)f.form=FORMS.find(([re])=>re.test(f.form))?.[1]||f.form
 const d=/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/.exec(f.filed||'');if(d)f.filed=`${d[3]}-${d[2].padStart(2,'0')}-${d[1].padStart(2,'0')}`
 const y=/^(?:FY\s*)?(\d{4})\s*[-–/]\s*(\d{2}|\d{4})$/i.exec(f.financial_year||'');if(y)f.financial_year=`${y[1]}-${y[2].slice(-2)}`
 if(f.unit)f.unit=UNITS[String(f.unit).toLowerCase().trim()]||f.unit
 for(const k of['revenue','profit','shareholders','shares','raised_inr','amount_inr','capital_inr'])if(f[k]!=null)f[k]=num(f[k])
 if(f.directors)f.directors=(Array.isArray(f.directors)?f.directors:String(f.directors).split(';')).map(n=>(n.name||n).trim()).filter(Boolean)
 f.id=f.id||`ROW-${i+1}`
 return f
}
const HEADS={'filing id':'id','form type':'form','date filed':'filed','financial year':'financial_year',unit:'unit',revenue:'revenue','profit or loss':'profit',shareholders:'shareholders','shares issued':'shares','amount raised':'raised_inr',lender:'lender','loan amount':'amount_inr','director name':'name','directors at incorporation':'directors','initial capital':'capital_inr',note:'note'}
const COMPANY={'company name':'company',cin:'cin','company status':'status','authorised capital':'authorized_capital_inr','paid-up capital':'paid_up_capital_inr'}
const label=v=>String(v??'').replace(/\(₹\)|\*/g,'').trim().toLowerCase()
// Rows of the Excel template: company details first, then the filings table.
export function fromRows(rows){
 const top=rows.findIndex(r=>r.some(c=>label(c)==='form type'))
 if(top<0)throw Error('This is not the FileSure template: the “Form type” column is missing.')
 const out={filings:[]}
 for(const r of rows.slice(0,top)){const k=COMPANY[label(r[0])],v=r.slice(1).find(c=>c!=null&&c!=='');if(k&&v!=null)out[k]=k.endsWith('_inr')?+String(v).replace(/[,₹\s]/g,''):String(v).trim()}
 const keys=rows[top].map(c=>HEADS[label(c)])
 for(const r of rows.slice(top+1)){const o={};r.forEach((c,i)=>{if(keys[i]&&c!=null&&c!=='')o[keys[i]]=c instanceof Date?c.toISOString().slice(0,10):c});if(Object.keys(o).length)out.filings.push(o)}
 if(!out.company)throw Error('Enter the company name at the top of the template.')
 if(!out.filings.length)throw Error('The template has no filing rows yet.')
 return out
}
export function fromCsv(text){
 const rows=[[]];let cell='',q=false
 for(let i=0;i<text.length;i++){const c=text[i]
  if(q){if(c==='"'){if(text[i+1]==='"'){cell+='"';i++}else q=false}else cell+=c}
  else if(c==='"')q=true;else if(c===','){rows.at(-1).push(cell);cell=''}else if(c==='\n'){rows.at(-1).push(cell);cell='';rows.push([])}else if(c!=='\r')cell+=c}
 rows.at(-1).push(cell)
 const [head,...body]=rows.filter(r=>r.some(c=>c.trim()))
 if(!body?.length)throw Error('The CSV has no filing rows under its header.')
 const keys=head.map(h=>h.replace(/^\uFEFF/,'').trim().toLowerCase()),out={filings:[]}
 for(const r of body){const o=Object.fromEntries(keys.map((k,i)=>[k,r[i]?.trim()||undefined]));for(const k of['company','cin','status']){if(o[k]){if(out[k]&&out[k]!==o[k]&&k==='company')throw Error('One CSV file must hold one company only.');out[k]=o[k]}delete o[k]}out.filings.push(JSON.parse(JSON.stringify(o)))}
 return out
}
