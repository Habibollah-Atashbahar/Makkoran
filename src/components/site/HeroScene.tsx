/** The Chabahar shore: Martian mountains, a dhow and moving waves. Pure CSS/SVG, no JavaScript. */
const wave = (y: number, amp: number, len: number) => {
  let d = `M0 ${y}`;
  for (let x = 0; x < 3200; x += len) d += `q${len / 4} ${-amp} ${len / 2} 0t${len / 2} 0`;
  return `${d}V200H0Z`;
};

export default function HeroScene() {
  return (
    <div className="hero-scene pointer-events-none absolute inset-0 overflow-hidden ltr:-scale-x-100" aria-hidden>
      <div className="absolute start-auto top-[46%] left-[12%] h-14 w-14 rounded-full bg-[#fdf6e0] shadow-[0_0_0_14px_rgba(253,246,224,.35),0_0_0_32px_rgba(253,246,224,.2)] sm:top-10 sm:left-[16%] sm:h-32 sm:w-32 sm:shadow-[0_0_0_28px_rgba(253,246,224,.35),0_0_0_64px_rgba(253,246,224,.2)]" />
      { }
      <img src="/scene/mountains.svg" alt="" width={1600} height={310} fetchPriority="high" className="absolute bottom-[108px] left-0 h-[150px] w-full object-cover object-[20%_100%] sm:bottom-[132px] sm:h-[270px]" />
      <div className="absolute inset-x-0 bottom-0 h-[112px] bg-gradient-to-b from-[#8fcfdd] to-[#4ba0b9] sm:h-[136px]" />
      <svg viewBox="-100 -140 200 170" className="hero-boat absolute bottom-[62px] left-[12%] w-28 sm:bottom-[74px] sm:left-[20%] sm:w-44">
        <path d="M-92 -26C-60 -14 40 -12 92 -40C84 -8 66 14 44 18H-52C-74 14 -88 -4 -92 -26Z" fill="#7a5c3a" />
        <path d="M-91 -20C-60 -8 42 -6 90 -34l-3 9C44 1 -58 0 -88 -11Z" fill="#f3f5f4" opacity=".85" />
        <path d="M-70 -20v-26h44v28Z" fill="#f3f5f4" />
        <path d="M-74 -46h52v6h-52ZM-62 -40h10v9h-10zM-46 -40h10v9h-10z" fill="#2c7a96" />
        <path d="M12 -18V-128" stroke="#5d452b" strokeWidth="5" />
        <path d="M16 -124C58 -100 74 -62 72 -34L16 -26Z" fill="#fdfaf1" />
        <path d="M8 -112C-14 -86 -22 -62 -20 -50L8 -34Z" fill="#e8d4a2" />
      </svg>
      {[
        { y: 24, amp: 12, len: 400, fill: "#7ec4db", o: 0.75, cls: "hero-wave-1", h: "h-[76px] sm:h-[92px]" },
        { y: 22, amp: 13, len: 533, fill: "#ffffff", o: 0.85, cls: "hero-wave-2", h: "h-[50px] sm:h-[58px]" },
        { y: 30, amp: 10, len: 800, fill: "var(--color-sun-500)", o: 1, cls: "", h: "h-[42px] sm:h-[48px]" },
      ].map((w) => (
        <svg key={w.fill} viewBox="0 0 3200 100" preserveAspectRatio="none" className={`absolute bottom-0 left-0 w-[200%] ${w.h} ${w.cls}`}>
          <path d={wave(w.y, w.amp, w.len === 533 ? 1600 / 3 : w.len)} fill={w.fill} opacity={w.o} />
        </svg>
      ))}
    </div>
  );
}
