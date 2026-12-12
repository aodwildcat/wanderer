// hpwhs fork: true on phone-sized screens, following rotation and resizing.
import { useEffect, useState } from 'react';

import { PHONE_MEDIA_QUERY } from '@/hooks/Mapper/helpers/hpwhs/mobileLayout';

const query = () => (typeof window !== 'undefined' && window.matchMedia ? window.matchMedia(PHONE_MEDIA_QUERY) : null);

export const useIsPhone = () => {
  const [isPhone, setIsPhone] = useState(() => query()?.matches ?? false);

  useEffect(() => {
    const mq = query();
    if (!mq) return;
    const onChange = () => setIsPhone(mq.matches);
    onChange();
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return isPhone;
};
