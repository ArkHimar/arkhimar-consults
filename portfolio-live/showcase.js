
const PHOTOS=["teal-standing","teal-seated","orange-polo"].map(name=>"/assets/images/portfolio/portraits/"+name+".jpg");



/* ═══ DATA ═══════════════════════════════════════════════════
   Real artwork: IMG["Shine Forth"]="images/shine-forth.jpg";
   Without an image a generated tile is shown. */
const SHOWCASE=globalThis.__PRACTICE_SHOWCASE__;
if(!SHOWCASE)throw new Error("Missing portfolio showcase data");
const {CATS,WORKS}=SHOWCASE;

const IMG=Object.fromEntries(WORKS.map(([title,,src])=>[
  title, src?.startsWith("assets/") ? (SHOWCASE.assetBase || "") + src : src
]));
const ONGOING=new Set(["Emavericks Studio","Brand Identity Systems"]);

/* Copy per piece: [tagline, the job, the design, three design notes] */
const COPY={
"Group Counselling Sessions":["Warm enough to invite. Clear enough to act on.",
 "Someone deciding whether to attend a counselling session is often deciding whether to ask for help at all. The poster has to feel safe before it feels informative.",
 "I kept the tone calm and open: soft colour, unhurried spacing and a friendly headline. The practical details (when, where, how to join) are grouped in one tidy block so nobody has to hunt for them.",
 ["Tone first, details second","One block for every practical detail","Nothing loud, nothing clinical"]],
"Daughters of Zion Night Vigil":["Designed for the dark hours.",
 "A vigil runs through the night, and the poster should already feel like it. It needs to carry reverence and expectation, then hand over the date, time and venue without fuss.",
 "Deep tones and a single glowing focal point set the mood, with the programme name in confident type. The details sit below in a plain, high-contrast block that stays legible on a phone screen at night.",
 ["Mood carried by one focal glow","High contrast for late-night screens","Programme name is always the loudest voice"]],
"Interphaze Singles Sunday Service":["An invitation, not a notice.",
 "A service for singles should feel like walking into a room full of people like you. The poster needs the energy of a community event without losing the respect due to a Sunday service.",
 "A fresh, modern layout with lively colour and a bold service name speaks to a younger crowd. Time and venue stay clean and consistent, so it reads as a service and not a party flyer.",
 ["Modern energy, respectful tone","Bold name, quiet details","Colour that holds up in a social feed"]],
"Glory Business Pitch Challenge":["Serious about ideas.",
 "Entrepreneurs size up an event by how professional it looks. A pitch challenge poster has to signal credibility, make the opportunity obvious and give people a reason to apply.",
 "Sharp typography and a structured grid give it the feel of a real business event. The headline states the challenge, the call to enter gets its own visual weight, and key dates are set apart so deadlines can’t be missed.",
 ["Credibility through structure","A clear call to enter","Dates given their own space"]],
"Shine Forth":["One idea, held in a single image.",
 "A short title like this gives a poster room to be bold. The job is to let one idea, light, carry the whole composition.",
 "A single radiating focal point draws the eye, the title is set large, and everything else steps back. It reads in a glance, which is how most posters get seen.",
 ["One focal point","The title is the hero","Supporting text kept quiet"]],
"A Chosen Seed · Day One":["The first poster sets the rules for the rest.",
 "Day One introduces the theme to everyone, so it has to look like the start of something and work as the template for what follows.",
 "I built a theme-led layout with the day marker in a fixed, obvious position. That structure carries through the later days, so the series is recognisable before anyone reads the title.",
 ["Day marker in a fixed position","Layout built to repeat","Theme introduced visually first"]],
"Dependable God":["A message about steadiness should look steady.",
 "When the title is about reliability, a restless layout would contradict it. The poster needs to feel grounded.",
 "Balanced composition, solid type and a calm palette give the words weight. Nothing competes with the title, and the details sit where the eye expects to find them.",
 ["Balance over drama","Solid, confident type","Predictable placement for details"]],
"God of All Flesh":["A weighty title, given room.",
 "Big themes tempt a designer to add more. This one needed the opposite: enough space and contrast for the title to land with authority.",
 "The title gets a large, high-contrast treatment while the supporting information stays restrained, so the poster feels confident rather than crowded.",
 ["Large, high-contrast title","Restraint in supporting text","Authority through space"]],
"Alone with God":["Quiet on purpose.",
 "A poster about stillness would be undermined by visual noise. The design has to practise what the title says.",
 "A single point of focus, a hushed palette and plenty of breathing room let the title sit calmly. Details are small but crisp, so the quiet look never costs legibility.",
 ["Stillness as a design rule","One point of focus","Small details, still crisp"]],
"Cross Over Service":["Designed for the threshold between years.",
 "A crossover service happens at a moment people remember: the turn from one year to the next. The poster should carry anticipation and gratitude, and the time has to be unmistakable, because the hour is the whole point.",
 "Movement in the composition suggests crossing from one side to the other, and the time of the service is given real prominence. The tone is celebratory but still sacred.",
 ["A sense of movement across the layout","Time given real prominence","Celebratory, never casual"]],
"Gems & Treasures · Purple Edition":["One half of a pair.",
 "Two editions of the same event have to stand alone and still belong together. The Purple Edition needed its own identity without breaking the set.",
 "Rich purple leads the palette while layout, type and hierarchy match the Gold Edition exactly. Put the two side by side and they read as one campaign in two moods.",
 ["Shared layout across both editions","Colour carries the personality","Works alone or as a pair"]],
"Gems & Treasures · Gold Edition":["The same structure, a warmer mood.",
 "The Gold Edition is the counterpart to Purple, so the challenge was variation without drift: a different feeling, the same system.",
 "Warm gold tones shift the mood from deep and regal to bright and celebratory, while the grid, type sizes and information order stay identical. Anyone who has seen one will recognise the other.",
 ["Same system, different mood","Hierarchy unchanged between editions","Gold used with restraint"]],
"Mountain Movers · Day Six":["Late in a series, still fresh.",
 "By Day Six, people have seen the earlier posters. This one has to feel connected to them without looking like a copy.",
 "The series layout and type stay, so the set holds together, while the visual focus shifts for the day. The day number keeps its established place, so followers can find the right day instantly.",
 ["Series system preserved","A new focus for the day","Day number where people expect it"]],
"Welcome to Day One":["A greeting before anything else.",
 "The first day of a programme is a first impression. The poster should sound like a host at the door.",
 "An open, friendly composition with a large welcome and a simple information block. It invites people in, then tells them exactly what to do next.",
 ["Warm, open composition","Large welcome message","Simple next steps"]],
"The Bridge Summer Coaching":["Seasonal energy with a clear sign-up.",
 "Summer programmes compete with holidays and plans. The poster has to promise growth and make joining feel easy.",
 "A bright, seasonal palette brings the energy, the programme name stays the anchor, and sign-up details are placed where they can be found in seconds.",
 ["Seasonal colour, steady name","Sign-up details easy to find","Energy without clutter"]],

"Pastors' Seed Family · Day Three Live":["Clear in the three seconds it’s on screen.",
 "Broadcast graphics get a few seconds of attention. Viewers need to know what they’re watching, which day it is and that it’s live, all at once.",
 "The series name and day marker take the top of the hierarchy, built to match Day Two so viewers recognise the programme straight away. Type is sized for screens and phones, not print.",
 ["Series name and day first","Matches the rest of the set","Sized for small screens"]],
"Pastors' Seed Family · Day Two Live":["Same family, new day.",
 "Day Two had to feel like part of a growing set rather than a one-off. Returning viewers should recognise it before they read it.",
 "I locked the structure early (placement, type and colour logic) so each new day only changes the day itself. That consistency is what makes a multi-day broadcast look planned.",
 ["Locked structure for the series","Only the day changes","Consistency reads as quality"]],
"Beyond Expectations":["A title with ambition.",
 "A title like this makes a promise, and the graphic should look like it can keep it.",
 "Bold, forward-leaning typography and a confident use of space give the title momentum. The layout is built for a wide screen, so nothing important sits near the edges.",
 ["Forward momentum in the type","Wide-screen composition","Safe margins for broadcast"]],
"Holy Communion Service":["Reverent, clear and unhurried.",
 "A communion service calls for a graphic that feels respectful. It should inform the viewer without drawing attention to itself.",
 "A restrained palette, measured type and plenty of space create a quiet, dignified look. The service name is clear at a glance, and the supporting text never competes with it.",
 ["Restraint over decoration","Measured, dignified type","Name clear at a glance"]],
"Beyond the Recognition":["Big words, handled with care.",
 "A long, weighty title can easily clog a wide frame. This one needed to stay readable on a phone as well as on a television.",
 "I broke the title across lines for rhythm, gave it strong contrast and let a simple background carry the mood, so the words stay in charge.",
 ["Title broken for rhythm","Strong contrast","Simple, supportive background"]],
"Having It All? · Part 2":["A question that carries over.",
 "Part 2 has to remind returning viewers where they left off and still welcome new ones.",
 "The question mark becomes part of the visual voice, and the part number is easy to spot so nobody wonders which session they’re in. Type and colour are built to sit with the rest of the series.",
 ["Part number clearly marked","The question as a visual hook","Built to sit with the series"]],
"Healing from Silent Struggles":["Sensitive subject, careful design.",
 "People living with quiet pain scroll past loud graphics. This subject deserves a design that feels safe and humane.",
 "Gentle colour, soft contrast and an unhurried layout set a compassionate tone. The title is clear but never shouting, so the graphic can be shared without discomfort.",
 ["A compassionate tone","Soft contrast, clear title","Easy to share"]],
"Importance of Mentorship":["Credible, approachable, easy to follow.",
 "A talk on mentorship asks people to invest in relationships. The graphic should feel trustworthy and personable.",
 "A clean, structured layout with a clear title and a warm accent colour keeps it professional but human. Session details get a dedicated spot, so the graphic works for announcements and live streams alike.",
 ["Professional, but human","A dedicated spot for session details","Works for announcement and live"]],
"Promoting Eye Health":["Awareness, made easy to read.",
 "Health awareness graphics have to be clear first. People should understand the topic and trust the message in a moment.",
 "A clean, bright layout with a direct headline and plenty of space. Colour guides the eye and adds friendliness, but never distracts from the message.",
 ["Clarity before style","A direct headline","Colour as a guide, not decoration"]],

"Graduation Portrait":["A milestone, framed properly.",
 "A graduation post is about one person on one big day. The design’s job is to celebrate them, not to compete with them.",
 "The portrait takes centre stage in a vertical format made for phones, with refined type and a celebratory but dignified touch. Space is left around the face so it never feels crowded.",
 ["The portrait is the hero","Vertical format for phones","Room around the face"]],
"Pastors' Seed Family Birthday Portrait":["Celebration with dignity.",
 "A birthday tribute for a respected leader should feel warm and honouring, not generic.",
 "A polished portrait treatment, refined type and a measured, celebratory palette give it presence. It is designed to look right in a feed full of casual posts.",
 ["Honouring, not generic","Refined type","Stands out in a feed"]],
"Birthday Tribute":["A few words, framed well.",
 "Tribute posts rely on a name and a message. The design has to hold both with care.",
 "A clean layout gives the name and message a natural reading order, with warm colour and a considered frame. It stays personal while staying consistent with the rest of the birthday set.",
 ["A clear reading order","Warm colour","Consistent with the birthday set"]],
"Happy New Month · December":["A monthly ritual, done well.",
 "New-month graphics go out every month, so they have to feel fresh while staying recognisable. December adds a seasonal mood.",
 "A festive but restrained palette marks the season, and the month name is the clear focus. The template logic carries over from other months, which makes the series easy to extend.",
 ["Seasonal mood, restrained","Month name as the focus","A template that repeats"]],
"Welcome to September · Square Edition":["Built for the feed.",
 "Square posts live in the grid and in the timeline. This one needed to read fast and sit well next to other posts.",
 "A centred composition makes the most of the square frame, with a bold welcome and a clean colour story. It crops cleanly in grid views.",
 ["Centred composition","A bold welcome","Crops cleanly in the grid"]],
"Welcome to September · Portrait Edition":["The same welcome, made for the full screen.",
 "The Portrait Edition is for places where vertical wins: stories and mobile feeds. The content stays, but the composition has to be rethought, not just stretched.",
 "I re-composed the layout for the taller frame, using the extra height for a stronger hierarchy and more breathing room. It shares colour and type with the Square Edition, so the two read as a set.",
 ["Re-composed, not stretched","Stronger vertical hierarchy","Matches the Square Edition"]],
"Birthday Celebration":["Joy comes first.",
 "A general birthday graphic has to feel like a party in one glance.",
 "Bright colour, playful shapes and clear, friendly type carry the mood. It is built so the name can change without rebuilding the design.",
 ["Playful and bright","Name can change, design holds","Friendly, readable type"]],

"The Word · Day Five":["One day inside a larger system.",
 "Campaign pieces are rarely seen alone. Day Five has to work as part of a week of content and still earn its own attention.",
 "A shared visual system links every day, and the day marker changes to tell people where they are. Colour and type stay consistent, which makes the whole run look intentional.",
 ["A shared visual system","The day changes, the system doesn’t","Consistency across the run"]],
"Young Ministers' Retreat Countdown":["Anticipation, one day at a time.",
 "A countdown is a promise that something is coming. Each post has to build excitement and show how close it is.",
 "The number is the hero, set large so it reads at a glance, inside a consistent frame so each new post looks like the next step toward the event.",
 ["The number is the hero","A consistent frame","Excitement that builds visually"]],
"NexaSync App Launch · Concept":["A launch, imagined.",
 "This is a concept piece: an exploration of how an app launch could look and feel. It was a chance to test a visual direction and push it.",
 "A modern layout, clean type and a product-first composition aim for a launch announcement that is clear, confident and easy to read in a glance.",
 ["A concept exploration","Product-first composition","Clear in a glance"]],

"Emavericks Studio":["A studio, building its look in public.",
 "Branding a studio means designing a look you have to live with every day. It is ongoing work, and it grows with each post.",
 "Brand and social content are published on Instagram (@emavericks_studio), where every post is a chance to refine the voice, colour and type and make them more recognisable.",
 ["Ongoing and evolving","Voice, colour and type refined in public","Published on Instagram"]],
"Brand Identity Systems":["Logos, colour and type that work as a set.",
 "Growing businesses need more than a logo. They need a system that holds together across everything they put out.",
 "Each identity combines a logo, a colour palette and typography guidelines, so the brand looks consistent on a flyer, a social post or a shopfront sign.",
 ["Logo, palette and type as one set","Guidelines for consistency","Ongoing work"]]
};

