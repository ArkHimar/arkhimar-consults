import React, {useEffect, useRef, useState} from 'react';
import {createRoot} from 'react-dom/client';
import {QRCodeSVG} from 'qrcode.react';
import {categories, eventUrl, events as samples, filterLabel, localDay, locations, marketPath, organizers, publishedEvent, readFilters, searchEvents} from './market-catalog.mjs';

type Event = typeof samples[number] | ReturnType<typeof publishedEvent>;
type Filters = ReturnType<typeof readFilters>;
type Dialog = 'filters'|'compare'|'event'|null;
const money = (amount:number|null) => amount === null ? 'Not listed' : amount ? '₦'+new Intl.NumberFormat('en-NG').format(amount) : 'Free';
const fmtDate = new Intl.DateTimeFormat('en-GB',{timeZone:'Africa/Lagos',weekday:'short',day:'numeric',month:'short'});
const fmtTime = new Intl.DateTimeFormat('en-NG',{timeZone:'Africa/Lagos',hour:'numeric',minute:'2-digit',hour12:true});
const dateText = (event:Event) => fmtDate.format(new Date(event.start)) + (event.preview ? ' · ' + fmtTime.format(new Date(event.start)).toUpperCase() : '');
const venueText = (event:Event) => event.preview && event.city !== 'Online' ? event.venue + ', ' + event.city : event.venue;
const params = () => new URLSearchParams(location.search);
const empty = () => readFilters(new URLSearchParams());
const monthLabel = new Intl.DateTimeFormat('en-GB',{timeZone:'UTC',month:'long',year:'numeric'});
const savedKey = 'ticketn.saved-events.v1';
function loadSaved():string[] {
  try {
    const saved = JSON.parse(localStorage.getItem(savedKey) ?? '[]');
    return Array.isArray(saved) ? [...new Set(saved.filter(id => typeof id === 'string' && /^[a-z0-9-]{1,80}$/.test(id)))] : [];
  } catch { return []; }
}

const publicConfig = (globalThis as typeof globalThis & {__TICKETN_AUTH__?: {url?:string; key?:string}}).__TICKETN_AUTH__;
const hasPublicFeed = Boolean(publicConfig?.url && publicConfig?.key);

async function loadPublished(signal: AbortSignal): Promise<Event[]> {
  const pageSize = 500;
  const output: Event[] = [];
  const url = new URL('/rest/v1/ticketn_discovery_events', publicConfig!.url);
  url.searchParams.set('select', 'id,title,venue,date');
  url.searchParams.set('order', 'date.asc,id.asc');
  url.searchParams.set('limit', String(pageSize));
  for (let offset = 0; ; offset += pageSize) {
    url.searchParams.set('offset', String(offset));
    const response = await fetch(url, {headers: {apikey: publicConfig!.key!}, cache: 'no-store', signal});
    if (!response.ok) throw new Error('Live event feed unavailable');
    const rows = await response.json();
    if (!Array.isArray(rows)) throw new Error('Invalid live event feed');
    output.push(...rows.map(publishedEvent));
    if (rows.length < pageSize) return output;
  }
}

