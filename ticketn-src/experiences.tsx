import * as React from "react";
import { createRoot } from "react-dom/client";
import AdmitOneTicket from "./admit-one-ticket";
import JournalSpreadCarousel, { type JournalSpread } from "./journal-spread-carousel";

const texture = {
  engine: "generative",
  colorBack: "#240b20",
  colorFront: "#9c4773",
  shape: "warp",
  type: "8x8",
  size: 1,
  scale: 1.1,
  rotation: -14,
  offsetX: 0,
  offsetY: 0,
};

const layout = {
  padding: 54 / 741,
  labelTop: 60 / 741,
  labelSize: 16 / 741,
  labelTracking: .12,
  nameTop: 131 / 741,
  nameSize: 89 / 741,
  nameLead: 86 / 741,
  nameTracking: -.045,
  footerTop: 364 / 741,
  footerSize: 14 / 741,
  footerTracking: .14,
  stubSize: 40 / 741,
  stubTracking: .12,
  stubOpacity: .94,
  watermarkSize: 137 / 741,
  watermarkOpacity: .14,
  watermarkColor: "#f8c9e1",
  inkColor: "#fff3fa",
};

function SignatureTicket({ host }: { host: HTMLElement }) {
  const [width, setWidth] = React.useState(0);
  const [hovered, setHovered] = React.useState(false);
  const media = React.useMemo(() => matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)"), []);
  const allowMotion = React.useSyncExternalStore(
    React.useCallback(callback => {
      media.addEventListener("change", callback);
      return () => media.removeEventListener("change", callback);
    }, [media]),
    () => media.matches,
  );

  React.useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)));
    observer.observe(host);
    const observerVisibility = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) setHovered(false);
    });
    observerVisibility.observe(host);
    return () => { observer.disconnect(); observerVisibility.disconnect(); };
  }, [host]);

  if (width < 1) return null;
  return (
    <div className="signature-ticket" role="img" aria-label="Decorative Ticketn ticket. The Live Experience. Be there. Live it. Admit one."
      onPointerEnter={event => { if (event.pointerType === "mouse") setHovered(true); }}
      onPointerLeave={() => setHovered(false)}
      onPointerCancel={() => setHovered(false)}>
      <div aria-hidden="true">
        <AdmitOneTicket
          className="ticketn-rendered-card"
          presenter="TICKETN"
          event="THE LIVE EXPERIENCE"
          name={"BE THERE.\nLIVE IT."}
          venue="YOUR TICKET TO MORE."
          stubText="ADMIT ONE"
          watermark="TN"
          width={width}
          layout={layout}
          texture={{ ...texture, speed: allowMotion && hovered ? .24 : 0 }}
          tilt={allowMotion ? { maxTilt: 8, scale: 1.02, glare: .15 } : false}
        />
      </div>
    </div>
  );
}

const categories = [
  { id: "music", label: "Music & Live Entertainment", headline: "Feel the moment.", caption: "The music. The energy. The memories.", note: "Some nights stay with you forever.", alt: "Concertgoers under magenta stage lighting", tone: "#452039", ticket: "signature" },
  { id: "business", label: "Business & Networking", headline: "Meet what’s next.", caption: "Ideas, connections and new possibilities.", note: "One conversation can change everything.", alt: "Two conference attendees sharing a conversation", tone: "#593923", ticket: "vip" },
  { id: "culture", label: "Arts & Culture", headline: "See differently.", caption: "Discover creativity beyond the ordinary.", note: "Inspiration is everywhere.", alt: "Two visitors looking at paintings in a gallery", tone: "#46304e", ticket: "backstage" },
  { id: "sports", label: "Sports & Adventure", headline: "Live the action.", caption: "Go further. Feel more. Experience everything.", note: "The best moments are never on the sidelines.", alt: "Runners enjoying an outdoor event in a green park", tone: "#254a3f", ticket: "all-access" },
  { id: "community", label: "Faith & Community", headline: "Come together.", caption: "Meaningful experiences. Lasting connections.", note: "There is something powerful about gathering together.", alt: "People of different generations laughing around a table", tone: "#603a2b", ticket: "complimentary" },
  { id: "lifestyle", label: "Lifestyle & Social Experiences", headline: "Make it memorable.", caption: "Good people. Great places. Extraordinary moments.", note: "Life is better experienced together.", alt: "Friends eating at a night market under string lights", tone: "#5f313f", ticket: "general-admission" },
] as const;

const spreads: JournalSpread[] = categories.map(category => ({
  id: category.id,
  label: category.label,
  alt: category.alt,
  paper: category.tone,
  image: `/ticketn/media/moments-${category.id}.jpg`,
  prints: [{ src: `/ticketn/ticket-art/${category.ticket}.svg`, x: 65, y: 63, w: 27, rotate: 7, tape: true }],
  notes: [{ x: 8, y: 56, w: 34, rotate: -4, title: category.headline, body: category.note }],
}));

function TicketnMoments() {
  const [index, setIndex] = React.useState(0);
  const category = categories[index];
  return (
    <>
      <JournalSpreadCarousel spreads={spreads} title="Ticketn Moments" meta="Six stories to explore"
        className="ticketn-journal" height="clamp(420px, 64vw, 690px)" autoPlay={false} onIndexChange={setIndex} />
      <div className="moments-caption">
        <span>{category.label}</span><p>{category.caption}</p>
      </div>
    </>
  );
}

export function mountTicketnExperiences() {
  const hero = document.querySelector<HTMLElement>("#holographic-ticket-root");
  if (hero?.parentElement) createRoot(hero).render(<SignatureTicket host={hero.parentElement} />);
  const journal = document.querySelector("#moments-root");
  if (!journal) return;
  const render = () => createRoot(journal).render(<TicketnMoments />);
  if (typeof IntersectionObserver === "undefined") {
    render();
    return;
  }
  const observer = new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting) {
      observer.disconnect();
      render();
    }
  }, { rootMargin: "240px" });
  observer.observe(journal);
}
