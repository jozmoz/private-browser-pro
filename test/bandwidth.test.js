const {test} = require('node:test');
const assert = require('node:assert/strict');
const net = require('node:net');
const {once} = require('node:events');
const {performance} = require('node:perf_hooks');
const { startRelay, cleanBandwidth } = require('../bandwidth');
const { createProxyBridge } = require('../main');
const { binary } = require('../storage-worker');
const options = {timeout:15000, skip: !process.env.REQUIRE_RUST && !require('node:fs').existsSync(binary())};

async function fixture(t, onConnection) {
  const server = net.createServer(socket => {
    socket.on('error',()=>{});
    onConnection(socket);
  });
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  t.after(()=>server.close());
  return server.address().port;
}

async function transfer(port, uploadBytes=0) {
  const socket = net.connect(port,'127.0.0.1');
  if(uploadBytes) socket.write(Buffer.alloc(uploadBytes,7));
  let bytes=0;
  for await (const data of socket) bytes+=data.length;
  return bytes;
}

test('limits are whole KiB/s, zero for unrestricted, no coercion',()=>{
  assert.deepEqual(cleanBandwidth(null),{download:0,upload:0});
  assert.deepEqual(cleanBandwidth({download:42,upload:128,extra:true}),{download:42,upload:128});
  for (const v of [-1,1.5,Infinity,NaN,'70',true,1048577]) {
    assert.deepEqual(cleanBandwidth({download:v,upload:v}),{download:0,upload:0});
  }
});

for (const direction of ['download','upload']) {
  test('aggregate '+direction+' across two connections with an independent profile',options,async t=>{
    const down=direction==='download';
    const port=await fixture(t,socket=>{
      if (down) return socket.end(Buffer.alloc(32768,7));
      let n=0;
      socket.on('data',data=>{ n+=data.length; if(n===32768)socket.end('ok'); });
    });
    const start=async rate=>{
      const relay=await startRelay(port,cleanBandwidth({[direction]:rate}));
      t.after(()=>relay.close());
      return relay.port;
    };
    const slow=await start(64), fast=await start(512);
    const pair=async p=>{
      const at=performance.now();
      const results=await Promise.all([transfer(p,down?0:32768),transfer(p,down?0:32768)]);
      assert.deepEqual(results,down?[32768,32768]:[2,2]);
      return performance.now()-at;
    };
    const [a,b]=await Promise.all([pair(slow),pair(fast)]);
    console.log(direction,'64KiB 64 vs 512 KiB/s',a.toFixed(1),b.toFixed(1),'ms');
    assert.ok(a>=975 && a<3500);
    assert.ok(b>=112 && b<a*.75);
  });
}

test('anonymous direct bridge blocks private targets',async t=>{
  const bridge=await createProxyBridge(null);
  t.after(()=>bridge.close());
  for(const request of ['CONNECT 127.0.0.1:443','GET http://127.0.0.1/']){
    const socket=net.connect(bridge.port,'127.0.0.1');
    socket.write(request+' HTTP/1.1\r\nHost: 127.0.0.1\r\n\r\n');
    const [response]=await once(socket,'data');
    socket.destroy();
    assert.match(response.toString(),/^HTTP\/1.1 403 /);
  }
});

test('missing relay fails closed',async()=>{
  await assert.rejects(startRelay(12345,{download:1,upload:0},require('node:path').join(__dirname,'does-not-exist.exe')),/BANDWIDTH_UNAVAILABLE/);
});

test('profile route keeps authenticated HTTP CONNECT and rates in series',options,async t=>{
  const {profileBridge}=require('../main');
  assert.equal(await profileBridge(null,{}),null);
  let authenticated=false;
  const port=await fixture(t,socket=>{
    let request='';
    socket.on('data',data=>{
      request+=data.toString();
      if(!request.includes('\r\n\r\n')) return;
      authenticated=request.includes('Proxy-Authorization: Basic '+Buffer.from('fixture:example').toString('base64'));
      socket.write('HTTP/1.1 200 OK\r\n\r\n');
      socket.end(Buffer.alloc(32768,1));
    });
  });
  const route=await profileBridge({host:'127.0.0.1',port,username:'fixture',password:'example',type:'http'},{download:64});
  t.after(()=>route.close());
  const started=performance.now();
  const socket=net.connect(route.port,'127.0.0.1');
  socket.write('CONNECT example.test:443 HTTP/1.1\r\nHost: example.test:443\r\n\r\n');
  const chunks=[];
  for await(const chunk of socket) chunks.push(chunk);
  const data=Buffer.concat(chunks);
  assert.ok(authenticated);
  assert.equal(data.length-data.indexOf('\r\n\r\n')-4,32768);
  assert.ok(performance.now()-started>=480);
});

test('direct route rejects private DNS results before connecting',async t=>{
  const {directAddress}=require('../main');
  t.mock.method(require('node:dns').promises,'lookup',async()=>[{family:4,address:'127.0.0.1'}]);
  await assert.rejects(directAddress('fixture.example',443),/BLOCKED/);
});
