import { useEffect, useState } from 'react';

const KEY = 'bookworm.theme';

/** Dark/light theme persisted in localStorage; applies `.light` on <html>. */
export function useTheme() {
  const [theme, setTheme] = useState(() => (localStorage.getItem(KEY) === 'light' ? 'light' : 'dark'));

  useEffect(() => {
    document.documentElement.classList.toggle('light', theme === 'light');
    localStorage.setItem(KEY, theme);
  }, [theme]);

  return { theme, toggle: () => setTheme((t) => (t === 'dark' ? 'light' : 'dark')) };
}
