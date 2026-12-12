import { useEffect } from "react";

let activeLocks = 0;
let savedBodyStyles = null;

export function useLockBodyScroll(locked = true) {
  useEffect(() => {
    if (!locked) return undefined;

    const { body, documentElement } = document;
    if (activeLocks === 0) {
      savedBodyStyles = {
        overflow: body.style.overflow,
        paddingRight: body.style.paddingRight,
      };
      const scrollbarWidth = window.innerWidth - documentElement.clientWidth;
      body.style.overflow = "hidden";
      if (scrollbarWidth > 0)
        body.style.paddingRight = String(scrollbarWidth) + "px";
    }

    activeLocks += 1;
    let released = false;

    return () => {
      if (released) return;
      released = true;
      activeLocks = Math.max(0, activeLocks - 1);
      if (activeLocks === 0 && savedBodyStyles) {
        body.style.overflow = savedBodyStyles.overflow;
        body.style.paddingRight = savedBodyStyles.paddingRight;
        savedBodyStyles = null;
      }
    };
  }, [locked]);
}

export default useLockBodyScroll;
