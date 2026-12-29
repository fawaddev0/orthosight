import { useEffect, useRef } from "react";
import type { ReactNode } from "react";
/** Match native choice layout while providing the browser radio keyboard pattern. */
export function RadioGroup({
  label,
  children,
  className = "section",
  checkbox = false,
  required,
  descriptionId,
}: {
  label: string;
  children: ReactNode;
  className?: string;
  checkbox?: boolean;
  required?: boolean;
  descriptionId?: string;
}) {
  const group = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const radios = Array.from(
      group.current?.querySelectorAll<HTMLElement>("[role=radio]") ?? [],
    );
    const active =
      radios.find((item) => item.getAttribute("aria-checked") === "true") ??
      radios.find((item) => !item.hasAttribute("disabled"));
    radios.forEach((item) => {
      item.tabIndex = item === active ? 0 : -1;
    });
  });
  return (
    <div
      ref={group}
      role={checkbox ? "group" : "radiogroup"}
      aria-label={label}
      aria-required={checkbox ? undefined : required}
      aria-describedby={descriptionId}
      className={className}
      onKeyDown={(event) => {
        if (
          ![
            "ArrowLeft",
            "ArrowRight",
            "ArrowUp",
            "ArrowDown",
            "Home",
            "End",
          ].includes(event.key)
        )
          return;
        const radios = Array.from(
          group.current?.querySelectorAll<HTMLElement>(
            "[role=radio]:not([disabled])",
          ) ?? [],
        );
        const index = radios.indexOf(document.activeElement as HTMLElement);
        if (index < 0 || !radios.length) return;
        event.preventDefault();
        const forwardKey = event.currentTarget.closest("[dir]")?.getAttribute("dir") === "rtl" ? "ArrowLeft" : "ArrowRight";
        const next =
          event.key === "Home"
            ? 0
            : event.key === "End"
              ? radios.length - 1
              : (index +
                  (event.key === forwardKey || event.key === "ArrowDown"
                    ? 1
                    : -1) +
                  radios.length) %
                radios.length;
        radios[next]?.focus();
        radios[next]?.click();
      }}
    >
      {children}
    </div>
  );
}
