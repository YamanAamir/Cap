import React, { useEffect, useRef, useState } from "react";

/* ---------------------------------------------------------------------------
 * Shared presentational building blocks for every configurator panel.
 * UI ONLY - no business logic. Every component just calls the handlers it is
 * given, exactly like the old inline selectors did.
 * ------------------------------------------------------------------------- */

export const SECTION_TITLE =
  "text-[22px] sm:text-[28px] font-bold text-[#0a172c] leading-none";

const isCssColor = (v) => typeof v === "string" && /^(#|rgb|hsl|linear-gradient|radial-gradient)/i.test(v);

const swatchBackground = (opt) => {
  if (!opt) return undefined;
  const c = opt.background || opt.color || (isCssColor(opt.value) ? opt.value : undefined);
  return c;
};

/** Small round (or image) preview used inside dropdown rows. */
export const MiniSwatch = ({ opt, size = 24 }) => {
  if (!opt) return null;
  if (opt.img) {
    return <img src={opt.img} alt="" style={{ width: size, height: size }} className="object-contain flex-shrink-0" />;
  }
  const bg = swatchBackground(opt);
  return (
    <span
      className="rounded-full border border-black/10 flex-shrink-0"
      style={{ width: size, height: size, background: bg || "#e5e7eb" }}
    />
  );
};

/** Pill shaped dropdown (UI only - calls onSelect of the chosen option). Always opens downwards. */
export const Dropdown = ({ label, swatch, options, className = "" }) => {
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef(null);
  const menuRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("touchstart", handleOutside, { passive: true });
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("touchstart", handleOutside);
    };
  }, [open]);

  useEffect(() => {
    if (!open || !menuRef.current) return;
    const raf = requestAnimationFrame(() => {
      const menu = menuRef.current;
      if (!menu) return;
      const container = menu.closest('[data-config-scroll="true"]');
      if (!container) return;
      const menuRect = menu.getBoundingClientRect();
      const containerRect = container.getBoundingClientRect();
      const overflowBottom = menuRect.bottom - containerRect.bottom + 16;
      if (overflowBottom > 0) {
        const app = document.querySelector(".sl-app");
        const zoom = app ? parseFloat(getComputedStyle(app).zoom) || 1 : 1;
        container.scrollBy({ top: overflowBottom / zoom, behavior: "smooth" });
      }
    });
    return () => cancelAnimationFrame(raf);
  }, [open]);

  return (
    <div ref={wrapperRef} className={`relative flex-shrink-0 w-[42%] min-w-[130px] max-w-[190px] ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="h-[46px] sm:h-[54px] w-full px-3 rounded-[16px] sm:rounded-[18px] bg-white border border-[#aeaeae] shadow-[0_2px_8px_rgba(0,0,0,0.08)] flex items-center gap-2 sm:gap-3 text-[15px] sm:text-[18px] text-black"
      >
        {swatch}
        <span className="flex-1 text-left truncate">{label}</span>
        <svg viewBox="0 0 24 24" className={`w-5 h-5 flex-shrink-0 transition-transform ${open ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M5 9l7 7 7-7" />
        </svg>
      </button>
      {open && (
        <div
          ref={menuRef}
          style={{ WebkitOverflowScrolling: "touch", touchAction: "pan-y" }}
          className="absolute right-0 top-[calc(100%+6px)] z-50 w-[220px] max-h-[220px] sm:max-h-[260px] overflow-y-auto overscroll-contain bg-white border border-[#aeaeae] rounded-[18px] shadow-[0_8px_40px_rgba(0,0,0,0.18)] p-1.5"
        >
          {options.map((o) => (
            <button
              key={o.key}
              type="button"
              onClick={() => {
                o.onSelect();
                setOpen(false);
              }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left text-[15px] sm:text-[16px] ${o.selected ? "bg-[#e6f3f3] text-[#073f41] font-bold" : "hover:bg-slate-50 text-black"}`}
            >
              {o.swatch}
              <span className="truncate">{o.label}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

/**
 * Row = preview tile + title + "Valgt: x" + dropdown.
 * `options` are the raw option objects of the old selectors
 * (name / value / color / background / img). `isSelected(opt)` and `onPick(opt)`
 * keep the old selection semantics untouched.
 */
export const SwatchDropdownRow = ({ label, hint, options = [], isSelected, onPick, valueText }) => {
  const selected = options.find(isSelected);
  const text = valueText ?? selected?.name ?? "";
  return (
    <div className="mt-3">
      <div className="flex items-center gap-3 sm:gap-4">
        <div className="w-16 h-16 sm:w-[84px] sm:h-[84px] flex-shrink-0 rounded-[16px] sm:rounded-[20px] bg-white border border-[#aeaeae] shadow-[0_2px_8px_rgba(0,0,0,0.08)] overflow-hidden flex items-center justify-center"
          style={selected && !selected.img ? { background: swatchBackground(selected) || "#fff" } : undefined}
        >
          {selected?.img && <img src={selected.img} alt={selected.name} className="w-[85%] h-[85%] object-contain" />}
        </div>
        <div className="flex-1 min-w-0">
          <div className="text-[17px] sm:text-[20px] font-bold text-black leading-tight">{label}</div>
          <p className="text-[13px] sm:text-[16px] text-[#5b6575] mt-1 truncate">{hint ?? `Valgt: ${text}`}</p>
        </div>
        <Dropdown
          label={text || "Vælg"}
          swatch={<MiniSwatch opt={selected} />}
          options={options.map((o, i) => ({
            key: `${o.value ?? o.name}-${i}`,
            label: o.name ?? String(o.value),
            selected: !!isSelected(o),
            swatch: <MiniSwatch opt={o} />,
            onSelect: () => onPick(o),
          }))}
        />
      </div>
      <hr className="border-[#d6d9db] mt-5" />
    </div>
  );
};

/** Gradient text buttons (e.g. Signature / Prestige). `options` are strings. */
export const PillGrid = ({ label, options = [], current, onPick, disabled = false, cols = 2 }) => (
  <div className={`mt-6 ${disabled ? "pointer-events-none opacity-60" : ""}`}>
    {label && <label className={SECTION_TITLE}>{label}</label>}
    <div className={`grid gap-3 mt-4 ${cols === 3 ? "grid-cols-3" : "grid-cols-2"}`}>
      {options.map((type) => (
        <button
          key={type}
          type="button"
          disabled={disabled}
          onClick={() => onPick(type)}
          className={`min-h-[46px] sm:min-h-[52px] px-2 rounded-[14px] sm:rounded-[16px] border border-[#aeaeae] text-[14px] sm:text-[16px] shadow-[0_2px_8px_rgba(0,0,0,0.08)] transition-all duration-200 ${current === type
            ? "bg-gradient-to-b from-[#16777b] to-[#073f41] text-white"
            : "bg-gradient-to-b from-white to-[#d8d8d8] text-[#0a172c] hover:brightness-95"}`}
        >
          {type}
        </button>
      ))}
    </div>
  </div>
);

const YES_VALUES = ["yes", "ja", "true"];
const NO_VALUES = ["no", "nej", "false", "none"];
const Glyph = ({ o }) => {
  const v = String(o.value).toLowerCase();
  if (YES_VALUES.includes(v)) {
    return (
      <svg viewBox="0 0 24 24" className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7" /></svg>
    );
  }
  if (NO_VALUES.includes(v)) {
    return (
      <svg viewBox="0 0 24 24" className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
    );
  }
  return <span className="text-[15px] sm:text-[17px] font-semibold leading-none">{o.icon}</span>;
};

/** Yes / No (or any icon) toggles. options: {value, name, icon}. */
export const ToggleTiles = ({ label, options = [], current, onPick }) => (
  <div className="mt-6">
    {label && <label className="text-[17px] sm:text-[20px] font-bold text-black">{label}</label>}
    <div className="flex flex-wrap gap-3 mt-3">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          title={o.name}
          onClick={() => onPick(o.value)}
          className={`w-14 h-12 sm:w-16 sm:h-14 rounded-[14px] sm:rounded-[16px] border border-[#aeaeae] flex items-center justify-center shadow-[0_2px_8px_rgba(0,0,0,0.08)] transition-all duration-200 ${current === o.value
            ? "bg-gradient-to-b from-[#16777b] to-[#073f41] text-white"
            : "bg-gradient-to-b from-white to-[#d8d8d8] text-[#0a172c] hover:brightness-95"}`}
        >
          <Glyph o={o} />
        </button>
      ))}
    </div>
  </div>
);

/** Grid of image tiles (like Bows "Type"). options: {key,name,img,selected,onPick,text}. */
export const TileGrid = ({ label, valueText, options = [], cols = 5, selectedClass = "bg-white border-2 border-[#073f41] ring-2 ring-[#16777b]/30" }) => (
  <div className="mt-6">
    {label && <label className={SECTION_TITLE}>{label}</label>}
    {valueText ? <p className="text-[13px] sm:text-sm text-[#5b6575] mt-1">{valueText}</p> : null}
    <div className={`grid gap-2 sm:gap-3 mt-4 ${cols === 4 ? "grid-cols-4" : "grid-cols-5"}`}>
      {options.map((o) => (
        <button
          key={o.key}
          type="button"
          title={o.name}
          onClick={o.onPick}
          className={`relative aspect-[1.15/1] rounded-[14px] sm:rounded-[18px] border overflow-hidden transition-all duration-200 flex items-center justify-center ${o.selected
            ? selectedClass
            : "bg-white/25 border-[#9aa6a7]/50 hover:border-[#16777b]"}`}
        >
          {o.img ? (
            <img src={o.img} alt={o.name} className="w-full h-full object-contain p-1.5" />
          ) : (
            <span className="text-[10px] text-slate-400 font-medium text-center px-1">{o.text ?? o.name}</span>
          )}
          {o.selected && (
            <span className="absolute top-1 right-1 w-4 h-4 sm:w-5 sm:h-5 rounded-full bg-[#073f41] text-white flex items-center justify-center shadow-xs">
              <svg viewBox="0 0 24 24" className="w-2.5 h-2.5 sm:w-3 sm:h-3" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12l5 5 9-10" /></svg>
            </span>
          )}
        </button>
      ))}
    </div>
  </div>
);
