import { initialSpace, scenes, type Inspiration } from "./agent-inspiration.ts";

export const todayStyle=`
.today-head{margin:24px 0 22px;align-items:flex-start}
.today-head h1{font:650 clamp(26px,3.5vw,38px)/1.19 system-ui,sans-serif;letter-spacing:-.04em;margin:6px 0 10px}
.today-head>div{min-width:0;flex:1 1 320px;overflow-wrap:anywhere}
.today-head p,.muted{color:#52645f;margin:0}
.eyebrow{font:600 12px/1.5 system-ui,sans-serif;letter-spacing:.14em;text-transform:uppercase}
.soft{background:white;border-color:#cfdad4;color:#153b38;font-size:15px;font-weight:550}
.soft svg{vertical-align:middle;margin-right:7px}
.board{display:grid;grid-template-columns:minmax(0,3.4fr) minmax(225px,1fr);gap:16px}
.board figure{margin:0;position:relative;overflow:hidden;border-radius:15px;isolation:isolate}
.landscape{display:flex;flex-direction:column;align-items:start;justify-content:space-between;min-height:clamp(280px,29vw,345px);padding:clamp(18px,3vw,32px);color:white;background:#1a4339}
.board img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:-2}
.landscape:before{content:'';position:absolute;inset:0;z-index:-1;background:linear-gradient(90deg,#0b312cd4,#092c214a 90%),linear-gradient(0deg,#071c16aa,transparent 35%)}
.landscape blockquote{white-space:pre-line;overflow-wrap:anywhere;font:normal clamp(28px,3.6vw,44px)/1.12 Georgia,serif;letter-spacing:-.022em;margin:22px 0 12px;max-width:25ch}
.landscape blockquote.long{font-size:clamp(22px,2.5vw,31px);max-width:38ch}
.landscape .byline{overflow-wrap:anywhere;max-width:100%;margin-bottom:18px}
.landscape figcaption{font-size:13px}
.memory{display:flex;flex-direction:column;background:white;border:1px solid #dcded5}
.memory .picture{position:relative;flex:1;min-height:162px;isolation:isolate;background:#ece7dd}
.memory img.personal{object-fit:contain}
.memory figcaption{font:22px/1.2 Georgia,serif;padding:16px;overflow-wrap:anywhere}
.memory small{display:block;font:13px/1.4 system-ui;margin-top:6px}
.slider{margin-top:8px;font-size:14px;color:#52645f}
.slider button{padding:5px 12px}
.todo{margin-top:28px}
.todo h2{margin:0}
.todo p{margin:6px 0 14px}
#personal{width:min(590px,95vw);max-height:90dvh;overflow:auto;color:#153b38;border:none;border-radius:18px;background:#fffdf8;padding:0}
#personal::backdrop{background:rgba(4,32,27,.55)}
#personal form{padding:22px}
#personal label{margin:12px 0}
#personal textarea{resize:vertical}
#personal input[type=checkbox]{width:auto;accent-color:#155c53}
#personal .check{display:flex;align-items:center;gap:10px}
#personal .row{display:flex;align-items:center;gap:12px;flex-wrap:wrap}
#personal .row label{flex:1 1 175px}
#personal .row img{width:96px;height:86px;border-radius:10px;object-fit:contain;background:#ece7dd}
#personal .row input[type=file]{font-size:14px}
#personal .slides{border-top:1px solid #e0e5df;padding-top:16px;margin-top:18px}
#personal button{font-size:14px;padding:9px 13px}
#personal .muted{font-size:14px}
#personal .buttons{position:sticky;bottom:0;background:#fffdf8;padding:12px 0;border-top:1px solid #dce3dc}
#personal button:disabled{opacity:.5;cursor:wait}
#personal [role=alert]{margin:0;color:#923b2c}
#personal [role=alert]:not(:empty){margin:0 0 12px}
#personal .slides button[aria-pressed=true]{background:#155c53;color:white}
[hidden]{display:none!important}
@media(max-width:700px){
  .board{grid-template-columns:1fr;gap:10px}
  .memory{flex-direction:row;align-items:stretch}
  .memory .picture{flex:0 0 32%;min-height:108px}
  .memory figcaption{font-size:20px;align-self:center;flex:1;min-width:0}
  .landscape{min-height:235px}
  .today-head{margin:18px 0 14px}
  .today-head button{padding:7px 12px}
  #personal form{padding:14px}
  #personal .row img{width:70px}
}`;

