"use client";

import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import { IconCheck, IconChevronDown } from "@/components/icons/Icons";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { useIsMobile } from "@/hooks/useMediaQuery";
import { normalizeText } from "@/lib/format";
import { cn } from "@/lib/cn";

export interface SelectOption<T extends string = string> {
  value: T;
  label: string;
}

type Place = { left: number; right: number; top?: number; bottom?: number; width: number; maxHeight: number; up: boolean };

const GAP = 8;
const MAX_LIST = 320;

/**
 * Seletor do site no lugar da lista nativa do navegador (pedido da DT Log, 2026-12-11): a lista nativa
 * aparecia com o azul e a fonte do sistema. Este abre um painel branco, com cantos arredondados, título em
 * caixa alta com o ponto vermelho, item escolhido marcado e destaque cinza no item em foco.
 *
 * Acessível como a lista nativa (padrão "combobox só de seleção" da WAI-ARIA): o foco fica no botão,
 * setas e Home/End andam pela lista, Enter ou espaço escolhem, Esc fecha, e digitar uma letra pula para
 * o item que começa com ela. O painel vai para o fim da página (portal), para não ser cortado por blocos
 * com overflow, e abre para cima quando falta espaço embaixo.
 *
 * No celular (até 767 px) a lista abre num painel inferior (BottomSheet), com itens altos para o dedo,
 * fechamento por gesto e as mesmas escolhas; no desktop continua o painel flutuante.
 */
