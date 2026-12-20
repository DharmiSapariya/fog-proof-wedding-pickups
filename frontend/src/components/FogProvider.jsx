import { useMemo, useState } from 'react'
import { FogContext } from '../hooks/fogContext'

export default function FogProvider({ children }) {
  const [density, setDensity] = useState(0.35)
  const value = useMemo(() => ({ density, setDensity }), [density])
  return <FogContext.Provider value={value}>{children}</FogContext.Provider>
}