export type SavedSpace={space:Inspiration;revision:number};
export function todayPanel(agent:{id:string;name:string},today:string,preview:boolean,saved:SavedSpace|undefined,esc:(s:unknown)=>string) {
  const space=(!preview&&saved?.space)||initialSpace(agent.name);
  const date=new Date(today+"T12:00:00Z").toLocaleDateString("en-US",{timeZone:"America/Indiana/Indianapolis",weekday:"long",month:"long",day:"numeric"});
  const boards=space.slides.map((slide,i)=>{
    const [place,credit]=scenes[slide.scene];
    const extra=slide.scene==="hoi-an"?"bay":"hoi-an";
    return `<div class="board" ${i?"hidden":""} data-scene="${slide.scene}">
      <figure class="landscape">
        <img src="/workspace/${slide.scene}.webp" alt="">
        <div class="eyebrow">Cookie Paradise · Vietnam</div>
        <div style="min-width:0;max-width:100%"><blockquote class="${slide.quote.length>64?"long":""}">${esc(slide.quote)}</blockquote><div class="byline">${esc(slide.author)}</div></div>
        <figcaption>${place}, Vietnam · ${credit}</figcaption>
      </figure>
      <figure class="memory"><div class="picture"><img class="${slide.photo?"personal":""}" alt="${slide.photo?"Personal photo":scenes[extra][0]}" src="${esc(slide.photo||"/workspace/"+extra+".webp")}"></div>
        <figcaption><span>${esc(slide.caption)}</span>${slide.photo?"":`<small>${scenes[extra].join(" · ")}</small>`}</figcaption>
      </figure>
    </div>`;
  }).join("");
  return `<section aria-label="Personal inspiration"><div class="bar today-head">
    <div><div class="eyebrow">${date}</div><h1>Good to see you, ${esc(space.nickname||agent.name)}.</h1><p>${esc(space.focus)}</p></div>
    ${preview?"":`<button class="soft" id="personalize" type="button" aria-haspopup="dialog"><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" fill="none"><path d="M3 7h5m4 0h9M3 17h10m4 0h4"/><circle cx="10" cy="7" r="2"/><circle cx="15" cy="17" r="2"/></svg>Personalize</button>`}
  </div>${boards}
  ${space.slides.length>1?`<div class="bar slider"><span id="counter">1 of ${space.slides.length}</span><div>
    <button class="soft" type="button" aria-label="Previous slide" id="prev">←</button>
    <button class="soft" type="button" id="play">Play slideshow</button>
    <button class="soft" type="button" aria-label="Next slide" id="next">→</button></div></div>`:""}
  ${preview?'<small>Sample view. Personal photos and messages are visible only to the signed-in agent.</small>':`
  <dialog id="personal" aria-labelledby="personal-title" data-account="${esc(agent.id)}" data-revision="${saved?.revision??0}">
    <form id="editor" method="dialog">
      <h2 id="personal-title">Personalize Today</h2>
      <p class="muted">Only you see these photos and words on your dashboard. They stay out of customer records and owner previews.</p>
      <label>Name in your greeting<input id="nickname" maxlength="50" value="${esc(space.nickname)}"></label>
      <label>Your daily focus<input id="focus-line" maxlength="140" value="${esc(space.focus)}"></label>
      <div class="bar slides"><div id="choose-slide"></div><button type="button" id="add" class="soft">+ Add slide</button></div>
      <label>Vietnam backdrop<select id="scene">${Object.entries(scenes).map(([key,info])=>`<option value="${key}">${info[0]}</option>`).join("")}</select></label>
      <label>Quote or personal reminder<textarea id="quote" maxlength="180" rows="3" placeholder="What keeps you going?"></textarea></label>
      <label>Who said it? (optional)<input id="author" maxlength="70"></label>
      <div class="row"><img id="thumb" alt="Photo preview" hidden><label>Personal photo<input id="upload" type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif"></label></div>
      <p class="muted">Choose a picture from your device. We resize it before saving.</p>
      <button class="soft" id="clear" type="button">Remove photo</button>
      <label>Photo caption<input id="caption" maxlength="90" placeholder="What does this photo mean to you?"></label>
      <div class="bar" id="multiple"><label class="check"><input id="auto" type="checkbox" ${space.autoplay?"checked":""}>Play slideshow automatically</label>
      <button class="danger" id="remove" type="button">Remove slide</button></div>
      <div class="buttons"><p role="alert" id="feedback"></p><div class="bar"><button class="soft" id="cancel" type="button">Cancel</button><button id="save" type="submit">Save changes</button></div></div>
    </form>
  </dialog>`}
  </section>`;
}

// Static script with a per-response nonce. User text is read from escaped HTML.
export const todayScript=String.raw`
(()=>{
  const el=id=>document.getElementById(id), modal=el("personal");
  const boards=Array.from(document.querySelectorAll(".board"));
  let active=0,timer,editing=0,draft=[],busy=false;
  function move(n){
    boards[active].hidden=true;
    active=(active+n+boards.length)%boards.length;
    boards[active].hidden=false;
    el("counter").textContent=(active+1)+" of "+boards.length;
  }
  function play(on){
    if(!el("play")) return;
    clearInterval(timer);
    timer=on?setInterval(()=>move(1),12000):null;
    el("play").textContent=timer?"Pause slideshow":"Play slideshow";
  }
  if(boards.length>1){
    el("prev").onclick=()=>{play(false);move(-1)};
    el("next").onclick=()=>{play(false);move(1)};
    el("play").onclick=()=>play(!timer);
    play(el("auto").checked&&!matchMedia("(prefers-reduced-motion: reduce)").matches);
  }
  const fields=["scene","quote","author","caption"];
  function report(text){el("feedback").textContent=text}
  function collect(){for(const key of fields) draft[editing][key]=el(key).value}
  function showPhoto(){
    const photo=draft[editing].photo;
    el("thumb").hidden=el("clear").hidden=!photo;
    if(photo) el("thumb").src=photo;
    else el("thumb").removeAttribute("src");
  }
  function select(index){
    editing=index;
    report("");
    const slide=draft[index];
    for(const key of fields) el(key).value=slide[key];
    el("upload").value="";
    showPhoto();
    el("choose-slide").replaceChildren(...draft.map((s,i)=>{
      const btn=document.createElement("button");
      btn.type="button";
      btn.className="soft";
      btn.textContent="Slide "+(i+1);
      btn.setAttribute("aria-pressed",String(i===index));
      btn.onclick=()=>{collect();select(i)};
      return btn;
    }));
    el("add").hidden=draft.length===3;
    el("multiple").hidden=draft.length===1;
  }
  el("personalize").onclick=()=>{
    play(false);
    draft=boards.map(b=>({
      scene:b.dataset.scene,quote:b.querySelector("blockquote").textContent,
      author:b.querySelector(".byline").textContent,caption:b.querySelector(".memory span").textContent,
      photo:b.querySelector("img.personal")?.getAttribute("src")||""
    }));
    el("editor").reset();
    select(active);
    modal.showModal();
    modal.scrollTop=0;
  };
  el("cancel").onclick=()=>modal.close();
  modal.oncancel=e=>{if(busy)e.preventDefault()};
  el("clear").onclick=()=>{
    draft[editing].photo="";
    el("upload").value="";
    showPhoto();
    report("");
  };
  el("add").onclick=()=>{
    collect();
    draft.push({scene:["terraces","bay","mekong"][draft.length],quote:"",author:"",caption:"",photo:""});
    select(draft.length-1);
    el("quote").focus();
  };
  el("remove").onclick=()=>{
    draft.splice(editing,1);
    select(Math.min(editing,draft.length-1));
  };
  function lock(value){
    busy=value;
    for(const input of el("editor").elements) input.disabled=value;
  }
  async function resize(file){
    if(file.size>25000000) throw Error("Choose a photo smaller than 25 MB.");
    const image=new Image(),url=URL.createObjectURL(file);
    try{
      image.src=url;
      await image.decode();
      const canvas=document.createElement("canvas");
      const factor=Math.min(1,1100/Math.max(image.naturalWidth,image.naturalHeight));
      canvas.width=Math.max(1,Math.round(image.naturalWidth*factor));
      canvas.height=Math.max(1,Math.round(image.naturalHeight*factor));
      const ctx=canvas.getContext("2d");
      ctx.fillStyle="#ece7dd";
      ctx.fillRect(0,0,canvas.width,canvas.height);
      ctx.drawImage(image,0,0,canvas.width,canvas.height);
      for(const quality of [.87,.76,.65,.5,.35]){
        const data=canvas.toDataURL("image/jpeg",quality);
        if(data.startsWith("data:image/jpeg;")&&data.length<=400000) return data;
      }
    }catch{throw Error("We couldn’t read that photo. Try a JPG, PNG or WebP.")}
    finally{URL.revokeObjectURL(url)}
    throw Error("Choose a smaller photo.");
  }
  el("upload").onchange=async()=>{
    const file=el("upload").files[0];
    if(!file) return;
    lock(true);
    report("Preparing photo…");
    try{
      draft[editing].photo=await resize(file);
      showPhoto();
      report("");
    }catch(error){report(error.message)}
    finally{el("upload").value="";lock(false)}
  };
  el("editor").onsubmit=async e=>{
    e.preventDefault();
    if(busy) return;
    collect();
    const bad=draft.findIndex(s=>s.quote.split("\n").length>5);
    if(bad>=0){select(bad);report("Keep your quote to five lines or fewer.");return}
    const space={nickname:el("nickname").value,focus:el("focus-line").value,
      slides:draft,autoplay:draft.length>1&&el("auto").checked};
    lock(true);
    report("Saving…");
    try{
      const response=await fetch("/sales-agent",{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({account:modal.dataset.account,revision:Number(modal.dataset.revision),space})});
      if(response.status===204){location.assign("/sales-agent?saved=space");return}
      report(response.status===409?"This view changed in another tab. Reload before editing again.":
        response.status===401?"Your session has ended. Sign in again.":"Couldn’t save your changes. Check your entries and try again.");
    }catch{report("Couldn’t connect. Please try saving again.")}
    lock(false);
  };
})();
`;
