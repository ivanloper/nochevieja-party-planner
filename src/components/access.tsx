'use client'
import { useEffect, useState } from 'react'
import { providers, type Providers } from '@/lib/supabase'
export function useProviders() {
  const [p, set] = useState<Providers | null>(null)
  useEffect(() => {
    void providers().then(set)
  }, [])
  return p
}