function usePublishedEvents() {
  const [published, setPublished] = useState<Event[]>([]);
  const [status, setStatus] = useState(hasPublicFeed ? 'loading' : 'preview');
  useEffect(() => {
    if (!hasPublicFeed) return;
    let pending: AbortController | undefined;
    let active = true;
    const refresh = async () => {
      if (pending || document.hidden) return;
      const request = new AbortController();
      pending = request;
      const timeout = setTimeout(() => request.abort(), 10000);
      try {
        const events = await loadPublished(request.signal);
        if (active) { setPublished(events); setStatus('ready'); }
      } catch {
        if (active) { setPublished([]); setStatus('unavailable'); }
      } finally { clearTimeout(timeout); pending = undefined; }
    };
    void refresh();
    const timer = setInterval(refresh, 15000);
    for (const event of ['online', 'focus', 'pageshow']) window.addEventListener(event, refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      active = false;
      pending?.abort();
      clearInterval(timer);
      for (const event of ['online', 'focus', 'pageshow']) window.removeEventListener(event, refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);
  return {published, status};
}

const paths = {
  search:<><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></>,
  pin:<><path d="M20 10c0 5-8 10-8 10S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></>,
  calendar:<><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/></>,
  heart:<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0l-1 1-1-1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21l7.8-7.6 1-1a5.5 5.5 0 0 0 0-7.8Z"/>,
  filter:<><path d="M4 7h16M4 12h16M4 17h16"/><circle cx="9" cy="7" r="2" fill="var(--surface)"/><circle cx="15" cy="12" r="2" fill="var(--surface)"/><circle cx="10" cy="17" r="2" fill="var(--surface)"/></>,
  arrow:<path d="M4 12h15m-6-6 6 6-6 6"/>,
  close:<path d="m6 6 12 12M18 6 6 18"/>,
};
function Icon({name,size=18,filled=false}:{name:keyof typeof paths;size?:number;filled?:boolean}) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill={filled?'currentColor':'none'} stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}

function Art({event}:{event:Event}) {
  return <div className={'cover '+event.tone} aria-hidden="true">
    <span>TICKETN / EXPERIENCE</span>
    <strong>{event.preview ? event.artwork.split('|').map((line:string)=><React.Fragment key={line}>{line}<br/></React.Fragment>) : event.name}</strong>
  </div>;
}
function CardCover({event}:{event:Event}) {
  const [photo, setPhoto] = useState<'loading'|'ready'|'missing'>('loading');
  const [revealed, setRevealed] = useState(false);
  if (event.preview || photo === 'missing') return <Art event={event}/>;

  return <div className="cover-swipe">
    <img src={'/api/ticketn/event-cover?event='+encodeURIComponent(event.id)}
      alt="" loading="lazy" decoding="async"
      onLoad={() => setPhoto('ready')} onError={() => setPhoto('missing')}/>
    <Art event={event}/>
    {photo === 'ready' && <button type="button" className="cover-toggle" aria-pressed={revealed}
      aria-label={'Show cover for '+event.name} onClick={() => setRevealed(value => !value)}/>}
  </div>;
}
function Card({event,saved,compared,onSave,onOpen,onCompare}:{event:Event;saved:boolean;compared:boolean;onSave:()=>void;onOpen:(e:React.MouseEvent)=>void;onCompare:()=>void}) {
  return <article className="event-card">
    <div className="cover-wrap"><CardCover event={event}/><button type="button" className="save" aria-label={(saved?'Remove ':'Save ')+event.name+(saved?' from saved events':'')} aria-pressed={saved} onClick={onSave}><Icon name="heart" filled={saved} size={19}/></button></div>
    <div className="card-content">
      <p className="category-label">{event.preview ? <>{event.category} <span>· {event.format} · Sample</span></> : 'Published event'}</p>
      <h3><a href={eventUrl(event.id)} onClick={onOpen}>{event.name}</a></h3>
      <p className="date"><time dateTime={event.start}>{dateText(event)}</time></p>
      <p className="venue">{venueText(event)}</p>
      <div className="card-bottom">
        <div><small>{event.price?'FROM':'ADMISSION'}</small><strong>{money(event.price)}</strong></div>
        <a className="button primary compact" href={eventUrl(event.id)} onClick={onOpen}>View event <Icon name="arrow" size={14}/></a>
      </div>
      <label className="compare-choice"><input type="checkbox" checked={compared} onChange={onCompare}/> Compare</label>
    </div>
  </article>;
}

function Select({label,value,onChange,children}:{label:string;value:string;onChange:(value:string)=>void;children:React.ReactNode}) {
  return <select aria-label={label} value={value} onChange={event=>onChange(event.currentTarget.value)}>{children}</select>;
}
function options(values:string[]) {return values.map(value=><option key={value} value={value}>{filterLabel(value)}</option>);}

function Calendar({items,open}:{items:Event[];open:(event:Event)=>void}) {
  const first = items[0]?.start.slice(0,7) || localDay(new Date()).slice(0,7);
  const [selected,setSelected] = useState(first);
  const date = new Date(selected+'-01T00:00:00Z');
  const monthEvents = items.filter(event=> event.start.startsWith(selected)).sort((a,b)=>Date.parse(a.start)-Date.parse(b.start));
  const groups = [...new Set(monthEvents.map(event => event.start.slice(0,10)))];
  function shift(amount:number) {
    const next = new Date(Date.UTC(date.getUTCFullYear(),date.getUTCMonth()+amount,1));
    setSelected(next.toISOString().slice(0,7));
  }
  return <section className="agenda" aria-label="Calendar agenda">
    <div className="month-navigation"><button className="button" onClick={()=>shift(-1)} aria-label="Previous month">←</button><h3 aria-live="polite">{monthLabel.format(date)}</h3><button className="button" onClick={()=>shift(1)} aria-label="Next month">→</button></div>
    {groups.length ? groups.map(day=><section key={day}><h4>{fmtDate.format(new Date(day+'T12:00:00+01:00'))}</h4><ul>{monthEvents.filter(event=>event.start.startsWith(day)).map(event=><li key={event.id}><button className="text-button" onClick={()=>open(event)}>{event.name}</button><span>{event.preview && fmtTime.format(new Date(event.start))+' WAT · '}{venueText(event)}</span></li>)}</ul></section>) : <p>No listings for this month.</p>}
  </section>;
}

type Registration = {number: string; tier: string};

function EventRegistration({event}: {event: Event}) {
  const storageKey = 'ticketn.demo-registration.v1.' + event.id;
  const [tier, setTier] = useState(event.tiers[0].name);
  const [registration, setRegistration] = useState<Registration | null>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) ?? 'null');
      if (/^\d{39}$/.test(saved?.number) && event.tiers.some(option => option.name === saved.tier)) return saved;
    } catch { /* The visitor can still register without browser storage. */ }
    return null;
  });
  const [savedOnDevice, setSavedOnDevice] = useState(true);
  const confirmation = useRef<HTMLHeadingElement>(null);
  const focusConfirmation = useRef(false);

  useEffect(() => {
    if (registration && focusConfirmation.current) confirmation.current?.focus();
  }, [registration]);

  function register() {
    const randomHex = Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, '0')).join('');
    const number = BigInt('0x' + randomHex).toString(10).padStart(39, '0');
    const pass = {number, tier};
    try { localStorage.setItem(storageKey, JSON.stringify(pass)); }
    catch { setSavedOnDevice(false); }
    focusConfirmation.current = true;
    setRegistration(pass);
  }

  if (registration) return <section className="registration-pass" aria-labelledby="registration-title">
    <h3 id="registration-title" ref={confirmation} tabIndex={-1}>Demo registration complete</h3>
    <p>{registration.tier} · {event.name}</p>
    <QRCodeSVG value={registration.number} size={152} marginSize={4} role="img" title="QR code containing your registration number"/>
    <p>Registration number <strong className="registration-number">{registration.number}</strong></p>
    <p className="preview-note">{savedOnDevice ? 'Saved in this browser.' : 'Browser storage is unavailable. Screenshot this code to keep it.'} Demo pass only. No charge or admission.</p>
  </section>;

  return <>
    <fieldset className="tiers"><legend>Example ticket options</legend>
      {event.tiers.map(option => <label key={option.name}>
        <input type="radio" name="tier" checked={tier === option.name} onChange={() => setTier(option.name)}/>
        {option.name}<strong>{money(option.amount)}</strong>
      </label>)}
    </fieldset>
    <p className="preview-note">Register to try a demo QR pass. Prices are illustrative. No charge or admission.</p>
    <button className="button primary" type="button" onClick={register}>Register</button>
  </>;
}

