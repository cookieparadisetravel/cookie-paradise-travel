import test from "node:test";
import assert from "node:assert/strict";
import data from "./travel-week.json" with { type: "json" };
import { edition, readEdition } from "./travel-week.ts";
import { workspace, signIn } from "./sales-views.ts";

test("The weekly issue contains three distinct, dated sources in the right categories",()=>{
  assert.ok(edition);
  assert.deepEqual(edition.cards.map(item=>item.key),["news","tip","story"]);
  for(const key of ["news","tip","story"] as const) {
    const item=data[key];
    assert.ok(item.title.length<=75 && item.summary.length<=320 && item.takeaway.length<=195);
    assert.ok(item.published<=new Date(Date.parse(data.weekOf)+6*86400000).toISOString().slice(0,10));
  }
  assert.equal(readEdition({...data,weekOf:"2026-02-30"}),null);
  assert.equal(readEdition({...data,news:{...data.news,url:"javascript:alert(1)"}}),null);
  assert.equal(readEdition({...data,tip:{...data.tip,url:data.story.url}}),null);
  assert.equal(readEdition({...data,story:{...data.story,summary:""}}),null);
});

test("Readings appear on signed-in Today and its owner preview, outside lead forms",async()=>{
  assert.ok(edition);
  for (const mode of ["agent","owner-preview"] as const) {
    for (const view of ["Today","Leads","Bookings"]) {
      const html=await workspace({id:"x",name:"Test",horizon:0},[],[],data.weekOf,view,"",mode).text();
      assert.equal(html.includes("This week in travel"),view==="Today");
      if(view==="Today"){
        assert.equal(html.split('class="week-category"').length-1,3);
        assert.ok(html.includes(edition.date));
        assert.ok(html.indexOf('id="weekly-reading"')>html.indexOf("Today’s follow-ups"));
        for(const card of edition.cards) {
          assert.ok(html.includes(card.url.replaceAll("&","&amp;")));
        }
      }
    }
  }
  assert.doesNotMatch(await signIn().text(),/This week in travel/);
});
