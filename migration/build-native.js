'use strict';
const {spawnSync}=require('node:child_process');
const tool=process.env.WASM_BINDGEN || 'wasm-bindgen';
function run(file,args){
  const result=spawnSync(file,args,{stdio:'inherit',windowsHide:true});
  if(result.error) throw result.error;
  if(result.status!==0) process.exit(result.status || 1);
}
run('cargo',['build','--locked','--release','--bin','jozmoz-worker']);
run('cargo',['build','--locked','--release','--package','jozmoz','--target','wasm32-unknown-unknown','--lib']);
run(tool,['--target','nodejs','--no-typescript','--out-dir','target/core','target/wasm32-unknown-unknown/release/jozmoz.wasm']);
