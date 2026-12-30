'use client';

import { usePathname as useAddress } from 'next/navigation';
import { withoutLocale } from './locale-path';

/** The page being shown, whichever language its address is in. */
export const usePathname = () => withoutLocale(useAddress());
