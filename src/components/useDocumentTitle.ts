import { useEffect } from 'react';

/** Browser tab title per page ("Denetim kayıtları · Yönetici Paneli · CONNECT"). */
export function useDocumentTitle(...parts: string[]) {
  const title = [...parts, 'CONNECT'].join(' · ');
  useEffect(() => {
    const previous = document.title;
    document.title = title;
    return () => {
      document.title = previous;
    };
  }, [title]);
}
