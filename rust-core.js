'use strict';
const path=require('node:path');
const fs=require('node:fs');
const packaged=__dirname.includes('.asar');
const folder=packaged?path.join(process.resourcesPath,'core'):path.join(__dirname,'target','core');
const enabled=process.env.JOZMOZ_RUST_CORE!=='0';
const available=fs.existsSync(path.join(folder,'jozmoz.js'));
if(enabled && !available && (packaged || process.env.REQUIRE_RUST)) throw new Error('Missing Rust core');
const core=enabled && available ? require(path.join(folder,'jozmoz.js')) : null;

// Preserve JS strings with existing unmatched surrogate code units on the
// original path. A Rust-generated truncated surrogate is returned losslessly.
function text(value){
  return !!core && typeof value==='string' && value.length<=65536 && value.isWellFormed();
}
module.exports={core,text};
