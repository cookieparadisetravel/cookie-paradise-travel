import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readdirSync,readFileSync } from "node:fs";
import * as sales from "./sales-workspace.ts";
import { workspace } from "./sales-views.ts";
function setup() {
  const sql=new DatabaseSync(":memory:");
  const dir=new URL("../drizzle/",import.meta.url);
  for(const file of readdirSync(dir).filter(x=>x.endsWith(".sql")).sort()) sql.exec(readFileSync(new URL(file,dir),"utf8"));
  const db={
    prepare(query:string) {
      const prepare=()=>sql.prepare(query);
      let params:(string|null|number)[]=[];
      return {
        bind(...p:typeof params){params=p;return this;},
        first(){return prepare().get(...params)??null;},
        all(){return {results:prepare().all(...params)};},
        run(){return prepare().columns().length?this.all():{meta:prepare().run(...params)};}
      };
    },
    batch(items:{run:()=>unknown}[]) {
      sql.exec("BEGIN");
      try {const r=items.map(i=>i.run());sql.exec("COMMIT");return r;}
      catch(e){sql.exec("ROLLBACK");throw e;}
    }
  } as unknown as D1Database;
  sql.exec("CREATE TABLE IF NOT EXISTS inquiry_interest_levels (sales_id TEXT PRIMARY KEY, level TEXT NOT NULL DEFAULT 'Unknown')");
  return {sql,db};
}
async function fixture(){
  const {db,sql}=setup();
  await sales.prepareWorkspace(db);
  for(const k of ["a","b"]){
    await sales.addAgent(db,k,k+"@example.org","","owner");
    sql.prepare(`INSERT INTO trip_guide_leads
      (id,first_name,email,phone,city,travel_timing,source,contact_consented_at,stop_token,created_at)
      VALUES (?,?,?,'','test','test','manual','test',?,'test')`).run(k,"Lead "+k,k+"@example.com",k);
    sql.prepare("INSERT INTO inquiry_sales(id,guide_lead_id,created_at,updated_at) VALUES(?,?,'test','zero')").run(k,k);
  }
  const [a,b]=(await db.prepare("SELECT id FROM sales_agents ORDER BY name").all<{id:string}>()).results.map(r=>r.id);
  return {sql,db,a,b};
}
test("Only assigned leads can be read and edited. Owner notes and other agents' notes stay private",async()=>{
  const {sql,db,a,b}=await fixture();
  assert.equal(await sales.addAgent(db,"Duplicate","A@example.org","","owner"),false);
  assert.deepEqual(await sales.assignedRows(db,a),[]);
  await sales.assign(db,"a",a,"owner");
  await sales.assign(db,"b",b,"owner");
  sql.exec("INSERT INTO inquiry_sales_notes VALUES('private','a','private note','owner','2026')");
  const edit={name:"<script>demo</script>",phone:"555 0100",stage:"considering",note:"test note",due:"2027-01-02",action:"Check dates",interest:"High"};
  assert.equal(await sales.edit(db,a,"b","zero",edit),false);
  assert.equal(await sales.edit(db,a,"a","zero",{...edit,stage:"reserved"}),false);
  assert.equal(await sales.edit(db,a,"a","zero",edit),true);
  assert.equal(await sales.edit(db,a,"a","zero",edit),false);
  const mine=await sales.assignedRows(db,a);
  assert.deepEqual(mine.map(r=>r.id),["a"]);
  assert.equal(mine[0].interest,"High");
  assert.equal(mine[0].phone,edit.phone);
  assert.equal(mine[0].stage,"considering");
  assert.equal(mine[0].due,edit.due);
  assert.equal(mine[0].email,"a@example.com");
  assert.equal((await sales.ownerRows(db)).length,2);
  const notes=await sales.notes(db,a);
  assert.deepEqual(notes.map(n=>n.body),["test note"]);
  const page=await workspace({id:a,name:"A",horizon:0},mine,notes,"2027-01-02","Today","").text();
  assert.match(page,/&lt;script&gt;/);assert.doesNotMatch(page,/<script>|private note|b@example.com/);
  await sales.assign(db,"a",b,"owner");
  assert.equal(await sales.edit(db,a,"a",mine[0].updated,edit),false);
  assert.deepEqual(await sales.notes(db,b),[]);
  assert.deepEqual(await sales.assignedRows(db,a),[]);
  assert.equal((await sales.assignedRows(db,b)).length,2);
  await sales.disable(db,b);
  assert.deepEqual(await sales.assignedRows(db,b),[]);
  assert.equal((await sales.ownerRows(db)).length,2);
});
test("Only registered accounts receive codes. Single use, expiry, request and attempt caps, revocation",async()=>{
  const {db,a}=await fixture();
  let code="",sends=0;
  const send=async(agent:sales.Agent,value:string)=>{assert.equal(agent.id,a);code=value;sends++;};
  const email="a@example.org",now=Date.now();
  await sales.issue(db,"unknown@example.org","fake",send,now);
  assert.equal(sends,0);
  const first=await sales.issue(db,email,"fake",send,now);
  await sales.issue(db,email,"fake",send,now);
  assert.equal(sends,1);
  const wrong=code==="00000000"?"11111111":"00000000";
  for(let i=0;i<5;i++) assert.equal(await sales.verify(db,first,wrong,now),null);
  assert.equal(await sales.verify(db,first,code,now),null);
  const old=await sales.issue(db,email,"fake",send,now+70000);
  assert.equal(await sales.verify(db,old,code,now+700000),null);
  const nonce=await sales.issue(db,email,"fake",send,now+800000);
  const token=await sales.verify(db,nonce,code,now+800001);
  assert.ok(token);
  assert.equal(await sales.verify(db,nonce,code,now+800002),null);
  assert.equal((await sales.session(db,token,now+800003))?.id,a);
  assert.equal(await sales.session(db,token,now+90000000),null);
  await sales.disable(db,a);
  assert.equal(await sales.session(db,token,now+800004),null);
});
test("Booking, archived and stale records refuse writes",async()=>{
  const {db,a,sql}=await fixture();
  await sales.assign(db,"a",a,"owner");
  const edit={name:"Test",phone:"",stage:"new",note:"Note",due:"",action:"",interest:"Unknown"};
  sql.exec(`INSERT INTO booking_requests(id,trip_slug,full_name,email,departure,room_preference,party_size,square_environment)
    VALUES(1,'demo','Traveler','a@example.com','2027','twin',1,'production');
    UPDATE inquiry_sales SET booking_request_id=1 WHERE id='a'`);
  assert.equal((await sales.assignedRows(db,a))[0].booking,1);
  assert.equal(await sales.edit(db,a,"a","zero",edit),false);
  sql.exec("UPDATE inquiry_sales SET booking_request_id=NULL,archived_at='now' WHERE id='a'");
  assert.equal(await sales.edit(db,a,"a","zero",edit),false);
  assert.deepEqual(await sales.assignedRows(db,a),[]);
});

