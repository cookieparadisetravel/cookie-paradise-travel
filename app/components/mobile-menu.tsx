"use client";

import { Menu, X } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";
import styles from "./travel-mobile-header.module.css";

export function MobileMenu({ children, action, label = "Main navigation" }: { children: ReactNode; action?: ReactNode; label?: string }) {
  const menuRef = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    const menu = menuRef.current;
    if (!menu) return;

    function closeOutside(event: Event) {
      if (menu?.open && event.target instanceof Node && !menu.contains(event.target)) {
        menu.open = false;
      }
    }
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape" && menu?.open) {
        menu.open = false;
        menu.querySelector("summary")?.focus();
      }
    }
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("focusin", closeOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("focusin", closeOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, []);

  return (
    <details ref={menuRef} className={styles.menu}>
      <summary>
        <Menu size={18} className={styles.menuIcon} aria-hidden="true" />
        <X size={18} className={styles.closeIcon} aria-hidden="true" />
        Menu
      </summary>
      <nav className={styles.links} aria-label={label} onClick={event => {
        if (menuRef.current && event.target instanceof Element && event.target.closest("a")) {
          menuRef.current.open = false;
        }
      }}>
        {children}
        {action && <div className={styles.action}>{action}</div>}
      </nav>
    </details>
  );
}
