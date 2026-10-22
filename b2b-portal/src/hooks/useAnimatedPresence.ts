import { useState, useEffect } from 'react';

/**
 * useAnimatedPresence Hook
 * Adheres to Single Responsibility Principle: coordinates mounting, unmounting,
 * and smooth slow-motion exit animation timing for animated drawers, dropdowns, and modals.
 *
 * @param isOpen - whether the target component is open
 * @param exitDurationMs - duration in milliseconds for the closing animation to play before unmounting
 */
export function useAnimatedPresence(isOpen: boolean, exitDurationMs = 450) {
  const [shouldRender, setShouldRender] = useState(isOpen);
  const [isClosing, setIsClosing] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setShouldRender(true);
      setIsClosing(false);
    } else if (shouldRender) {
      setIsClosing(true);
      const timer = setTimeout(() => {
        setShouldRender(false);
        setIsClosing(false);
      }, exitDurationMs);
      return () => clearTimeout(timer);
    }
  }, [isOpen, shouldRender, exitDurationMs]);

  return { shouldRender, isClosing };
}
