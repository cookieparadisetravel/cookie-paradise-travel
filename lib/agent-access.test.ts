import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { z } from "zod";
import { databaseFixture, loadModule } from "../test-support/lead-fixture.ts";
import { loadSalesModules } from "../test-support/sales-fixture.ts";
import * as prospectSchemas from "./web-prospects.ts";
import * as departures from "./trip-availability.ts";
import * as bodyHelpers from "./lead-request.ts";

async function fixture() {
  const f = databaseFixture(), runtime = {DB:f.db};
  const access = await loadModule<typeof import('./agent-access')>('lib/agent-access.ts',{'cloudflare:workers':{env:runtime}});
  const guideStorage = await loadModule<typeof import('./trip-guide-storage')>('lib/trip-guide-storage.ts',{'cloudflare:workers':{env:runtime}});
  const history = await loadModule<typeof import('./followup-history')>('lib/followup-history.ts',{'cloudflare:workers':{env:runtime},'./trip-guide-storage':guideStorage});
  const {sales} = await loadSalesModules(runtime,history);
  const tools = await loadModule<typeof import('./agent-tools')>('lib/agent-tools.ts',{
    zod:{z},'cloudflare:workers':{env:runtime},'./inquiry-sales':sales,'./web-prospect-service':{loadProspectDashboard:async()=>({prospects:[{id:'p',title:'Vietnam',notes:'Passport A1234567',token:'secret'}],page:1,total:1}),createProspect:async()=> 'p',updateProspect:async()=>{}},'./web-prospects':prospectSchemas,'./trip-availability.ts':departures,'./welcome-credit-service':{listCredits:async()=>[]},
  });
  const route = await loadModule<typeof import('../app/api/agent/mcp/route')>('app/api/agent/mcp/route.ts',{'@/lib/agent-access':access,'@/lib/agent-tools':tools,'@/lib/lead-request':bodyHelpers});
  const credential = await access.createAgentCredential('owner@example.test');
  const request=(body:unknown,token=credential.token,extra:Record<string,string>={})=>new Request('https://example.test/api/agent/mcp',{method:'POST',headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json',Accept:'application/json, text/event-stream',...extra},body:JSON.stringify(body)});
  const call=(name:string,args:unknown={})=>route.POST(request({jsonrpc:'2.0',id:1,method:'tools/call',params:{name,arguments:args}}));
  return {...f,access,tools,route,credential,request,call,sales};
}

test('agent credentials are hashed, expiring, immediately revocable and rotate atomically',async()=>{
 const f=await fixture();const original=f.credential;
 const row=f.sqlite.prepare('SELECT * FROM agent_credentials').get()!;
 assert.equal(row.token_hash,await f.access.hashAgentToken(original.token));assert.ok(!JSON.stringify(row).includes(original.token));
 assert.ok(await f.access.authenticateAgent(f.request({})));
 assert.equal(await f.access.authenticateAgent(f.request({},'invalid')),null);
 const second=await f.access.createAgentCredential('owner@example.test');
 assert.equal(await f.access.authenticateAgent(f.request({})),null);
 assert.ok(await f.access.authenticateAgent(f.request({},second.token)));
 await f.access.revokeAgentCredential(second.id);
 assert.equal(await f.access.authenticateAgent(f.request({},second.token)),null);
 const third=await f.access.createAgentCredential('owner@example.test');
 f.sqlite.prepare("UPDATE agent_credentials SET expires_at='2000-01-01T00:00:00Z' WHERE id=?").run(third.id);
 assert.equal(await f.access.authenticateAgent(f.request({},third.token)),null);f.sqlite.close();
});

test('unauthenticated, query-token and cross-origin requests cannot list tools or read data',async()=>{
 const f=await fixture();
 assert.equal((await f.route.POST(f.request({},''))).status,401);
 assert.equal((await f.route.GET(new Request('https://example.test/api/agent/mcp?token='+f.credential.token))).status,401);
 assert.equal((await f.route.POST(f.request({},f.credential.token,{Origin:'https://evil.test'}))).status,403);
 assert.equal((await f.route.GET(new Request('https://example.test/api/agent/mcp',{headers:{Authorization:'Bearer '+f.credential.token}}))).status,405);
 const initialized=await f.route.POST(f.request({jsonrpc:'2.0',id:1,method:'initialize',params:{protocolVersion:'2025-11-25'}}));
 assert.equal((await initialized.json() as any).result.protocolVersion,'2025-11-25');
 assert.equal((await f.route.POST(f.request({jsonrpc:'2.0',method:'notifications/initialized'}))).status,202);
 assert.equal((await f.route.POST(f.request([],f.credential.token))).status,400);
 assert.equal((await f.route.POST(f.request({},f.credential.token,{'mcp-protocol-version':'unknown'}))).status,400);
 f.sqlite.close();
});

test('unknown tools and injected fields cannot reach invoice, visa, SQL or owner actions',async()=>{
 const f=await fixture();
 for(const name of ['create_invoice','get_passport','visa_information','send_booking_invitation','run_sql','fetch','create_key','__proto__','constructor']) {
  const body:any=await (await f.call(name,{sql:'SELECT * FROM visa_information_documents'})).json();assert.equal(body.error.code,-32602);
 }
 for(const args of [{id:'b_1',stage:'reserved'},{id:'b_1',stage:'booking_in_progress'},{id:'b_1',stage:'considering',automatedBookingStatus:'ready'}]) assert.throws(()=>f.tools.parseAgentTool('set_inquiry_stage',args));
 assert.throws(()=>f.tools.parseAgentTool('update_contact',{id:'b_1',name:'A',phone:'8125551234',passportNumber:'A1234'}));
 assert.throws(()=>f.tools.parseAgentTool('add_note',{id:'b_1',submissionId:crypto.randomUUID(),body:'Passport number A1234567'}));
 const source=readFileSync(new URL('./agent-tools.ts',import.meta.url),'utf8');
 assert.doesNotMatch(source,/from ["'][^"']*(?:visa-information|booking-automation|booking-invoice|square|payment-preference|autopay|owner-auth)/);
 assert.doesNotMatch(source,/SELECT\s+\*/i);
 assert.equal(f.sqlite.prepare('SELECT count(*) n FROM agent_activity').get()!.n,0);
 f.sqlite.close();
});

test('reads omit passport data, private links, date of birth, financial secrets and future columns',async()=>{
 const f=await fixture();
 f.sqlite.prepare(`INSERT INTO booking_requests(id,trip_slug,full_name,email,departure,room_preference,party_size,square_environment,notes,square_deposit_invoice_url,automated_booking_error) VALUES(1,'tour','Alex','alex@example.test','2027-06-01','shared',1,'production','Passport CANARY-SECRET','https://secret.test/pay','PRIVATE_ERROR')`).run();
 f.sqlite.prepare(`INSERT INTO travelers(id,booking_request_id,first_name,last_name,email,date_of_birth) VALUES(1,1,'Alex','Traveler','alex@example.test','1990-01-01')`).run();
 await f.sales.getSalesProcess('b_1');
 await f.sales.saveSalesNote((await f.sales.getSalesProcess('b_1'))!,{id:crypto.randomUUID(),body:'Passport CANARY-NOTE'},'owner@example.test');
 const response:any=await (await f.call('get_inquiry',{id:'b_1'})).json();assert.equal(response.result.isError,false);
 const output=JSON.stringify(response);assert.match(output,/alex@example.test/);assert.match(output,/Private information withheld/);
 for(const value of ['CANARY-SECRET','CANARY-NOTE','https://secret.test/pay','PRIVATE_ERROR','1990-01-01','date_of_birth','square_deposit_invoice_url'])assert.ok(!output.includes(value),value);
 const prospect=JSON.stringify(await (await f.call('list_prospects')).json());assert.ok(!prospect.includes('A1234567'));assert.ok(!prospect.includes('secret'));
 const projected=f.tools.agentProjection({id:1,passportNumber:'hidden',futureSecret:'hidden'},['id']);assert.deepEqual(projected,{id:1});
 f.sqlite.close();
});

test('permitted writes update shared records, attribute notes to Grok and never activate billing',async()=>{
 const f=await fixture();
 f.sqlite.prepare(`INSERT INTO booking_requests(id,trip_slug,full_name,email,departure,room_preference,party_size,square_environment) VALUES(1,'tour','Alex','alex@example.test','2027-06-01','shared',1,'production')`).run();
 const before=f.sqlite.prepare('SELECT automated_booking_status,square_deposit_invoice_status,booking_intent,installment_autopay_authorized FROM booking_requests WHERE id=1').get();
 for(const [name,args] of [['update_contact',{id:'b_1',name:'Alex New',phone:'8125551234'}],['set_follow_up',{id:'b_1',nextAction:'Discuss flights',dueDate:'2027-01-10'}],['set_inquiry_stage',{id:'b_1',stage:'considering'}],['add_note',{id:'b_1',submissionId:crypto.randomUUID(),body:'Prefers a morning call.'}]] as const) {
  const body:any=await (await f.call(name,args)).json();assert.equal(body.result.isError,false,JSON.stringify(body));
 }
 const sale=await f.sales.getSalesProcess('b_1');assert.equal(sale!.name,'Alex New');assert.equal(sale!.nextAction,'Discuss flights');assert.equal(sale!.stage,'considering');
 const note=f.sqlite.prepare('SELECT created_by FROM inquiry_sales_notes').get();assert.equal(note!.created_by,'agent:Grok:'+f.credential.id);
 assert.deepEqual(f.sqlite.prepare('SELECT automated_booking_status,square_deposit_invoice_status,booking_intent,installment_autopay_authorized FROM booking_requests WHERE id=1').get(),before);
 assert.equal(f.sqlite.prepare("SELECT count(*) n FROM agent_activity WHERE outcome='succeeded'").get()!.n,4);
 assert.equal(f.sqlite.prepare("SELECT count(*) n FROM agent_activity").get()!.n,4);
 const audit=JSON.stringify(f.sqlite.prepare('SELECT * FROM agent_activity').all());assert.ok(!audit.includes(f.credential.token));assert.ok(!audit.includes('Prefers a morning call'));
 f.sqlite.prepare("UPDATE booking_requests SET status='closed' WHERE id=1").run();
 assert.equal((await (await f.call('set_inquiry_stage',{id:'b_1',stage:'new'})).json() as any).result.isError,true);
 const overview=await f.access.agentAccessOverview();
 assert.equal(overview.activity.length,5);
 assert.equal(overview.activity[0].outcome,'failed');
 assert.equal(overview.activity[0].credential_id,f.credential.id);
 assert.equal(overview.activity[0].target,'b_1');
 f.sqlite.close();
});

test('credential management remains owner-only and requires same-origin explicit scope acknowledgement',async()=>{
 const f=await fixture();let owner=false;
 const route=await loadModule<typeof import('../app/api/admin/agent-access/route')>('app/api/admin/agent-access/route.ts',{'@/lib/owner-auth':{requireOwner:async()=>owner?{email:'owner@example.test'}:null},'@/lib/lead-request':bodyHelpers,'@/lib/agent-access':f.access,zod:{z}});
 assert.equal((await route.GET()).status,403);
 assert.equal((await route.POST(f.request({action:'create',confirmAccess:true},f.credential.token,{Origin:'https://example.test'}))).status,403);
 owner=true;
 assert.equal((await route.POST(f.request({action:'create',confirmAccess:true}))).status,403);
 assert.equal((await route.POST(f.request({action:'create'},f.credential.token,{Origin:'https://example.test'}))).status,400);
 const response=await route.GET();const data=JSON.stringify(await response.json());assert.ok(!data.includes(f.credential.token));assert.ok(!data.includes('token_hash'));
 f.sqlite.close();
});

test('an agent bearer token does not authenticate as the existing dashboard owner',async()=>{
 const auth=await loadModule<typeof import('./owner-auth')>('lib/owner-auth.ts',{'cloudflare:workers':{env:{CF_ACCESS_TEAM_DOMAIN:'team.cloudflareaccess.com',CF_ACCESS_AUD:'aud',ADMIN_OWNER_EMAIL:'owner@example.test'}},'next/headers':{headers:async()=>new Headers({Authorization:'Bearer cpt_agent_'+'a'.repeat(64)})},jose:{createRemoteJWKSet:()=>{throw new Error('must not run');},jwtVerify:()=>{throw new Error('must not run');}}});
 assert.equal(await auth.requireOwner('/admin'),null);assert.equal(await auth.isOwnerRequest(),false);
});

test('rate limiting and credential expiry are checked on each request',async()=>{
 const f=await fixture();const identity=(await f.access.authenticateAgent(f.request({})))!;
 for(let i=0;i<60;i++)assert.equal(await f.access.allowAgentRequest(identity),true);
 assert.equal((await f.route.POST(f.request({jsonrpc:'2.0',id:1,method:'tools/list'}))).status,429);
 await f.access.revokeAgentCredential(identity.id);
 assert.equal((await f.route.POST(f.request({jsonrpc:'2.0',id:1,method:'tools/list'}))).status,401);f.sqlite.close();
});

test('the tool sees its started row before execution and the same row records its outcome',async()=>{
 const f=await fixture();
 try {
  const seen:string[]=[];
  let executions=0;
  const route=await loadModule<typeof import('../app/api/agent/mcp/route')>('app/api/agent/mcp/route.ts',{
   '@/lib/agent-access':f.access,'@/lib/lead-request':bodyHelpers,
   '@/lib/agent-tools':{...f.tools,runAgentTool:async()=>{
    executions++;
    const rows=f.sqlite.prepare("SELECT id FROM agent_activity WHERE credential_id=? AND outcome='started'").all(f.credential.id);
    assert.equal(rows.length,1);
    seen.push(String(rows[0].id));
    if(seen.length===2)throw new Error('Tool unavailable');
    return {};
   }},
  });
  for(const expected of ['succeeded','failed']){
   const response=await route.POST(f.request({jsonrpc:'2.0',id:crypto.randomUUID(),method:'tools/call',params:{name:'list_departures'}}));
   const body=await response.json() as {result:{isError:boolean}};
   assert.equal(body.result.isError,expected==='failed');
   assert.equal(f.sqlite.prepare('SELECT outcome FROM agent_activity WHERE id=?').get(seen.at(-1)!)?.outcome,expected);
  }
  assert.equal(new Set(seen).size,2);
  assert.equal(f.sqlite.prepare('SELECT count(*) n FROM agent_activity').get()!.n,2);

  // Both a missing receipt and a rejected audit batch must prevent execution.
  for(const reject of [false,true]){
   f.db.batch=async()=>{if(reject)throw new Error('Audit unavailable');return [{results:[]},{results:[]}];};
   const response=await route.POST(f.request({jsonrpc:'2.0',id:crypto.randomUUID(),method:'tools/call',params:{name:'list_departures'}}));
   assert.equal((await response.json() as {result:{isError:boolean}}).result.isError,true);
  }
  assert.equal(executions,2);
  assert.equal(seen.length,2);
  assert.equal(f.sqlite.prepare('SELECT count(*) n FROM agent_activity').get()!.n,2);
 } finally { f.sqlite.close(); }
});

test('last used changes on first use and after ten minutes but skips recent credential writes',async()=>{
 const f=await fixture();
 try {
  const agent=(await f.access.authenticateAgent(f.request({})))!;
  const lastUsed=()=>f.sqlite.prepare('SELECT last_used_at FROM agent_credentials WHERE id=?').get(agent.id)!.last_used_at;
  const changes=()=>Number(f.sqlite.prepare('SELECT total_changes() n').get()!.n);
  async function audit(){
   const id=await f.access.agentAudit(agent,'list_departures','');
   await f.access.finishAgentAudit(agent,id,'succeeded');
  }
  assert.equal(lastUsed(),null);
  await audit();
  assert.ok(lastUsed());
  const setAge=(minutes:number)=>f.sqlite.prepare('UPDATE agent_credentials SET last_used_at=? WHERE id=?')
    .run(new Date(Date.now()-minutes*60000).toISOString(),agent.id);
  setAge(9);
  const recent=lastUsed(),before=changes();
  await audit();
  assert.equal(lastUsed(),recent);
  assert.equal(changes()-before,2,'only the start insert and final outcome update');
  setAge(11);
  const stale=lastUsed(),beforeRefresh=changes();
  await audit();
  assert.notEqual(lastUsed(),stale);
  assert.equal(changes()-beforeRefresh,3);
 } finally { f.sqlite.close(); }
});

test('concurrent audits remove at most 500 expired rows per Worker and retain recent history',async()=>{
 const f=await fixture();
 try {
  const agent=(await f.access.authenticateAgent(f.request({})))!;
  const insert=f.sqlite.prepare("INSERT INTO agent_activity VALUES (?,?,'list_departures','','succeeded',?)");
  const expired=new Date(Date.now()-91*86400000).toISOString();
  const recent=new Date(Date.now()-89*86400000).toISOString();
  for(let i=0;i<501;i++)insert.run(crypto.randomUUID(),agent.id,expired);
  insert.run(crypto.randomUUID(),agent.id,recent);
  const count=(at:string)=>f.sqlite.prepare('SELECT count(*) n FROM agent_activity WHERE created_at=?').get(at)!.n;
  const audit=async()=>{
   const id=await f.access.agentAudit(agent,'list_departures','');
   await f.access.finishAgentAudit(agent,id,'succeeded');
  };
  await Promise.all([audit(),audit()]);
  await audit();
  assert.equal(count(expired),1);
  assert.equal(count(recent),1);
 } finally { f.sqlite.close(); }
});
