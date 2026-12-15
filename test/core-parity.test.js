const {test}=require('node:test');
const assert=require('node:assert/strict');
const {spawnSync}=require('node:child_process');
const {core}=require('../rust-core');
const api=require('../main');

function run() {
  const values=['\ud800','\u0085','\uFEFF سلام ','🎨'.repeat(40),'a'.repeat(59)+'🥝','\x7f','a\tb\r\nc\0',
    '#FA1234','##123456',' READY ','REVIEW','active','archived','p2','a,b، c','a'.repeat(128),'a'.repeat(129),
    ...Array.from({length:128},(_,i)=>String.fromCharCode(i))];
  return [
    values.map(v=>[api.cleanName(v),api.cleanGroup(v),api.cleanTags(v),api.cleanNotes(v),api.cleanColor(v),
      api.cleanStatus(v),api.isValidProfileId(v),api.cleanProxy({host:v,port:443})]),
    Array.from({length:65536},(_,n)=>n).filter(api.isAllowedBridgePort),
    api.snapshotRecords(['p2','10','p2','0','01','p3'].map(profileId=>({profileId}))),
    ['127.0.0.1','::1','localhost:39145','127.0.0.1:39145'].map(h=>[api.isLocalAddress(h),api.isAllowedApiHostHeader(h,39145)]),
    [9,9999,10000,210000,1000000,1000001,4295177296].map(iterations=>api.validBundleParameters({kdf:'pbkdf2-sha256',iterations},16,12,16))
  ];
}
if(process.env.JOZMOZ_COMPARE_FIXTURES==='1'){
  process.stdout.write(JSON.stringify(run()));
}else{
  test('compiled Rust bindings match original host for fields, ports, policies and sessions',{skip:!core},()=>{
    const child=spawnSync(process.execPath,[__filename],{
      env:{...process.env,JOZMOZ_COMPARE_FIXTURES:'1',JOZMOZ_RUST_CORE:'0'},encoding:'utf8'
    });
    assert.equal(child.status,0,child.stderr);
    assert.deepEqual(run(),JSON.parse(child.stdout));
  });
}
