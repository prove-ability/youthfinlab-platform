import {readFileSync,readdirSync} from "node:fs";
const read=(name:string)=>readFileSync("prompts/"+name,"utf8").replace(/\r\n?/g,"\n");
const esc=(s:string)=>s.replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;");
const fill=(s:string,v:Record<string,string>)=>s.replace(/__([A-Z]+)__/g,(_,k)=>v[k]);

export function promptPages(hash:(s:string)=>string){
  const template=read("template.html"), step=read("step.html");
  const css=hash(template.split("<style>")[1].split("</style>")[0]);
  const js=hash(template.split("<script>")[1].split("</script>")[0]);
  const pages:Record<string,object>={};
  for(const file of readdirSync("prompts").filter(f=>f.endsWith(".txt"))){
    if(!/^[a-z0-9]+(-[a-z0-9]+)*\.txt$/.test(file)) throw Error(file);
    const path="/prompts/"+file.slice(0,-4);
    const raw=read(file), contents=raw.trim();
    const [heading,intro,...parts]=contents.split(/\n{2,}/);
    let count=0;
    const body=parts.map(part=>{
      const m=part.match(/^(\d{2}) +([^\n]+)\n([\s\S]+)$/);
      if(!m)return "<aside>"+esc(part)+"</aside>";
      const [,id,label,text]=m;
      if(Number(id)!==++count)throw Error(file+" 단계 번호 오류");
      return fill(step,{ID:id,LABEL:esc(label),TEXT:esc(text)});
    }).join("\n");
    if(!count||!intro)throw Error(file);
    const html=fill(template,{TITLE:esc(heading.replace(/^PROVE *\/ */,"")),PATH:path,COUNT:String(count),INTRO:esc(intro),BODY:body,ALL:esc(contents)});
    pages[path]={html,raw,css,js};
  }
  return pages;
}
