'use strict';
const fs=require('node:fs'),path=require('node:path');
function read(file){
  if(!file)return[];
  try {const data=JSON.parse(fs.readFileSync(file,'utf8'));return Array.isArray(data)?data.slice(0,500):[];}
  catch(e){if(e.code!=='ENOENT')console.warn('[Watchify] Room restore skipped:',e.message);return[];}
}
function write(file,rooms){
  if(!file)return;
  const target=path.resolve(file),dir=path.dirname(target);
  fs.mkdirSync(dir,{recursive:true});
  const temp=target+'.tmp-'+process.pid;
  try{
    fs.writeFileSync(temp,JSON.stringify(rooms),{mode:0o600,flag:'w'});
    fs.renameSync(temp,target);
  }catch(error){try{fs.unlinkSync(temp);}catch{} throw error;}
}
module.exports={read,write};
