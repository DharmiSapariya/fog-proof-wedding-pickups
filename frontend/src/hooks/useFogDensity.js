import { useContext, useEffect } from 'react'
import { FogContext } from './fogContext'

// Pages call this to set the fog density while they are mounted.
export function useFogDensity(next) {
  const { setDensity } = useContext(FogContext)
  useEffect(() => {
    if (typeof next === 'number') setDensity(next)
  }, [next, setDensity])
}
