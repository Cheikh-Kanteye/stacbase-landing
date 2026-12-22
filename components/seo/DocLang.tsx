'use client'

import { useEffect } from 'react'
import type { Lang } from '@/lib/copy'

/** La langue vient de l'adresse : le document l'annonce aux lecteurs d'écran. */
export function DocLang({ lang }: { lang: Lang }) {
  useEffect(() => {
    document.documentElement.lang = lang
  }, [lang])
  return null
}
