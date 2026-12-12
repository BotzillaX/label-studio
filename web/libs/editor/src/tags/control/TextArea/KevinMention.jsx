// kevin: "/" + number in a comment picks a region ("6 Sonstiges") with the arrow keys and Enter.
// [eigene Lösung] Label Studio has no mention picker; built from the editor's own pieces:
// annotation.regions, region.region_index and region.labelName (AreaMixin).
import { forwardRef, useCallback, useState } from "react";
import { isAlive } from "mobx-state-tree";

const MAX_ITEMS = 8;

const regionsOf = (annotation) => {
  if (!annotation || !isAlive(annotation)) return [];
  return (annotation.regions ?? [])
    .filter((r) => isAlive(r) && !r.classification && r.region_index !== undefined)
    .map((r) => ({
      id: r.id,
      idx: r.region_index,
      label: r.labelName || r.labels?.join?.(", ") || "Box",
    }))
    .sort((a, b) => a.idx - b.idx);
};

// The "/" being typed right before the caret: its position and the digits after it.
const slashQuery = (text, caret) => {
  const before = text.slice(0, caret);
  const m = before.match(/(^|\s)\/(\d*)$/);

  if (!m) return null;
  return { at: caret - m[2].length - 1, digits: m[2] };
};

export const KevinMention = forwardRef(({ Comp, annotation, value, onValue, onKeyDown, ...rest }, ref) => {
  const [menu, setMenu] = useState(null); // { at, caret, digits, items, active }

  const update = useCallback(
    (el) => {
      if (!el) return;
      const text = el.value ?? "";
      const caret = el.selectionStart ?? text.length;
      const q = slashQuery(text, caret);

      if (!q) {
        setMenu(null);
        return;
      }
      const items = regionsOf(annotation)
        .filter((r) => q.digits === "" || String(r.idx).startsWith(q.digits))
        .slice(0, MAX_ITEMS);

      setMenu((old) => ({
        ...q,
        caret,
        items,
        active: old && old.digits === q.digits ? Math.min(old.active, Math.max(items.length - 1, 0)) : 0,
      }));
    },
    [annotation],
  );

  const pick = useCallback(
    (el, item) => {
      if (!menu || !item) return;
      const text = el.value ?? "";
      const insert = `[${item.idx} ${item.label}]`;
      const next = text.slice(0, menu.at) + insert + text.slice(menu.caret);
      const caret = menu.at + insert.length;

      setMenu(null);
      onValue(next);
      requestAnimationFrame(() => {
        try {
          el.focus();
          el.setSelectionRange(caret, caret);
        } catch (e) {}
      });
    },
    [menu, onValue],
  );

  const keyDown = (e) => {
    if (menu && menu.items.length) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        e.stopPropagation();
        const step = e.key === "ArrowDown" ? 1 : -1;
        const n = menu.items.length;

        setMenu({ ...menu, active: (menu.active + step + n) % n });
        return;
      }
      if (e.key === "Enter" || e.key === "Tab") {
        e.preventDefault();
        e.stopPropagation();
        pick(e.target, menu.items[menu.active]);
        return;
      }
    }
    if (menu && e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      setMenu(null);
      return;
    }
    onKeyDown?.(e);
  };

  return (
    <div style={{ position: "relative" }}>
      <Comp
        {...rest}
        ref={ref}
        value={value}
        onKeyDown={keyDown}
        onKeyUp={(e) => {
          rest.onKeyUp?.(e);
          if (!["ArrowDown", "ArrowUp", "Enter", "Tab", "Escape"].includes(e.key) || !menu) update(e.target);
        }}
        onClick={(e) => {
          rest.onClick?.(e);
          update(e.target);
        }}
        onBlur={(e) => {
          rest.onBlur?.(e);
          setTimeout(() => setMenu(null), 150);
        }}
      />
      {menu && (
        <div
          role="listbox"
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            top: "100%",
            zIndex: 1000,
            background: "var(--color-neutral-background, #fff)",
            border: "1px solid var(--color-neutral-border, #ccc)",
            borderRadius: 6,
            boxShadow: "0 4px 12px rgba(0,0,0,.18)",
            padding: 4,
            fontSize: 13,
          }}
          onMouseDown={(e) => e.preventDefault()}
        >
          {menu.items.length === 0 ? (
            <div style={{ padding: "4px 8px", opacity: 0.6 }}>Keine Markierung mit Nummer {menu.digits}</div>
          ) : (
            menu.items.map((it, i) => (
              <div
                key={it.id}
                role="option"
                aria-selected={i === menu.active}
                style={{
                  padding: "4px 8px",
                  borderRadius: 4,
                  cursor: "pointer",
                  background: i === menu.active ? "var(--color-primary-emphasis, #dbe4ff)" : "transparent",
                }}
                onMouseEnter={() => setMenu({ ...menu, active: i })}
                onMouseDown={(e) => {
                  e.preventDefault();
                  const el = e.currentTarget.parentElement?.previousElementSibling;
                  const area = el?.tagName === "TEXTAREA" ? el : el?.querySelector?.("textarea,input");

                  if (area) pick(area, it);
                }}
              >
                <b>{it.idx}</b> {it.label}
              </div>
            ))
          )}
          <div style={{ padding: "2px 8px", opacity: 0.55, fontSize: 11 }}>↑ ↓ wählen · Enter übernehmen · Esc zu</div>
        </div>
      )}
    </div>
  );
});
