'use strict';
const {spawn} = require('node:child_process');
const {core} = require('./rust-core');
const {binary} = require('./storage-worker');

function cleanBandwidth(raw) {
  const limit = n => core && typeof n === 'number' ? core.rate(n) : Number.isSafeInteger(n) && n >= 0 && n <= 1048576 ? n : 0;
  return {download:limit(raw?.download),upload:limit(raw?.upload)};
}

function startRelay(port, limits, file=binary()) {
  return new Promise((resolve,reject)=>{
    const {download,upload}=cleanBandwidth(limits);
    if (!Number.isInteger(port) || port < 1 || port > 65535 || !(download||upload)) {
      return reject(new Error('BANDWIDTH_UNAVAILABLE'));
    }
    const child=spawn(file,['--bandwidth',String(port),String(download),String(upload)],{
      windowsHide:true, stdio:['pipe','pipe','ignore'], env:{SystemRoot:process.env.SystemRoot}
    });
    let ready=false, closed=false, message='';
    const close=()=>{
      if(closed) return;
      closed=true;
      clearTimeout(timer);
      child.stdin.destroy();
      child.kill();
    };
    function fail() {
      if(closed) return;
      close();
      if(!ready) reject(new Error('BANDWIDTH_UNAVAILABLE'));
    }
    const timer=setTimeout(fail,5000);
    child.once('error',fail);
    child.once('exit',fail);
    child.stdin.on('error',fail);
    child.stdout.on('error',fail);
    child.stdout.on('data',data=>{
      if(closed || ready) return;
      message+=data.toString('ascii');
      if(message.length>32) return fail();
      if(!message.includes('\n')) return;
      const match=/^bandwidth-v1 ([1-9]\d{0,4})\r?\n$/.exec(message);
      if(!match || +match[1]>65535 || +match[1]===port) return fail();
      ready=true;
      clearTimeout(timer);
      resolve({port:+match[1],close});
    });
  });
}

module.exports={cleanBandwidth,startRelay};
