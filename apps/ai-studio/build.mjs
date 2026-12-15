import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {COMPANY} from '../../packages/brand/src/index.ts';

const read = path=>readFileSync(path,'utf8');
const page = read('index.html')
  .replace(/{{(\w+)}}/g,(_,key)=>COMPANY[key])
  .replace('/*css*/',()=>read('style.css'))
  .replace('/*js*/',()=>read('client.js'));
mkdirSync('dist',{recursive:true});
writeFileSync('dist/_worker.js',read('worker.js').replace("/*html*/''",()=>JSON.stringify(page)));