export function Select<T extends string>({
  label,
  value,
  options,
  onChange,
  variant = "pill",
  align = "start",
  placeholder = "Selecione",
  name,
  required,
  error,
  className,
  labelClassName,
}: {
  label: string;
  value: T | "";
  options: SelectOption<T>[];
  onChange: (value: T) => void;
  /** pill: botão redondo da barra do catálogo. field: campo de formulário com rótulo em cima. */
  variant?: "pill" | "field";
  /** Lado em que o painel se alinha ao botão. */
  align?: "start" | "end";
  placeholder?: string;
  name?: string;
  required?: boolean;
  error?: string;
  className?: string;
  /** Rótulo visível ao lado do botão (só no modelo pill). */
  labelClassName?: string;
}) {
  const id = useId();
  const labelId = `${id}-label`;
  const listId = `${id}-list`;
  const msgId = `${id}-msg`;
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [place, setPlace] = useState<Place | null>(null);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const mobile = useIsMobile();
  const typed = useRef({ text: "", at: 0 });

  const selectedIndex = options.findIndex((o) => o.value === value);
  const selected = selectedIndex >= 0 ? options[selectedIndex] : undefined;

  const measure = useCallback(() => {
    const el = trigger.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const vh = window.innerHeight;
    const below = vh - r.bottom - GAP - 12;
    const above = r.top - GAP - 72; // o cabeçalho fixo ocupa o alto da tela
    const want = Math.min(MAX_LIST, options.length * 40 + 52);
    const up = below < Math.min(want, 220) && above > below;
    setPlace({
      left: r.left,
      right: window.innerWidth - r.right,
      width: r.width,
      up,
      ...(up ? { bottom: vh - r.top + GAP } : { top: r.bottom + GAP }),
      maxHeight: Math.max(160, Math.min(MAX_LIST, up ? above : below)),
    });
  }, [options.length]);

  const openList = (at = selectedIndex >= 0 ? selectedIndex : 0) => {
    measure();
    setActive(at);
    setOpen(true);
  };
  const close = (focus = true) => {
    setOpen(false);
    if (focus) trigger.current?.focus({ preventScroll: true });
  };
  const choose = (i: number) => {
    const o = options[i];
    if (o && o.value !== value) onChange(o.value);
    close();
  };

  // Acompanha o botão enquanto a página rola ou muda de tamanho.
  useLayoutEffect(() => {
    if (!open || mobile) return;
    let raf = 0;
    const update = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(measure);
    };
    window.addEventListener("scroll", update, { passive: true, capture: true });
    window.addEventListener("resize", update);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", update, { capture: true });
      window.removeEventListener("resize", update);
    };
  }, [open, mobile, measure]);

  // Fecha ao tocar fora (no celular quem fecha é o fundo do painel inferior).
  useEffect(() => {
    if (!open || mobile) return;
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (trigger.current?.contains(t) || panel.current?.contains(t)) return;
      setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open, mobile]);

  // Mantém o item em foco visível dentro da lista.
  useEffect(() => {
    if (!open || active < 0) return;
    list.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [open, active]);

  const typeahead = (key: string) => {
    const now = Date.now();
    const buf = now - typed.current.at > 600 ? key : typed.current.text + key;
    typed.current = { text: buf, at: now };
    const q = normalizeText(buf);
    const from = open ? active : selectedIndex;
    const n = options.length;
    // Mesma letra repetida: passa para o próximo item que começa com ela.
    const repeat = q.length > 1 && q.split("").every((ch) => ch === q[0]);
    const needle = repeat ? q[0] : q;
    for (let k = 1; k <= n; k++) {
      const i = (from + (repeat || q.length === 1 ? k : k - 1) + n) % n;
      if (normalizeText(options[i].label).startsWith(needle)) return i;
    }
    return -1;
  };

  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    const last = options.length - 1;
    const move = (i: number) => {
      e.preventDefault();
      if (!open) openList(i);
      else setActive(Math.max(0, Math.min(last, i)));
    };
    switch (e.key) {
      case "ArrowDown":
        if (e.altKey && !open) return move(selectedIndex >= 0 ? selectedIndex : 0);
        return move(open ? active + 1 : selectedIndex >= 0 ? selectedIndex : 0);
      case "ArrowUp":
        return move(open ? active - 1 : selectedIndex >= 0 ? selectedIndex : 0);
      case "Home":
        return move(0);
      case "End":
        return move(last);
      case "PageDown":
        return open ? move(active + 8) : undefined;
      case "PageUp":
        return open ? move(active - 8) : undefined;
      case "Enter":
      case " ":
        e.preventDefault();
        if (e.key === " " && open && Date.now() - typed.current.at < 600) {
          const i = typeahead(" ");
          if (i >= 0) setActive(i);
          return;
        }
        if (open) choose(active);
        else openList();
        return;
      case "Escape":
        if (open) {
          e.preventDefault();
          close();
        }
        return;
      case "Tab":
        if (open) setOpen(false);
        return;
      default:
        if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
          const i = typeahead(e.key);
          if (i < 0) return;
          e.preventDefault();
          if (open) setActive(i);
          else if (options[i].value !== value) onChange(options[i].value);
        }
    }
  };

  const pill = variant === "pill";
  const shown = selected?.label ?? placeholder;

  const button = (
    <button
      ref={trigger}
      type="button"
      role="combobox"
      aria-haspopup={mobile ? "dialog" : "listbox"}
      aria-expanded={open}
      aria-controls={open && !mobile ? listId : undefined}
      aria-activedescendant={open && !mobile && active >= 0 ? `${id}-opt-${active}` : undefined}
      aria-labelledby={labelId}
      aria-required={required || undefined}
      aria-invalid={!!error || undefined}
      aria-describedby={error ? msgId : undefined}
      onClick={() => (open ? close() : openList())}
      onKeyDown={onKeyDown}
      className={cn(
        "flex w-full items-center justify-between gap-3 bg-paper text-left transition-[border-color,background-color] duration-300",
        pill
          ? cn("h-10 min-w-[9.75rem] rounded-full border pl-4 pr-3.5 text-[13px] font-[560]", open ? "border-ink" : "border-ink/15 hover:border-ink")
          : cn(
              // Mesmo visual dos outros campos do formulário (borda escura no foco, sem contorno vermelho).
              "h-14 rounded-[14px] border px-4 pt-4 text-[15px] outline-none focus-visible:border-ink",
              error ? "border-signal" : open ? "border-ink" : "border-ink/15 hover:border-ink/40",
            ),
      )}
    >
      <span className={cn("truncate", !selected && "text-steel")}>{shown}</span>
      <IconChevronDown
        size={pill ? 15 : 16}
        className={cn(
          "shrink-0 transition-transform duration-500 ease-[var(--ease-expo)]",
          !pill && "-mt-4",
          open && "rotate-180",
        )}
      />
    </button>
  );

  // Celular: lista de escolha num painel inferior. Setas andam entre as opções; Enter, espaço ou toque escolhem.
  const focusIndex = selectedIndex >= 0 ? selectedIndex : 0;
  const onRadioKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const radios = Array.from(e.currentTarget.querySelectorAll<HTMLButtonElement>('[role="radio"]'));
    const at = radios.indexOf(document.activeElement as HTMLButtonElement);
    const to =
      e.key === "ArrowDown" || e.key === "ArrowRight" ? at + 1
      : e.key === "ArrowUp" || e.key === "ArrowLeft" ? at - 1
      : e.key === "Home" ? 0
      : e.key === "End" ? radios.length - 1
      : null;
    if (to == null) return;
    e.preventDefault();
    radios[Math.max(0, Math.min(radios.length - 1, to))]?.focus();
  };
  const sheet = (
    <BottomSheet open={open && mobile} onClose={() => close()} title={label} closeLabel={`Fechar ${label.toLowerCase()}`} focusClose={false}>
      <div role="radiogroup" aria-label={label} onKeyDown={onRadioKey} className="py-1.5">
        {options.map((o, i) => {
          const isSel = o.value === value;
          return (
            <button
              key={o.value}
              type="button"
              role="radio"
              aria-checked={isSel}
              tabIndex={i === focusIndex ? 0 : -1}
              data-autofocus={i === focusIndex || undefined}
              onClick={() => choose(i)}
              className={cn(
                "flex min-h-[3.25rem] w-full items-center justify-between gap-4 border-b border-ink/[0.06] text-left text-[15px] last:border-b-0",
                isSel ? "font-[600] text-ink" : "text-graphite",
              )}
            >
              <span>{o.label}</span>
              <span
                aria-hidden="true"
                className={cn(
                  "grid h-6 w-6 shrink-0 place-items-center rounded-full border transition-colors duration-200",
                  isSel ? "border-ink bg-ink text-paper" : "border-ink/20 text-transparent",
                )}
              >
                <IconCheck size={12} strokeWidth={2.4} />
              </span>
            </button>
          );
        })}
      </div>
    </BottomSheet>
  );

  const popover = (
    <AnimatePresence>
      {open && place && !mobile && (
        <motion.div
          ref={panel}
          initial={{ opacity: 0, y: place.up ? 6 : -6, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: place.up ? 4 : -4, scale: 0.98, transition: { duration: 0.14 } }}
          transition={{ duration: 0.26, ease: [0.16, 1, 0.3, 1] }}
          style={{
            position: "fixed",
            top: place.top,
            bottom: place.bottom,
            ...(align === "end" ? { right: place.right } : { left: place.left }),
            minWidth: place.width,
            transformOrigin: `${align === "end" ? "right" : "left"} ${place.up ? "bottom" : "top"}`,
          }}
          className="z-[45] max-w-[calc(100vw-2rem)] overflow-hidden rounded-[18px] border border-ink/10 bg-paper shadow-[0_28px_60px_-28px_rgba(11,11,12,0.45),0_2px_6px_rgba(11,11,12,0.05)]"
        >
          <p aria-hidden="true" className="label flex items-center gap-2 px-4 pb-1.5 pt-3.5 text-[10px] text-steel">
            <span className="h-1.5 w-1.5 rounded-full bg-signal" /> {label}
          </p>
          <ul
            ref={list}
            id={listId}
            role="listbox"
            aria-labelledby={labelId}
            tabIndex={-1}
            style={{ maxHeight: place.maxHeight - 40 }}
            className="overflow-y-auto overscroll-contain p-1.5 pt-0.5"
          >
            {options.map((o, i) => {
              const isSel = o.value === value;
              const isActive = i === active;
              return (
                <li
                  key={o.value}
                  id={`${id}-opt-${i}`}
                  data-index={i}
                  role="option"
                  aria-selected={isSel}
                  onPointerMove={() => active !== i && setActive(i)}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => choose(i)}
                  className={cn(
                    "flex min-h-10 cursor-pointer select-none items-center justify-between gap-6 rounded-[12px] px-3 text-[13.5px] transition-colors duration-150",
                    isActive ? "bg-mist text-ink" : "text-graphite",
                    isSel && "font-[600] text-ink",
                  )}
                >
                  <span className="whitespace-nowrap">{o.label}</span>
                  <span
                    aria-hidden="true"
                    className={cn(
                      "grid h-5 w-5 shrink-0 place-items-center rounded-full transition-[opacity,transform] duration-300 ease-[var(--ease-expo)]",
                      isSel ? "scale-100 bg-ink text-paper opacity-100" : "scale-50 opacity-0",
                    )}
                  >
                    <IconCheck size={11} strokeWidth={2.4} />
                  </span>
                </li>
              );
            })}
          </ul>
        </motion.div>
      )}
    </AnimatePresence>
  );

  if (pill) {
    return (
      <div className={cn("flex items-center gap-2", className)}>
        <span id={labelId} className={cn("text-[13px] text-steel", labelClassName)}>
          {label}
        </span>
        <div className="relative">{button}</div>
        {name && <input type="hidden" name={name} value={value} />}
        {mounted && createPortal(popover, document.body)}
        {sheet}
      </div>
    );
  }

  return (
    <div className={className}>
      <div className="relative">
        {button}
        <span id={labelId} className="pointer-events-none absolute left-4 top-2 text-[11px] text-steel">
          {label}
          {required && <span aria-hidden="true"> *</span>}
        </span>
      </div>
      {name && <input type="hidden" name={name} value={value} />}
      {error && (
        <p id={msgId} className="mt-1.5 px-1 text-[12px] text-signal" role="alert">
          {error}
        </p>
      )}
      {mounted && createPortal(popover, document.body)}
      {sheet}
    </div>
  );
}
