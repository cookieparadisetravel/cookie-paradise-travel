// Only the signed-in agent's Today route reads this table. The owner preview
// deliberately renders the same layout with the public Vietnam scenes.
export const scenes = {
  terraces: ["Mù Cang Chải", "Hoach Le Dinh"],
  bay: ["Hạ Long", "Warren"],
  "hoi-an": ["Hội An", "Juup Schram"],
  hue: ["Huế · Đại Nội", "Nguyen Minh"],
  "hai-van": ["Hải Vân", "Fernando Strabuli"],
  mekong: ["Mekong Delta", "Rowan Heuvel"]
} as const;
export type Slide = {
  scene:keyof typeof scenes; quote:string; author:string; photo:string; caption:string;
};
export type Inspiration = {
  nickname:string; focus:string; slides:Slide[]; autoplay:boolean;
};
export function initialSpace(name:string):Inspiration {
  return {
    nickname:name.trim().split(/\s+/)[0].slice(0,50),
    focus:"A clear mind. A meaningful day. One step closer.",
    slides:[{scene:"terraces",quote:"Every journey starts\nwith a conversation.",author:"",photo:"",caption:"A place to dream about."}],
    autoplay:false
  };
}
function words(value:unknown,max:number) {
  if(typeof value!=="string" || value.length>max || value.includes("\0")) throw Error("Invalid text");
  return value.trim();
}
export function parseSpace(input:unknown):Inspiration {
  const p=input as Inspiration;
  if(!p || typeof p.autoplay!=="boolean" || !Array.isArray(p.slides) || !p.slides.length || p.slides.length>3)
    throw Error("Invalid slides");
  const slides=p.slides.map(s=>{
    if(!s || typeof s.scene!=="string" || !Object.hasOwn(scenes,s.scene)) throw Error("Invalid scene");
    const photo=words(s.photo,400000);
    // Only inline, bounded JPEGs. Never allow SVG, HTML or remote image URLs.
    if(photo) {
      if(!photo.startsWith("data:image/jpeg;base64,/9j/")) throw Error("Invalid photo");
      const bytes=atob(photo.slice(23));
      if(bytes.length<32 || !bytes.endsWith("\xff\xd9")) throw Error("Invalid JPEG");
    }
    const quote=words(s.quote,180);
    if(quote.split("\n").length>5) throw Error("Too many lines");
    return {scene:s.scene,quote,author:words(s.author,70),photo,caption:words(s.caption,90)};
  });
  return {nickname:words(p.nickname,50),focus:words(p.focus,140),autoplay:p.autoplay,slides};
}
const schema=`CREATE TABLE IF NOT EXISTS sales_agent_inspiration (
  agent TEXT PRIMARY KEY REFERENCES sales_agents(id) ON DELETE CASCADE,
  settings TEXT NOT NULL, revision INTEGER NOT NULL)`;
export async function loadSpace(db:D1Database,id:string) {
  await db.prepare(schema).run();
  const row=await db.prepare("SELECT settings,revision FROM sales_agent_inspiration WHERE agent=?")
    .bind(id).first<{settings:string;revision:number}>();
  return row?{space:parseSpace(JSON.parse(row.settings)),revision:row.revision}:undefined;
}
export async function saveSpace(db:D1Database,id:string,revision:number,space:Inspiration) {
  // Reject stale tabs, including after an account is disabled.
  const data=JSON.stringify(space);
  const result=revision===0?
    await db.prepare(`INSERT INTO sales_agent_inspiration(agent,settings,revision)
      SELECT id,?,1 FROM sales_agents WHERE id=? AND enabled=1 ON CONFLICT(agent) DO NOTHING`)
      .bind(data,id).run():
    await db.prepare(`UPDATE sales_agent_inspiration SET settings=?,revision=revision+1
      WHERE agent=? AND revision=? AND EXISTS(SELECT 1 FROM sales_agents WHERE id=? AND enabled=1)`)
      .bind(data,id,revision,id).run();
  return result.meta.changes===1;
}
