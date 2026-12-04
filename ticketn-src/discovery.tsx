import * as React from "react";
import { createRoot } from "react-dom/client";
import { WarpCarousel, type WarpCard } from "./warp-carousel";
import { mountTicketnExperiences } from "./experiences";

const stageColor = "#170810";
const meshLayout = [
  "220033", "200344", "103441", "034410", "344102", "441022", "410223",
].join("");

function mesh(palette: string[]) {
  return Array.from(meshLayout, point => palette[Number(point)]);
}

const cards: WarpCard[] = [
  {
    title: "Music & Live Shows\nTurn up the experience.",
    value: "Feel it.",
    footer: "Live louder.",
    mesh: mesh(["#31051a", "#5b0a2b", "#831839", "#b62559", "#e65e96"]),
    numeral: ["#fff4f7", "#ffb9d3"],
    glow: "#e65e96",
  },
  {
    title: "Arts & Culture\nSee the world differently.",
    value: "Discover.",
    footer: "Experience creativity.",
    mesh: mesh(["#200c32", "#3a1a52", "#56327f", "#8054b2", "#aa75d8"]),
    numeral: ["#fff5ff", "#dbc0ff"],
    glow: "#b794d9",
  },
  {
    title: "Sports & Adventure\nBe part of the action.",
    value: "Go beyond.",
    footer: "Live the moment.",
    mesh: mesh(["#052b2e", "#094743", "#08605b", "#147d71", "#40a891"]),
    numeral: ["#f0fff9", "#9aecd9"],
    glow: "#49bda5",
  },
  {
    title: "Business & Networking\nMeet the people who move you.",
    value: "Connect.",
    footer: "Make it matter.",
    mesh: mesh(["#251522", "#44302a", "#6b4b33", "#986231", "#bb8d53"]),
    numeral: ["#fff9eb", "#ffd599"],
    glow: "#e3b775",
  },
];

function DiscoveryCarousel() {
  const [activeIndex, setActiveIndex] = React.useState(0);
  const [paused, setPaused] = React.useState(false);
  const [focused, setFocused] = React.useState(false);
  const [hovered, setHovered] = React.useState(false);
  const select = (index: number) => setActiveIndex((index + cards.length) % cards.length);

  return (
    <div
      className="louis-discovery"
      onFocus={() => setFocused(true)}
      onBlur={event => {
        if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false);
      }}
      onPointerEnter={event => { if (event.pointerType === "mouse") setHovered(true); }}
      onPointerLeave={() => setHovered(false)}
    >
      <div className="louis-stage">
        <WarpCarousel
          cards={cards}
          index={activeIndex}
          onIndexChange={setActiveIndex}
          autoplay={!paused && !focused && !hovered}
          interval={8}
          step={1}
          background={stageColor}
          font={'"Space Grotesk", Inter, sans-serif'}
          ariaLabel="Discover Ticketn event categories"
          className="louis-warp"
          style={{ minHeight: 0, aspectRatio: "auto" }}
        />
      </div>
      <div className="warp-controls">
        <button type="button" aria-label="Previous category" onClick={() => select(activeIndex - 1)}><svg width="24" height="24" aria-hidden="true"><use href="/ticketn/solar-arrows.svg#left"/></svg></button>
        <div className="warp-dots" role="group" aria-label="Choose an event category">
          {cards.map((card, index) => (
            <button
              key={card.value}
              type="button"
              aria-label={card.title.split("\n")[0]}
              aria-current={index === activeIndex ? "true" : "false"}
              onClick={() => select(index)}
            />
          ))}
        </div>
        <button type="button" aria-label="Next category" onClick={() => select(activeIndex + 1)}><svg width="24" height="24" aria-hidden="true"><use href="/ticketn/solar-arrows.svg#right"/></svg></button>
        <button type="button" aria-label={paused ? "Resume carousel" : "Pause carousel"} onClick={() => setPaused(value => !value)}>
          {paused ? "▶" : "Ⅱ"}
        </button>
      </div>
    </div>
  );
}

const mount = document.querySelector("#louis-warp-root");
if (mount) createRoot(mount).render(<DiscoveryCarousel />);
mountTicketnExperiences();
