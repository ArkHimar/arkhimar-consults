import React, {useEffect, useRef, useState} from 'react';
import {photoFall, wrapPhoto} from './event-photo-motion.mjs';

type Drag = {id: number; x: number; y: number; active: boolean};
type Props = {name: string; source: string; fallback: React.ReactNode};

export function EventPhotoDeck({name, source, fallback}: Props) {
  const frame = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);
  const motion = useRef(0);
  const dragProgress = useRef(0);
  const wheel = useRef({time: 0, travel: 0, locked: false});
  const [indices, setIndices] = useState<number[]>([]);
  const [active, setActive] = useState(0);
  const [turn, setTurn] = useState<number | null>(null);
  const [ready, setReady] = useState<number[]>([]);
  const [reduce, setReduce] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
  const index = indices.includes(active) ? active : indices[0];
  const next = indices[wrapPhoto(indices.indexOf(index) + 1, indices.length)];
  const upcoming = turn ?? next;
  const multiple = indices.length > 1;
  const far = indices[wrapPhoto(indices.indexOf(upcoming) + 1, indices.length)];
  const layers = [...new Set([far, upcoming, index])].filter(photo => photo !== undefined);

  useEffect(() => {
    const preference = matchMedia('(prefers-reduced-motion: reduce)');
    const change = () => setReduce(preference.matches);
    preference.addEventListener('change', change);
    return () => preference.removeEventListener('change', change);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    let observer: IntersectionObserver | undefined;
    const load = async () => {
      try {
        const response = await fetch(source + '&photos=1', {signal: controller.signal});
        if (!response.ok) return;
        const {count} = await response.json();
        if (Number.isInteger(count) && count > 0 && count <= 5) {
          setIndices(Array.from({length: count}, (_, i) => i));
        }
      } catch { /* Keep the event artwork when photos are unavailable. */ }
    };
    if ('IntersectionObserver' in window && frame.current) {
      observer = new IntersectionObserver(entries => {
        if (entries.some(entry => entry.isIntersecting)) {
          observer?.disconnect();
          void load();
        }
      }, {rootMargin: '160px'});
      observer.observe(frame.current);
    } else void load();
    return () => { observer?.disconnect(); controller.abort(); };
  }, [source]);

  useEffect(() => {
    if (turn === null) return;
    if (reduce) {
      setActive(turn);
      setTurn(null);
      return;
    }
    const start = performance.now();
    const initial = dragProgress.current;
    const paint = (time: number) => {
      const progress = Math.min(1, initial + (time - start) / 360);
      frame.current?.style.setProperty('--photo-angle', photoFall(progress) + 'deg');
      frame.current?.style.setProperty('--photo-travel', String(progress));
      if (progress < 1 && !document.hidden) motion.current = requestAnimationFrame(paint);
      else {
        setActive(turn);
        setTurn(null);
      }
    };
    const settle = () => {
      if (document.hidden) {
        setActive(turn);
        setTurn(null);
      }
    };
    motion.current = requestAnimationFrame(paint);
    document.addEventListener('visibilitychange', settle);
    return () => {
      cancelAnimationFrame(motion.current);
      document.removeEventListener('visibilitychange', settle);
      dragProgress.current = 0;
      frame.current?.style.removeProperty('--photo-angle');
      frame.current?.style.removeProperty('--photo-travel');
    };
  }, [turn, reduce]);

  function select(photo: number) {
    if (turn !== null || photo === index || !indices.includes(photo)) return;
    if (reduce || !ready.includes(index)) setActive(photo);
    else setTurn(photo);
  }

  function step(direction: number) {
    if (multiple) select(indices[wrapPhoto(indices.indexOf(index) + direction, indices.length)]);
  }

  useEffect(() => {
    const stage = frame.current;
    if (!stage || !multiple) return;
    const onWheel = (event: WheelEvent) => {
      const horizontal = Math.abs(event.deltaX) > Math.abs(event.deltaY);
      if ((!horizontal && !(event.shiftKey && document.activeElement === stage)) || event.ctrlKey || event.metaKey) return;
      event.preventDefault();
      const now = performance.now();
      if (now - wheel.current.time > 180) wheel.current = {time: now, travel: 0, locked: false};
      wheel.current.time = now;
      if (wheel.current.locked) return;
      wheel.current.travel += (horizontal ? event.deltaX : event.deltaY) * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? 160 : 1);
      if (Math.abs(wheel.current.travel) >= 38) {
        wheel.current.locked = true;
        step(Math.sign(wheel.current.travel));
      }
    };
    stage.addEventListener('wheel', onWheel, {passive: false});
    return () => stage.removeEventListener('wheel', onWheel);
  }, [indices, index, turn, ready, reduce]);

  function finish(event: React.PointerEvent, commit: boolean) {
    if (drag.current?.id !== event.pointerId) return;
    const displacement = drag.current.x - event.clientX;
    const advance = commit && drag.current.active && Math.abs(displacement) >= 32;
    drag.current = null;
    if (advance && !reduce && ready.includes(index)) step(Math.sign(displacement));
    else {
      dragProgress.current = 0;
      frame.current?.style.removeProperty('--photo-angle');
      if (advance) step(Math.sign(displacement));
    }
  }

  return <div className="event-photo-deck" role={indices.length ? 'group' : undefined} aria-label={indices.length ? name + ' event photos' : undefined}>
    <div ref={frame} className={'event-photo-stage'+(multiple ? ' can-turn' : '')+(turn !== null ? ' is-turning' : '')+(ready.includes(index) ? ' has-photo' : '')}
      role={multiple ? 'group' : undefined} tabIndex={multiple ? 0 : undefined} aria-label={multiple ? 'Swipe or use the arrow keys to browse photos' : undefined}
      onKeyDown={event => {
        if (!multiple || !['ArrowLeft','ArrowRight'].includes(event.key)) return;
        event.preventDefault();
        step(event.key === 'ArrowRight' ? 1 : -1);
      }}
      onPointerDown={event => {
        if (multiple && turn === null && event.button === 0 && event.isPrimary) {
          drag.current = {id: event.pointerId, x: event.clientX, y: event.clientY, active: false};
        }
      }}
      onPointerMove={event => {
        const current = drag.current;
        if (!current || current.id !== event.pointerId) return;
        const dx = current.x - event.clientX;
        if (!current.active) {
          if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(current.y - event.clientY)) return;
          current.active = true;
          event.currentTarget.setPointerCapture(event.pointerId);
        }
        if (!reduce && ready.includes(index)) {
          dragProgress.current = Math.min(.65, Math.abs(dx) / 180);
          frame.current?.style.setProperty('--photo-angle', photoFall(dragProgress.current) + 'deg');
        }
      }}
      onPointerUp={event => finish(event, true)}
      onPointerLeave={event => { if (!drag.current?.active) finish(event, false); }}
      onPointerCancel={event => finish(event, false)}
      onLostPointerCapture={event => finish(event, false)}>
      <div className="event-photo-fallback">{fallback}</div>
      {layers.map(photo => <figure key={photo}
        className={'event-photo-slide '+(photo === index ? 'is-front' : photo === upcoming ? 'is-back' : 'is-far')}
        aria-hidden={photo !== index || !ready.includes(index)}>
        <img src={source + '&photo=' + photo} alt={name + ' · event photo ' + (photo + 1)}
          decoding="async" draggable={false}
          onLoad={() => setReady(list => list.includes(photo) ? list : [...list, photo])}
          onError={() => {
            setIndices(list => list.filter(item => item !== photo));
            setTurn(current => current === photo ? null : current);
          }}/>
      </figure>)}
    </div>
    {multiple && <div className="event-photo-controls">
      <button type="button" onClick={() => step(-1)} aria-label={'Previous photo for '+name}>←</button>
      <select aria-label={'Choose photo for '+name} value={turn ?? index} onChange={event => select(Number(event.currentTarget.value))}>
        {indices.map((photo, i) => <option key={photo} value={photo}>{i + 1} / {indices.length}</option>)}
      </select>
      <button type="button" onClick={() => step(1)} aria-label={'Next photo for '+name}>→</button>
      <span className="event-photo-announcement" aria-live="polite">Photo {indices.indexOf(index) + 1} of {indices.length}</span>
    </div>}
  </div>;
}