/* ═══ build item list ═══ */
const slug=t=>t.toLowerCase().replace(/&/g,"and").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
function defaultCopy(t,c,summary){
 const text={
  "Brand Identity Designs":["A recognizable system, built to travel.","The project needed a clear visual direction that could stay consistent across related campaign pieces and formats.","I used a controlled type hierarchy, repeatable colour language and strong focal imagery to make every execution feel connected.",["Consistent across the series","Clear campaign hierarchy","Built for multiple formats"]],
  "Christocentric Designs":["Faith-centered communication with visual impact.","The goal was to communicate a ministry message clearly while creating an atmosphere that feels reverent, inviting and memorable.","Expressive typography, symbolic imagery and purposeful contrast guide attention from the central message to the practical details.",["Message-led composition","Purposeful spiritual imagery","Readable event information"]],
  "Birthday Flyers":["A personal celebration, designed with character.","This birthday flyer needed to feel joyful and personal while keeping the celebrant as the unmistakable focus.","Portrait treatment, bold type and a celebratory colour palette work together to create a polished social-ready design.",["The celebrant stays central","A joyful visual tone","Optimized for social sharing"]],
  "Other Designs":["A focused exploration of form, type and image.","This piece explores a specific visual problem outside the main campaign categories, from product presentation to typography and social communication.","The composition is shaped around a clear focal point, deliberate spacing and an appropriate finish for its intended platform.",["Clear visual focus","Purpose-led experimentation","Platform-aware execution"]]
 };
 return text[c.n]||["A considered solution, shaped around the brief.",summary||`This ${c.s.toLowerCase()} project responds to a clear audience, purpose and delivery context.`,summary||"The final direction balances hierarchy, usability and visual character so the work communicates quickly and holds attention.",["Purpose-led direction","Clear visual hierarchy","Designed for its real context"]];
}
const items=[];let k=0;
WORKS.forEach(([t,cat,,href,summary])=>{const ci=CATS.findIndex(c=>c.n===cat),c=CATS[ci];k++;items.push({t,ci,n:k,cat,href,summary,slug:slug(t),copy:COPY[t]||defaultCopy(t,c,summary)});});
const bySlug=Object.fromEntries(items.map(i=>[i.slug,i]));
const base=t=>t.split(" · ")[0].replace(/ (Birthday Portrait)$/,"");
const esc=s=>String(s??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const pad=n=>String(n).padStart(2,"0");
const split=t=>{const i=t.indexOf(" · ");return i<0?[t,""]:[t.slice(0,i),t.slice(i+3)]};
const $=s=>document.querySelector(s);
const reduce=matchMedia("(prefers-reduced-motion:reduce)").matches;
const hover=matchMedia("(hover:hover)").matches;
function rng(seed){let s=seed*9301+49297;return()=>{s=(s*9301+49297)%233280;return s/233280}}

/* ═══ generated artwork ═══ */
function artSVG(it){
  const c=CATS[it.ci],[a,b,d]=c.c,W=c.w,H=c.h,r=rng(it.n+3),id="g"+it.n+Math.random().toString(36).slice(2,6);
  const ang=[20,140,200,300][it.n%4];
  let s=`<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <defs><linearGradient id="${id}" gradientTransform="rotate(${ang} .5 .5)"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs>
  <rect width="${W}" height="${H}" fill="url(#${id})"/><g class="mv">`;
  const cx=W*(.25+r()*.5),cy=H*(.18+r()*.4);
  switch(it.n%5){
   case 0:for(let i=1;i<=6;i++)s+=`<circle cx="${cx}" cy="${cy}" r="${i*W*.12}" fill="none" stroke="#fff" stroke-opacity="${.34-i*.04}" stroke-width="${i%2?1.5:7}"/>`;
          s+=`<circle cx="${cx}" cy="${cy}" r="${W*.07}" fill="${d}"/>`;break;
   case 1:for(let i=0;i<22;i++){const t=i/22*Math.PI*2;s+=`<line x1="${cx}" y1="${cy}" x2="${cx+Math.cos(t)*W*1.4}" y2="${cy+Math.sin(t)*W*1.4}" stroke="#fff" stroke-opacity="${i%2?.1:.22}" stroke-width="${i%2?10:3}"/>`}
          s+=`<circle cx="${cx}" cy="${cy}" r="${W*.1}" fill="${d}"/>`;break;
   case 2:for(let i=-6;i<14;i++)s+=`<rect x="${i*W*.12}" y="-20" width="${W*.05}" height="${H+60}" fill="#fff" fill-opacity="${i%3?.1:.2}" transform="rotate(24 ${W/2} ${H/2})"/>`;
          s+=`<circle cx="${W*.72}" cy="${H*.28}" r="${W*.17}" fill="${d}" fill-opacity=".95"/>`;break;
   case 3:for(let y=0;y<9;y++)for(let x=0;x<8;x++)s+=`<circle cx="${20+x*W/7.6}" cy="${20+y*H/8.4}" r="2.6" fill="#fff" fill-opacity=".32"/>`;
          s+=`<circle cx="${cx}" cy="${cy+H*.1}" r="${W*.3}" fill="${d}" fill-opacity=".9"/><circle cx="${cx+W*.12}" cy="${cy+H*.14}" r="${W*.3}" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="2"/>`;break;
   default:s+=`<path d="M-40 ${H*.55} Q ${W*.3} ${H*.25} ${W*.6} ${H*.5} T ${W+40} ${H*.4} V${H+40} H-40Z" fill="#000" fill-opacity=".2"/><path d="M-40 ${H*.7} Q ${W*.35} ${H*.45} ${W*.7} ${H*.68} T ${W+40} ${H*.6} V${H+40} H-40Z" fill="${d}" fill-opacity=".55"/><circle cx="${W*.78}" cy="${H*.2}" r="${W*.11}" fill="#fff" fill-opacity=".85"/>`;
  }
  return s+"</g></svg>";
}
function artBlock(it,{text=true,num=true}={}){
  const c=CATS[it.ci],[m,sub]=split(it.t),src=IMG[it.t];
  return `<div class="art ${c.ar}">
    ${src?`<img src="${esc(src)}" alt="${esc(it.t)}" loading="lazy">`:artSVG(it)}
    ${num?`<span class="num" aria-hidden="true">${pad(it.n)}</span>`:""}
    ${text?`<div class="t"><small>${esc(sub||c.s)}</small>${esc(m)}</div>`:""}
  </div>`;
}
const hoverDescription=it=>it.summary||({
 "Brand Identity Designs":"A cohesive campaign piece using repeatable type, colour and imagery to strengthen recognition.",
 "Christocentric Designs":"A faith-centered visual shaped to communicate the message clearly and invite engagement.",
 "Birthday Flyers":"A personalized celebration graphic with expressive portrait treatment and joyful typography.",
 "Other Designs":"A creative study exploring product presentation, typography, social content or visual technique."
}[it.cat])||`A selected ${CATS[it.ci].s.toLowerCase()} project, presented with its purpose and design thinking.`;
const cardHTML=(it,cls="")=>`<a class="card ${cls}" href="#/work/${it.slug}" data-i="${it.n-1}" data-cat="${esc(it.cat)}" aria-label="${esc(it.t)}, ${esc(it.cat)}">
  ${artBlock(it)}<span class="glare"></span><span class="go" aria-hidden="true">↗</span>
  <span class="hover-copy"><small>Project overview</small><strong>${esc(it.t)}</strong><span>${esc(hoverDescription(it))}</span></span>
  <div class="meta"><b>${esc(it.cat)}</b>${ONGOING.has(it.t)?'<span class="tag on">Ongoing</span>':`<span class="tag">${pad(it.n)}</span>`}</div>
</a>`;

/* ═══ hero ═══ */
const h1=$("#h1");
(function wrap(node,st){[...node.childNodes].forEach(n=>{
  if(n.nodeType===3){const f=document.createDocumentFragment();
    n.textContent.split(/(\s+)/).forEach(p=>{if(!p.trim()){f.append(p);return}
      const s=document.createElement("span");s.className="w";s.textContent=p;s.style.animationDelay=(.1+st.i++*.09)+"s";f.append(s)});
    n.replaceWith(f)}
  else if(n.nodeType===1)wrap(n,st)})})(h1,{i:0});

/* ── hero portrait: B&W with a colour spotlight, wipe-cycling between three photos ── */
const ALT=["Emmanuel in a teal suit and gold bow tie, looking over his shoulder","Emmanuel seated at a table in a teal suit, smiling","Emmanuel in an orange polo, looking up and smiling"];
const PH=$("#ph"),dotsEl=$("#dots"),hint=$("#hint");
const portraitTiles=[...document.querySelectorAll("[data-portrait-switch]")];
portraitTiles.forEach(tile=>tile.addEventListener("click",()=>{
  show(Number(tile.dataset.portraitSwitch));
  play();
}));
PHOTOS.forEach((src,i)=>{
  const f=document.createElement("figure");f.className="sl";
  f.innerHTML=`<img class="bw" src="${src}" alt="" draggable="false"><img class="co" src="${src}" alt="${esc(ALT[i]||"")}" draggable="false">`;
  PH.insertBefore(f,hint);
  const b=document.createElement("button");b.type="button";b.setAttribute("aria-label","Show photo "+(i+1));
  b.onclick=e=>{e.stopPropagation();show(i);play()};dotsEl.append(b);
});
let curSl=-1,timer;
function show(i){
  [...PH.querySelectorAll(".sl")].forEach((s,j)=>{s.classList.toggle("prev",j===curSl&&j!==i);s.classList.toggle("on",j===i)});
  [...dotsEl.children].forEach((d,j)=>{d.classList.toggle("on",j===i);d.setAttribute("aria-current",j===i)});
  const otherPhotos=PHOTOS.map((_,j)=>j).filter(j=>j!==i);
  portraitTiles.forEach((tile,j)=>{
    const photoIndex=otherPhotos[j];
    tile.dataset.portraitSwitch=String(photoIndex);
    tile.querySelector("img").src=PHOTOS[photoIndex];
    tile.setAttribute("aria-label",`Show portrait: ${ALT[photoIndex]}`);
  });
  curSl=i;
}
function play(){clearInterval(timer);if(!reduce)timer=setInterval(()=>show((curSl+1)%PHOTOS.length),5200)}
PH.addEventListener("click",()=>{show((curSl+1)%PHOTOS.length);play()});
show(0);play();if(reduce)$("#heroArt").classList.add("nofill");
let tx=50,ty=42,px=50,py=42,rad=150,trad=150,live=false;
PH.addEventListener("pointermove",e=>{const r=PH.getBoundingClientRect();tx=(e.clientX-r.left)/r.width*100;ty=(e.clientY-r.top)/r.height*100;live=true;trad=240;hint.classList.add("gone")});
PH.addEventListener("pointerleave",()=>{live=false;trad=150});
(function spot(t){
  if(reduce){PH.style.setProperty("--r","900px")}
  else if(!document.getElementById("home").hidden){
    if(!live){tx=50+Math.sin(t/1700)*30;ty=42+Math.cos(t/2300)*28}
    px+=(tx-px)*.08;py+=(ty-py)*.08;rad+=(trad-rad)*.1;
    PH.style.setProperty("--mx",px+"%");PH.style.setProperty("--my",py+"%");PH.style.setProperty("--r",rad+"px");
  }
  if(!reduce)requestAnimationFrame(spot);
})(0);
setTimeout(()=>hint.classList.add("gone"),7000);
/* colour picker: re-themes the whole page */
[["#f2b84b","Gold"],["#f08a3c","Amber"],["#3ecfb2","Teal"],["#f472b6","Rose"]].forEach(([c,n],i)=>{
  const b=document.createElement("button");b.type="button";b.style.background=c;b.title=n;b.setAttribute("aria-label","Accent colour: "+n);b.setAttribute("aria-pressed",i===0);
  b.onclick=()=>{document.documentElement.style.setProperty("--accent",c);$("#sw").querySelectorAll("button").forEach(x=>x.setAttribute("aria-pressed",x===b))};
  $("#sw").append(b);
});
/* sticker posters: real project links */
[["m1",items[0]],["m2",items.find(x=>x.t.includes("Gems & Treasures"))||items[1]||items[0]]].forEach(([id,it])=>{
  const a=$("#"+id);
  if(!a)return;
  a.href="#/work/"+it.slug;a.setAttribute("aria-label","Open "+it.t);a.innerHTML=artBlock(it,{text:false,num:false})+`<b>${esc(split(it.t)[0])}</b>`;
});
/* subtle parallax */
if(hover&&!reduce)addEventListener("mousemove",e=>{const a=$("#heroArt");a.style.setProperty("--px",((e.clientX/innerWidth-.5)*2).toFixed(3));a.style.setProperty("--py",((e.clientY/innerHeight-.5)*2).toFixed(3))});
/* services marquee */
const TAGS=SHOWCASE.tags||CATS.map(c=>c.n);
$("#tr").innerHTML=TAGS.map(t=>`<span>${esc(t)}<i>✦</i></span>`).join("").repeat(4);
/* copy email */
$("#copyem").addEventListener("click",async e=>{
  const b=e.currentTarget,old=b.textContent;
  try{await navigator.clipboard.writeText("projects@arkhimar.com");b.textContent="Copied ✓"}catch(_){b.textContent="projects@arkhimar.com"}
  setTimeout(()=>b.textContent=old,2200);
});

/* ═══ grid + filters ═══ */
const grid=$("#grid");
const fl=$("#filters"),note=$("#catnote");
const names=["All",...CATS.map(c=>c.n)];
const initialCategory=names.includes(SHOWCASE.defaultCategory)?SHOWCASE.defaultCategory:"All";
const categoryNote=category=>CATS.find(c=>c.n===category)?.d??`All ${items.length} projects across ${CATS.length} categories.`;
grid.innerHTML=items.map(it=>cardHTML(it,initialCategory==="All"||it.cat===initialCategory?"pre":"pre hide")).join("");
fl.innerHTML=names.map(c=>`<button type="button" data-f="${esc(c)}" aria-pressed="${c===initialCategory}">${esc(c)}<i>${c==="All"?items.length:items.filter(x=>x.cat===c).length}</i></button>`).join("");
note.textContent=categoryNote(initialCategory);
fl.addEventListener("click",e=>{
  const b=e.target.closest("button");if(!b)return;
  fl.querySelectorAll("button").forEach(x=>x.setAttribute("aria-pressed",x===b));
  const f=b.dataset.f;let n=0;
  grid.querySelectorAll(".card").forEach(c=>{
    const show=f==="All"||c.dataset.cat===f;c.classList.toggle("hide",!show);
    if(show){c.classList.add("pre");void c.offsetWidth;setTimeout(()=>c.classList.remove("pre"),n++*45)}
  });
  note.textContent=categoryNote(f);
});

/* ═══ pointer effects: tilt, glare, spotlight, magnetic buttons, cursor ═══ */
function tiltCards(root){
  root.addEventListener("mousemove",e=>{
    const c=e.target.closest(".card");if(!c)return;
    const r=c.getBoundingClientRect(),px=(e.clientX-r.left)/r.width,py=(e.clientY-r.top)/r.height;
    c.style.setProperty("--ry",((px-.5)*8)+"deg");c.style.setProperty("--rx",((.5-py)*8)+"deg");
    c.style.setProperty("--gx",px*100+"%");c.style.setProperty("--gy",py*100+"%");
  });
  root.addEventListener("mouseout",e=>{const c=e.target.closest(".card");if(c&&!c.contains(e.relatedTarget)){c.style.setProperty("--rx","0deg");c.style.setProperty("--ry","0deg")}});
}
const cur=$("#cur");
if(hover&&!reduce){
  tiltCards(document.body);
  document.querySelectorAll(".svc").forEach(s=>s.addEventListener("mousemove",e=>{
    const r=s.getBoundingClientRect();s.style.setProperty("--mx",(e.clientX-r.left)+"px");s.style.setProperty("--my",(e.clientY-r.top)+"px")}));
  document.body.addEventListener("mousemove",e=>{
    const b=e.target.closest(".mag");if(!b)return;
    const r=b.getBoundingClientRect();b.style.transform=`translate(${(e.clientX-r.left-r.width/2)*.22}px,${(e.clientY-r.top-r.height/2)*.35}px)`;
  });
  document.body.addEventListener("mouseout",e=>{const b=e.target.closest(".mag");if(b)b.style.transform=""});
  let tx=0,ty=0,x=0,y=0;
  addEventListener("mousemove",e=>{tx=e.clientX;ty=e.clientY;cur.classList.add("on");
    const onCard=!!e.target.closest(".card,.fan .p,.next");cur.classList.toggle("big",onCard);cur.textContent=onCard?"View":""});
  document.addEventListener("mouseleave",()=>cur.classList.remove("on"));
  (function loop(){x+=(tx-x)*.2;y+=(ty-y)*.2;cur.style.transform=`translate(${x-cur.offsetWidth/2}px,${y-cur.offsetHeight/2}px)`;requestAnimationFrame(loop)})();
}

/* ═══ scroll: progress bar, parallax ═══ */
const prog=$("#prog");
addEventListener("scroll",()=>{
  const h=document.documentElement;prog.style.transform=`scaleX(${scrollY/Math.max(1,h.scrollHeight-innerHeight)})`;
  const t=$(".stage .tilt");if(t&&!reduce)t.style.setProperty("--py",Math.min(60,scrollY*.06)+"px");
},{passive:true});

/* ═══ reveal observer ═══ */
const io=new IntersectionObserver(es=>es.forEach(e=>{
  if(!e.isIntersecting)return;
  const t=e.target;io.unobserve(t);
  if(t.classList.contains("card")){setTimeout(()=>t.classList.remove("pre"),(+t.dataset.i%4)*70)}
  else t.classList.add("in");
  t.querySelectorAll?.("[data-n]").forEach(el=>{
    const end=+el.dataset.n;let v=0;const tick=()=>{v+=Math.max(1,end/28);if(v>=end){el.textContent=end;return}el.textContent=Math.floor(v);requestAnimationFrame(tick)};tick();
  });
}),{threshold:.12});
const observe=root=>root.querySelectorAll(".rv,.card.pre,.nl").forEach(el=>io.observe(el));
observe(document);

/* ═══ project page ═══ */
function splitTitle(t){
  let i=0;return t.split(" ").map(w=>`<span class="word">${[...w].map(ch=>`<span class="ch" style="--i:${i++}">${esc(ch)}</span>`).join("")}</span>`).join(" ");
}
function renderProject(it){
  const c=CATS[it.ci],[m,sub]=split(it.t),[tag,job,design,notes]=it.copy;
  const full=it.t.replace(" · "," — ");
  const series=items.filter(x=>x!==it&&base(x.t)===base(it.t));
  const more=items.filter(x=>x.ci===it.ci&&x!==it&&!series.includes(x));
  const rel=[...more.slice(it.n%Math.max(1,more.length)),...more].slice(0,3);
  const nx=items[it.n%items.length];
  const [a,b]=c.c;
  $("#project").innerHTML=`<article class="pj">
   <div class="wrap">
     <a class="back" href="#work"><span>←</span> All work</a>
     <div class="pj-head">
       <p class="eyebrow">${esc(c.n)} · ${pad(it.n)} / ${items.length}</p>
       <h1 class="split" aria-label="${esc(full)}">${splitTitle(full)}</h1>
       <p class="tagline">${esc(tag)}</p>
     </div>
     <div class="stage" style="--sbg:linear-gradient(135deg,${a}66,${b}55),#0d1527">
       <div class="tilt" id="tilt">${artBlock(it,{text:false})}</div>
     </div>
   </div>
   <div class="wrap pj-body">
     <aside class="facts rv">
       <div><small>Category</small><span>${esc(c.n)}</span></div>
       <div><small>Type</small><span>${esc(c.s)}</span></div>
       <div><small>Piece</small><span>${pad(it.n)} of ${items.length}</span></div>
       ${ONGOING.has(it.t)?`<div><small>Status</small><span>Ongoing</span></div>`:""}
       ${series.length?`<div><small>Series</small><span>${esc(base(it.t))}</span></div>`:""}
       ${it.href?`<div><small>Project link</small><a href="${esc(it.href)}" target="_blank" rel="noopener noreferrer">Open project →</a></div>`:""}
       ${it.cat==="Product Design"?`<div><small>Artwork</small><a href="${esc(IMG[it.t])}" target="_blank" rel="noopener noreferrer">Open full artwork →</a></div>`:""}
       <div><small>Commission</small><a href="mailto:projects@arkhimar.com?subject=${encodeURIComponent('Design request: something like “'+it.t+'”')}">Ask for something similar →</a></div>
     </aside>
     <div class="copy">
       <div class="rv"><h2>The job</h2><p>${esc(job)}</p></div>
       <div class="rv"><h2>The design</h2><p>${esc(design)}</p></div>
     </div>
   </div>
   <div class="wrap notes">
     <h3>Design notes</h3>
     <ol class="nl">${notes.map((n,i)=>`<li><b>0${i+1}</b><span>${esc(n)}</span></li>`).join("")}</ol>
   </div>
   ${series.length?`<div class="wrap rel rv"><h3>Also in this series</h3><div class="series">${series.map(s=>`<a href="#/work/${s.slug}">${esc(split(s.t)[1]||s.t)} →</a>`).join("")}</div></div>`:""}
   <div class="wrap rel rv"><h3>More ${esc(c.n.toLowerCase())}</h3><div class="mini">${rel.map(r=>cardHTML(r)).join("")}</div></div>
   <a class="next rv" href="#/work/${nx.slug}"><small>Next project · ${pad(nx.n)}</small><h3><span>${esc(nx.t.replace(" · "," — "))}</span><i>→</i></h3></a>
   <div class="wrap rel rv" style="text-align:center;padding-top:70px">
     <h3>Like what you see?</h3>
     <div class="cta" style="justify-content:center"><a class="btn mag" href="mailto:projects@arkhimar.com?subject=Design%20project">Start a project</a><a class="btn ghost mag" href="https://wa.me/2349019828069">WhatsApp</a></div>
   </div>
  </article>`;
  document.title=`${full} — ${c.n} | Emmanuel Ayobami`;
  observe($("#project"));
  // stage tilt + parallax
  const st=$(".stage"),tl=$("#tilt");
  if(hover&&!reduce){
    st.addEventListener("mousemove",e=>{const r=st.getBoundingClientRect(),px=(e.clientX-r.left)/r.width-.5,py=(e.clientY-r.top)/r.height-.5;
      tl.style.transform=`translateY(var(--py,0px)) perspective(1100px) rotateY(${px*10}deg) rotateX(${-py*8}deg)`});
    st.addEventListener("mouseleave",()=>tl.style.transform="translateY(var(--py,0px))");
  }
  tl.style.transform="translateY(var(--py,0px))";
}

/* ═══ router with page transition ═══ */
history.scrollRestoration="manual";
const home=$("#home"),pj=$("#project"),curtain=$("#curtain");
const practiceTitle=document.title;
let view="home",first=true,busy=false;
function transition(fn,label){
  if(reduce||first){fn();return}
  if(busy){return}
  busy=true;$("#curt").textContent=label||"";cur.classList.remove("big");cur.textContent="";
  curtain.classList.add("cover");
  setTimeout(()=>{fn();curtain.classList.replace("cover","leave");
    setTimeout(()=>{curtain.classList.remove("leave");busy=false},600)},620);
}
function route(){
  const h=location.hash,m=h.match(/^#\/work\/([\w-]+)/);
  if(m){
    const it=bySlug[m[1]];if(!it){location.hash="#/";return}
    transition(()=>{renderProject(it);home.hidden=true;pj.hidden=false;view="project";scrollTo(0,0)},it.t.split(" · ")[0]);
  }else if(view==="project"){
    const id=h.replace("#","");
    transition(()=>{pj.hidden=true;home.hidden=false;view="home";document.title=practiceTitle;
      const el=id&&id!=="/"?document.getElementById(id):null;
      if(el){el.scrollIntoView()}else scrollTo(0,0)},"Back to work");
  }else if(h==="#/"){scrollTo({top:0,behavior:"smooth"})}
  first=false;
}
addEventListener("hashchange",route);
addEventListener("keydown",e=>{
  if(view!=="project"||e.target.matches("input,textarea"))return;
  const m=location.hash.match(/^#\/work\/([\w-]+)/);if(!m)return;
  const i=bySlug[m[1]].n-1;
  if(e.key==="ArrowRight")location.hash="#/work/"+items[(i+1)%items.length].slug;
  if(e.key==="ArrowLeft")location.hash="#/work/"+items[(i-1+items.length)%items.length].slug;
});
route();
