const {test}=require('node:test');
const assert=require('node:assert/strict');
const {once}=require('node:events');
const http=require('node:http');
const net=require('node:net');
const {profileBridge}=require('../main');

async function request(route,line) {
  const s=net.connect(route.port,'127.0.0.1');
  s.setTimeout(5000,()=>s.destroy(new Error('timeout')));
  s.write(line+' HTTP/1.1\r\nHost: fixture.invalid\r\nConnection: close\r\n\r\n');
  let result='';
  for await (const data of s) result+=data;
  return result;
}

test('capped profile inherits the system proxy for CONNECT and HTTP without local DNS', {timeout:12000,skip:!process.env.REQUIRE_RUST&&!require('node:fs').existsSync(require('../storage-worker').binary())},async t=>{
  const destinations=[];
  const upstream=http.createServer((req,res)=>{
    destinations.push(req.url);
    res.end('fixture');
  });
  upstream.on('connect',(req,socket)=>{
    destinations.push(req.url);
    socket.end('HTTP/1.1 200 Connection Established\r\n\r\n');
  });
  upstream.listen(0,'127.0.0.1');
  await once(upstream,'listening');
  t.after(()=>upstream.close());
  const lookups=[];
  const resolver=async url=>{
    lookups.push(url);
    return 'PROXY 127.0.0.1:'+upstream.address().port+'; DIRECT';
  };
  const dns=t.mock.method(require('node:dns').promises,'lookup',async()=>[{family:4,address:'198.18.0.1'}]);
  const route=await profileBridge(null,{download:512},resolver);
  t.after(()=>route.close());
  assert.match(await request(route,'CONNECT fixture.invalid:443'),/^HTTP\/1.1 200 /);
  assert.match(await request(route,'GET http://fixture.invalid/path'),/fixture/);
  assert.match(await request(route,'CONNECT 127.0.0.1:443'),/^HTTP\/1.1 403 /);
  assert.deepEqual(destinations,['fixture.invalid:443','http://fixture.invalid/path']);
  assert.equal(lookups.length,2);
  assert.equal(dns.mock.callCount(),0);
});

test('explicit proxy takes precedence over system settings',async t=>{
  const server=http.createServer((req,res)=>res.end('dedicated'));
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  t.after(()=>server.close());
  const resolver=t.mock.fn(async()=>{throw new Error('unexpected system lookup');});
  const route=await profileBridge({type:'http',host:'127.0.0.1',port:server.address().port},{},resolver);
  t.after(()=>route.close());
  assert.match(await request(route,'GET http://fixture.invalid/test'),/dedicated/);
  assert.equal(resolver.mock.callCount(),0);
});

test('DIRECT still checks resolved addresses, unsupported proxies never fall back to direct',async t=>{
  const dns=t.mock.method(require('node:dns').promises,'lookup',async()=>[{family:4,address:'127.0.0.1'}]);
  const {createProxyBridge}=require('../main');
  let answer='DIRECT';
  const route=await createProxyBridge(null,async()=>answer);
  t.after(()=>route.close());
  assert.match(await request(route,'CONNECT fixture.invalid:443'),/^HTTP\/1.1 502 /);
  assert.equal(dns.mock.callCount(),1);
  answer='UNKNOWN localhost:8000; DIRECT';
  assert.match(await request(route,'CONNECT fixture.invalid:443'),/^HTTP\/1.1 502 /);
  assert.equal(dns.mock.callCount(),1);
});
