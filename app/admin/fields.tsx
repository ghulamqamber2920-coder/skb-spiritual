"use client";
import { useState } from "react";
import { Photo } from "@/cms/media";
import { Pair, hex, Site } from "@/cms/model";
export function Field({ name,value,set,type="text",options }: {name:string;value:string;set:(v:string)=>void;type?:string;options?:string[]}) {
 const props={value,onChange:(e:{target:{value:string}})=>set(e.target.value)};
 return <label>{name}{options?<select {...props}>{options.map(o=><option key={o}>{o}</option>)}</select>:type==="long"?<textarea {...props}/>:<input {...props} type={type}/>}</label>;
}
export function Both({name,value,set}:{name:string;value:Pair;set:(v:Pair)=>void}) {
 return <fieldset className="translation"><legend>{name} <small>{value.en.trim()&&value.ur.trim()?"✓ 2/2":value.en.trim()||value.ur.trim()?"1/2":"0/2"}</small></legend>{(["en","ur"] as const).map(l=><textarea key={l} aria-label={name+" "+l} dir={l==="ur"?"rtl":"ltr"} lang={l} placeholder={l==="ur"?"اردو":"English"} value={value[l]} onChange={e=>set({...value,[l]:e.target.value})}/>)}</fieldset>;
}
export function Check({name,value,set}:{name:string;value:boolean;set:(v:boolean)=>void}) {return <label className="check"><input type="checkbox" checked={value} onChange={e=>set(e.target.checked)}/>{name}</label>}
export function Color({name,value,set}:{name:string;value:string;set:(v:string)=>void}) {return <label>{name}<span className="swatch"><input type="color" value={hex.test(value)?value:"#ffffff"} onChange={e=>set(e.target.value)}/><input value={value} placeholder="Inherit" onChange={e=>set(e.target.value)}/></span></label>}
export function Pick({name="Image",site,value,set}:{name?:string;site:Site;value:string;set:(v:string)=>void}) {
 const [open,toggle]=useState(false),[query,search]=useState("");
 const selected=site.media.find(m=>m.id===value);
 const options=site.media.filter(m=>[m.alt.en,m.alt.ur,m.id].some(s=>s.toLowerCase().includes(query.toLowerCase())));
 return <div className="photo-picker"><div className="photo-picker-title"><strong>{name}</strong><button type="button" onClick={()=>toggle(!open)}>{open?"Close photo library":"Choose photo"}</button></div>
 {selected?<div className="chosen-photo"><Photo id={selected.id} alt={selected.alt.en||selected.id} width={320} height={180}/><span>{selected.alt.en||selected.id}</span><button type="button" onClick={()=>set("")}>Remove photo</button></div>:<p className="no-photo">No photo selected</p>}
 {open&&<div className="photo-picker-dialog"><input type="search" aria-label="Search photos" placeholder="Search photos…" value={query} onChange={e=>search(e.target.value)}/><div className="photo-picker-grid">{options.map(m=><button type="button" className={m.id===value?"chosen":""} aria-pressed={m.id===value} key={m.id} onClick={()=>{set(m.id);toggle(false)}}><Photo id={m.id} alt={m.alt.en||m.id} width={160} height={100}/><span>{m.alt.en||m.id}</span></button>)}</div>{options.length===0&&<p>No matching photos. Upload one in Media Library.</p>}</div>}
 </div>;
}
export function Contrast({a,b}:{a:string;b:string}) {
 function lum(c:string){return [1,3,5].reduce((sum,k,i)=>{const v=parseInt(c.slice(k,k+2),16)/255;return sum+[0.2126,0.7152,0.0722][i]*(v<=0.04045?v/12.92:((v+0.055)/1.055)**2.4)},0.05)}
 if(!hex.test(a)||!hex.test(b))return null;
 const ratio=Math.max(lum(a),lum(b))/Math.min(lum(a),lum(b));
 return <span className="sample" style={{background:b,color:a}}>Aa · {ratio.toFixed(2)} {ratio<4.5?"Low contrast":"Pass"}</span>;
}
