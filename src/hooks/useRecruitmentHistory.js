import { useState, useEffect, useCallback, useRef } from 'react';
import { recruitmentService } from '../services/recruitmentService';
import { apiErrorMessage } from '../services/api';

export default function useRecruitmentHistory(scope) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const sequence = useRef(0);
  const invalidate = useCallback(() => { sequence.current += 1; }, []);
  const reload = useCallback(async () => {
    if (!scope) return null;
    const id = ++sequence.current;
    setLoading(true);
    try {
      const result = await recruitmentService.history();
      if (id === sequence.current) {
        setData({ scope, ...result });
        setError('');
      }
      return result;
    } catch (err) {
      if (id === sequence.current) setError(apiErrorMessage(err, 'Recruitment history is unavailable. Please retry.'));
      return null;
    } finally {
      if (id === sequence.current) setLoading(false);
    }
  }, [scope]);
  useEffect(() => {
    if (!scope) return;
    const start = window.setTimeout(() => void reload(), 0);
    const revalidate = () => { if (document.visibilityState !== 'hidden') void reload(); };
    window.addEventListener('focus', revalidate);
    const timer = window.setInterval(revalidate, 60000);
    return () => {
      window.clearTimeout(start);
      invalidate();
      window.removeEventListener('focus', revalidate);
      window.clearInterval(timer);
    };
  }, [scope, reload, invalidate]);
  return { data: data?.scope === scope ? data : null, loading, error, reload };
}