function App() {
  const {published, status: feedStatus} = usePublishedEvents();
  const events = [...published, ...samples];
  const [filters,setFilters] = useState(()=>readFilters(params()));
  const [draft,setDraft] = useState(filters);
  const [query,setQuery] = useState(filters.q);
  const [city,setCity] = useState(filters.city);
  const [date,setDate] = useState(filters.date);
  const [saved,setSaved] = useState(loadSaved);
  const [compared,setCompared] = useState<string[]>([]);
  const [savedOnly,setSavedOnly] = useState(params().get('tab')==='saved');
  const [selectedId,setSelectedId] = useState(params().get('event'));
  const selected = events.find(event=>event.id===selectedId);
  const [modal,setModal] = useState<Dialog>(selectedId?'event':null);
  const [notice,setNotice] = useState('');
  const [limit,setLimit] = useState(6);
  const dialog = useRef<HTMLDialogElement>(null);
  const results = searchEvents(events.filter(event=>!savedOnly || saved.includes(event.id)),filters,new Date(),saved);
  const active = ['q','city','date','category','price','format','organizer','max'].filter(key=>filters[key]);
  const assist = !savedOnly && !active.length && saved.length > 0;
  function sync(next:Filters, showingSaved=savedOnly, eventId?:string, replace=false) {
    const nextParams = new URLSearchParams(Object.entries(next).filter(([,value])=>value));
    if(showingSaved) nextParams.set('tab','saved');
    if(eventId) nextParams.set('event',eventId);
    const url = marketPath +(nextParams.size?'?'+nextParams:'');
    if(location.pathname+location.search!==url) history[replace?'replaceState':'pushState'](null,'',url);
  }
  function update(next:Filters,screen=savedOnly) {
    setFilters(next);setQuery(next.q);setCity(next.city);setDate(next.date);setSavedOnly(screen);setLimit(6);sync(next,screen);
  }
  useEffect(()=>{
    const restore=()=>{
      const current=params();
      const next=readFilters(current);
      setFilters(next);setQuery(next.q);setCity(next.city);setDate(next.date);setSavedOnly(current.get('tab')==='saved');setLimit(6);
      const id=current.get('event');
      setSelectedId(id);setModal(id?'event':null);
    };
    addEventListener('popstate',restore);
    return ()=>removeEventListener('popstate',restore);
  },[]);
  useEffect(()=>{
    if(modal && !dialog.current?.open) dialog.current?.showModal();
    if(!modal && dialog.current?.open) dialog.current.close();
  },[modal]);
  function save(event:Event) {
    const remove=saved.includes(event.id);
    const next=remove?saved.filter(id=>id!==event.id):[...saved,event.id];
    setSaved(next);
    try {localStorage.setItem(savedKey,JSON.stringify(next));} catch {setNotice('Saved for this visit. Browser storage is unavailable.');return;}
    setNotice(remove?event.name+' removed from saved events.':event.name+' saved on this device.');
  }
  function open(event:Event) {setSelectedId(event.id);setModal('event');sync(filters,savedOnly,event.id);}
  function close() {
    if(modal==='event') sync(filters,savedOnly,undefined,true);
    setModal(null);setSelectedId(null);
  }
  function openLink(event:Event,click:React.MouseEvent) {
    if(click.button!==0 || click.metaKey || click.ctrlKey || click.shiftKey || click.altKey) return;
    click.preventDefault();open(event);
  }
  function compare(event:Event) {
    if(compared.includes(event.id)) setCompared(compared.filter(id=>id!==event.id));
    else if(compared.length<3) setCompared([...compared,event.id]);
    else setNotice('Compare up to three events. Remove one to add another.');
  }
  async function share(event:Event) {
    const url=new URL(eventUrl(event.id),location.origin).href;
    try {
      if(navigator.share) await navigator.share({title:event.name,url});
      else {await navigator.clipboard.writeText(url);setNotice('Event link copied.');}
    } catch (error) {
      if(error instanceof DOMException && error.name==='AbortError') return;
      setNotice('Copy the event link from your address bar to share it.');
    }
  }
  return <>
    <a href="#main" className="skip">Skip to events</a>
    <header className="site-header"><div className="wrap header-inner">
      <a className="brand" href="/ticketn" aria-label="Ticketn home">ticketn.</a>
      <nav aria-label="Marketplace"><a href={marketPath} aria-current={!savedOnly?'page':undefined} onClick={e=>{e.preventDefault();update(empty(),false)}}>Discover</a><a href={marketPath+'?tab=saved'} aria-current={savedOnly?'page':undefined} onClick={e=>{e.preventDefault();update(empty(),true)}}>Saved{saved.length? ' ('+saved.length+')':''}</a></nav>
      <div className="account"><a className="organize" href="/ticketn#organize">For organizers</a><a href="/ticketn/sign-in">Sign in</a><a className="button primary compact" href="/ticketn/sign-in?view=sign-up">Sign up</a></div>
    </div></header>
    <main className="wrap" id="main">
      {!savedOnly && <>
        <section className="market-hero">
          <div><p className="eyebrow">The world is your event</p><h1>Find your kind of<br/> extraordinary.</h1><p>Discover experiences worth showing up for.</p></div>
          <div className="hero-ticket" aria-hidden="true"><strong>LIVE</strong><span>THE MOMENT.</span></div>
        </section>
        <form className="search-tools" aria-label="Find events" onSubmit={event=>{event.preventDefault();update({...filters,q:query.trim(),city,date});}}>
          <label className="search-box"><Icon name="search" size={22}/><span className="visually-hidden">Search events, artists or experiences</span><input type="search" placeholder="Search events, artists or experiences" value={query} onChange={e=>setQuery(e.currentTarget.value)} list="event-titles" maxLength={100}/><datalist id="event-titles">{events.map(event=><option value={event.name} key={event.id}/>)}</datalist></label>
          <label><Icon name="pin"/><Select label="Location" value={city} onChange={setCity}><option value="">Any location</option>{options(locations)}</Select></label>
          <label><Icon name="calendar"/><Select label="Date" value={date} onChange={setDate}><option value="">Any date</option>{options(['today','weekend','week','month'])}</Select></label>
          <button className="button primary" type="submit">Find events</button>
        </form>
        <section className="categories" aria-labelledby="categories-title">
          <h2 id="categories-title">Explore by category</h2>
          <div className="category-rail">{['',...categories].map(category=><button type="button" className="pill" key={category} aria-pressed={filters.category===category} onClick={()=>update({...filters,category})}>{category||'All events'}</button>)}</div>
        </section>
      </>}
      <section className="results" aria-labelledby="results-title">
        <header className="results-header">
          <div><h2 id="results-title">{savedOnly?'Saved events':active.length?'Event results':'Events to explore'}</h2><p>{savedOnly?'Events you’ve saved on this device.':'Explore experiences in Lagos and beyond.'}</p></div>
          <div className="result-tools">
            {!savedOnly && <><Select label="Price" value={filters.price} onChange={price=>update({...filters,price})}><option value="">Any price</option>{options(['free','paid'])}</Select>
            <button className="pill" onClick={()=>{setDraft(filters);setModal('filters')}}>Filters <Icon name="filter" size={15}/></button>
            <Select label="Sort events" value={filters.sort} onChange={sort=>update({...filters,sort})}><option value="">Recommended</option><option value="soonest">Soonest first</option><option value="price-low">Price: low to high</option><option value="price-high">Price: high to low</option></Select></>}
            <Select label="Result view" value={filters.view} onChange={view=>update({...filters,view})}><option value="">Grid</option><option value="list">List</option><option value="calendar">Calendar</option></Select>
          </div>
        </header>
        {!!active.length && <div className="active-filters">{active.map(key=><button className="pill" key={key} onClick={()=>update({...filters,[key]:''})} aria-label={'Remove '+key+' filter'}>{key==='max'?'Under '+money(Number(filters[key])):filterLabel(filters[key])} <Icon name="close" size={12}/></button>)}<button className="text-button" onClick={()=>update(empty())}>Clear all</button></div>}
        {assist && <p className="recommendation">Recommendations use the categories you’ve saved on this device.</p>}
        <p className="result-meta" aria-live="polite"><span>{active.length || savedOnly ? results.length+' '+(results.length===1?'event':'events') : 'Featured experiences'}</span><span>{feedStatus==='loading' ? 'Checking published events…' : feedStatus==='unavailable' ? 'Published events temporarily unavailable. Retrying automatically.' : 'Ticket sales unavailable'}</span></p>
        {results.length===0 ? <div className="empty-state"><h3>{feedStatus==='loading'?'Loading published events…':feedStatus==='unavailable'?'Published events are temporarily unavailable.':savedOnly?'No saved events are available.':'No events match your search.'}</h3><p>{savedOnly?'Save an event to find it here later.':'Try another keyword, location or date.'}</p><button className="button primary" onClick={()=>update(empty(),false)}>{savedOnly?'Explore events':'Clear filters'}</button></div> :
          filters.view==='calendar' ? <Calendar items={results} open={open}/> :
            <div className={'event-grid '+(filters.view==='list'?'list':'')}>{results.slice(0,limit).map(event=><Card key={event.id} event={event} saved={saved.includes(event.id)} compared={compared.includes(event.id)} onSave={()=>save(event)} onCompare={()=>compare(event)} onOpen={click=>openLink(event,click)}/>)}</div>}
        {filters.view!=='calendar' && results.length>limit && <div className="load"><button className="button" onClick={()=>setLimit(limit+6)}>Load more events</button></div>}
      </section>
      {compared.length>0 && <aside className="comparison-tray" aria-label="Selected events"><span>{compared.length} selected</span><button className="button primary compact" onClick={()=>setModal('compare')} disabled={compared.length<2}>Compare events</button><button className="text-button" onClick={()=>setCompared([])}>Clear</button></aside>}
      <p className="visually-hidden" role="status">{notice}</p>
    </main>
    <footer className="wrap market-footer"><a className="brand" href="/ticketn">ticketn.</a><p>Life happens live.</p><a href="/ticketn#experience">About Ticketn</a></footer>
    <dialog ref={dialog} onCancel={e=>{e.preventDefault();close()}} aria-labelledby="dialog-title" onClick={e=>{if(e.target===e.currentTarget){const r=e.currentTarget.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close()}}}>
      {modal && <button className="icon-button close" aria-label="Close dialog" onClick={close}><Icon name="close"/></button>}
      {modal==='filters' && <form onSubmit={event=>{event.preventDefault();update(draft);close()}}>
        <h2 id="dialog-title">Filter events</h2><div className="form-grid">
          {([['category','Category',categories],['city','Location',locations],['date','Date',['today','weekend','week','month']],['price','Price',['free','paid']],['format','Format',['Physical','Hybrid','Online']],['organizer','Organizer',organizers]] as const).map(([key,label,values])=><label key={key}>{label}<Select label={label} value={draft[key]} onChange={value=>setDraft({...draft,[key]:value})}><option value="">Any</option>{options(values)}</Select></label>)}
          <label>Maximum price (₦)<input type="number" min="0" max="99999999" step="1" value={draft.max} onChange={event=>setDraft({...draft,max:event.currentTarget.value})}/></label>
        </div><div className="modal-actions"><button type="button" className="button" onClick={()=>setDraft({...empty(),q:draft.q,sort:draft.sort,view:draft.view})}>Clear all</button><button className="button primary" type="submit">Apply filters</button></div>
      </form>}
      {modal==='compare' && <><h2 id="dialog-title">Compare events</h2><div className="table-scroll"><table><thead><tr><th scope="col">Event</th>{events.filter(event=>compared.includes(event.id)).map(event=><th scope="col" key={event.id}>{event.name}</th>)}</tr></thead><tbody>{(['Date','Location','Format','From'] as const).map(row=><tr key={row}><th scope="row">{row}</th>{events.filter(event=>compared.includes(event.id)).map(event=><td key={event.id}>{{Date:dateText(event),Location:venueText(event),Format:event.format || 'Not listed',From:money(event.price)}[row]}</td>)}</tr>)}</tbody></table></div></>}
      {modal==='event' && !selected && <><h2 id="dialog-title">{feedStatus==='loading'?'Loading event…':'Event unavailable'}</h2><p>{feedStatus==='unavailable'?'Published events could not be loaded. Ticketn will retry automatically.':'Only currently published events are shown.'}</p></>}
      {modal==='event' && selected && <>
        <Art event={selected}/><p className="category-label detail-label">{selected.preview ? selected.category+' · Sample event' : 'Published event'}</p>
        <h2 id="dialog-title">{selected.name}</h2>
        <p className="date"><time dateTime={selected.start}>{dateText(selected)}{selected.preview && ' WAT'}</time></p>
        <p>{venueText(selected)}{selected.preview && ' · '+selected.format}</p>
        {selected.preview ? <><p>{selected.description}</p><p>Example organizer <strong>{selected.organizer}</strong></p>
          <EventRegistration key={selected.id} event={selected}/></> : <p className="preview-note">Tickets are not available through Ticketn for this event.</p>}
        <div className="modal-actions"><button className="button" onClick={()=>save(selected)}>{saved.includes(selected.id)?'Remove saved event':'Save event'}</button><button className="button" onClick={()=>void share(selected)}>Share event</button></div>
        <p role="status" className="inline-status">{notice}</p>
      </>}
    </dialog>
  </>;
}

createRoot(document.getElementById('ticketn-market')!).render(<App/>);