import { loadModule } from "../test-support/lead-fixture.ts";
import * as inspiration from "./agent-inspiration.ts";
import * as views from "./sales-views.ts";
import { z } from "zod";
test("Owner provisions silently. Session determines assignments and cannot be used as an owner",async()=>{
  const {db}=setup();
  let owner=false;
  const sent:string[]=[];
  const stubs={
    "cloudflare:workers":{env:{DB:db}},
    "@/lib/owner-auth":{requireOwner:async()=>owner?{email:"owner@example.org"}:null},
    "@/lib/inquiry-sales-storage":{ensureInquirySalesStorage:async()=>{}},
    "@/lib/payment-schedule":{todayInIndiana:()=>"2026-12-15"},
    "@/lib/lead-request":{boundedBody:(r:Request)=>r.text(),sameOrigin:(r:Request)=>r.headers.get("origin")===new URL(r.url).origin},
    "@/lib/agent-inspiration":inspiration,"@/lib/sales-workspace":sales,"@/lib/sales-views":views,zod:{z},
    "@/lib/mailersend-transactional":{transactionalEmailConfigured:()=>true,sendPreparationEmail:async(m:{text:string})=>{sent.push(m.text);}}
  };
  const admin=await loadModule<typeof import("../app/admin/sales-agents/route.ts")>("app/admin/sales-agents/route.ts",stubs);
  const user=await loadModule<typeof import("../app/sales-agent/route.ts")>("app/sales-agent/route.ts",stubs);
  const host="https://example.org";
  const post=(p:Record<string,string>,cookie="",origin=host)=>new Request(host+"/sales-agent",{method:"POST",body:new URLSearchParams(p),headers:{origin,cookie}});
  const create={action:"create",name:"Test Agent",email:"example@example.org",phone:""};
  assert.equal((await admin.POST(post(create))).status,403);
  owner=true;
  assert.equal((await admin.POST(post(create,"","https://other.example.org"))).status,403);
  assert.equal((await admin.POST(post(create))).status,303);
  assert.equal(sent.length,0);
  owner=false;
  const start=await user.POST(post({action:"request",email:create.email}));
  const challenge=start.headers.getSetCookie()[0].split(";")[0];
  const verified=await user.POST(post({action:"verify",code:sent[0].match(/\d{8}/)![0]},challenge));
  assert.equal(verified.status,303);
  const login=verified.headers.getSetCookie()[0];
  assert.match(login,/HttpOnly; SameSite=Strict/);
  const cookie=login.split(";")[0];
  const get=()=>new Request(host+"/sales-agent",{headers:{cookie}});
  assert.match(await (await user.GET(get())).text(),/Test Agent/);
  assert.equal((await admin.GET(get())).status,403);
  assert.equal((await user.POST(post({action:"save",agent:"any"},cookie))).status,400);
  assert.equal((await user.POST(post({action:"horizon",days:"7"},cookie))).status,303);
  assert.match(await (await user.GET(get())).text(),/2026-12-22/);
  const dashboard=await user.GET(get());
  assert.match(dashboard.headers.get("content-security-policy")!,/script-src 'nonce-/);
  assert.match(await dashboard.text(),/id="personalize"/);
  const agent=(await db.prepare("SELECT id FROM sales_agents").first<{id:string}>())!;
  const space=inspiration.initialSpace("My name");
  space.focus="My private focus";
  space.slides[0].quote="</blockquote><script>evil()</script>";
  const save=(account:string,revision:number,token=cookie,origin=host)=>user.POST(new Request(host+"/sales-agent",{
    method:"POST",headers:{cookie:token,origin,"content-type":"application/json"},
    body:JSON.stringify({space,account,revision})
  }));
  assert.equal((await save(agent.id,0,"")).status,401);
  assert.equal((await save(agent.id,0,cookie,"https://other.example.com")).status,403);
  assert.equal((await save("other-agent",0)).status,409);
  assert.equal((await save(agent.id,0)).status,204);
  assert.equal((await save(agent.id,0)).status,409);
  const personal=await (await user.GET(get())).text();
  assert.match(personal,/My private focus/);
  assert.match(personal,/&lt;script&gt;evil/);
  assert.doesNotMatch(personal,/<script>evil/);
  assert.doesNotMatch(await (await user.GET(new Request(host+"/sales-agent?view=Leads",{headers:{cookie}}))).text(),/My private focus/);
  owner=true;
  const ownerPreview=await admin.GET(new Request(host+"/admin/sales-agents?preview="+agent.id));
  assert.equal(ownerPreview.status,200);
  assert.doesNotMatch(await ownerPreview.text(),/My private focus|<script|<dialog/);
  owner=false;
  assert.equal((await save(agent.id,1)).status,204);
  await user.POST(post({action:"logout"},cookie));
  assert.equal((await save(agent.id,2)).status,401);
  assert.doesNotMatch(await (await user.GET(get())).text(),/Test Agent/);
});

test("Only the owner can preview an active agent, with assigned records, saved dates and no session changes",async()=>{
  const {db,sql,a,b}=await fixture();
  let owner=false;
  const admin=await loadModule<typeof import("../app/admin/sales-agents/route.ts")>("app/admin/sales-agents/route.ts",{
    "cloudflare:workers":{env:{DB:db}},
    "@/lib/owner-auth":{requireOwner:async()=>owner?{email:"owner@example.org"}:null},
    "@/lib/inquiry-sales-storage":{ensureInquirySalesStorage:async()=>{}},
    "@/lib/payment-schedule":{todayInIndiana:()=>"2026-12-15"},
    "@/lib/lead-request":{sameOrigin:()=>true,boundedBody:(r:Request)=>r.text()},
    "@/lib/agent-inspiration":inspiration,"@/lib/sales-workspace":sales,"@/lib/sales-views":views,zod:{z},
    "@/lib/mailersend-transactional":{transactionalEmailConfigured:()=>true}
  });
  const path="https://example.org/admin/sales-agents";
  const preview=(id:string,view="Today")=>admin.GET(new Request(path+"?preview="+id+"&view="+view));
  assert.equal((await preview(a)).status,403);
  owner=true;
  assert.match(await (await admin.GET(new Request(path))).text(),new RegExp("preview="+a));
  assert.equal((await preview("invalid")).status,404);
  assert.equal((await preview(crypto.randomUUID())).status,404);
  assert.match(await (await preview(a)).text(),/Leads · 0/);
  sql.exec("UPDATE inquiry_sales SET follow_up_date='2026-12-20',id='different' WHERE id='a'");
  await sales.assign(db,"different",a,"owner");
  await sales.assign(db,"b",b,"owner");
  sql.prepare("UPDATE sales_agents SET horizon=7 WHERE id=?").run(a);
  const response=await preview(a);
  assert.equal(response.status,200);
  assert.equal(response.headers.get("set-cookie"),null);
  assert.match(response.headers.get("cache-control")!,/no-store/);
  const html=await response.text();
  assert.match(html,/Owner preview · a/);
  assert.match(html,/through 2026-12-22/);
  assert.match(html,/a@example.com/);
  assert.match(html,/href="\/admin\/inquiries\/guide\/a"/);
  assert.match(html,new RegExp("preview="+a+"&amp;view=Bookings"));
  assert.doesNotMatch(html,/b@example.com|<form|Sign out|Personalize Today/);
  assert.doesNotMatch(await (await preview(b,"Leads")).text(),/a@example.com/);
  assert.equal((await admin.POST(new Request(path+"?preview="+a,{method:"POST",body:"action=disable&confirm=yes&id="+a}))).status,403);
  sql.exec(`INSERT INTO booking_requests(id,trip_slug,full_name,email,departure,room_preference,party_size,square_environment)
    VALUES(1,'demo','Traveler','a@example.com','2027','twin',1,'production');
    UPDATE inquiry_sales SET booking_request_id=1 WHERE guide_lead_id='a'`);
  assert.match(await (await preview(a,"Bookings")).text(),/href="\/admin\/inquiries\/1\?section=overview"/);
  assert.doesNotMatch(await (await preview(b,"Bookings")).text(),/a@example.com/);
  assert.equal(sql.prepare("SELECT count(*) AS n FROM sales_agent_sessions").get()?.n,0);
  await sales.disable(db,a);
  assert.equal((await preview(a)).status,404);
  assert.doesNotMatch(await (await admin.GET(new Request(path))).text(),new RegExp("preview="+a));
});

test("Personal slides are bounded and independent across agents, with private photo removal",async()=>{
  const {db,a,b}=await fixture();
  const space=inspiration.initialSpace("Agent A");
  const photo="data:image/jpeg;base64,"+btoa("\xff\xd8\xff"+"x".repeat(50)+"\xff\xd9");
  space.slides.push({...space.slides[0],quote:"For family",photo});
  assert.equal(await inspiration.loadSpace(db,a),undefined);
  assert.equal(await inspiration.saveSpace(db,a,0,inspiration.parseSpace(space)),true);
  assert.deepEqual((await inspiration.loadSpace(db,a))?.space,space);
  assert.equal(await inspiration.loadSpace(db,b),undefined);
  assert.equal(await inspiration.saveSpace(db,b,1,space),false);
  assert.throws(()=>inspiration.parseSpace({...space,slides:[]}));
  assert.throws(()=>inspiration.parseSpace({...space,slides:[...space.slides,...space.slides]}));
  for(const value of [{photo:"https://example.com/image"},{photo:"data:image/svg+xml,<svg/>"},{photo:"a".repeat(400001)},
    {quote:"a".repeat(181)},{scene:"constructor"},{scene:"../private"}]){
    assert.throws(()=>inspiration.parseSpace({...space,slides:[{...space.slides[0],...value}]}));
  }
  space.slides.pop();
  assert.equal(await inspiration.saveSpace(db,a,1,space),true);
  assert.equal((await inspiration.loadSpace(db,a))?.space.slides.length,1);
  await sales.disable(db,a);
  assert.equal(await inspiration.saveSpace(db,a,2,space),false);
});
