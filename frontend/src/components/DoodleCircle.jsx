import Highlighter from './Highlighter'

const PADDING = [2, 10]

// Hand-drawn circle around one word (rough-notation), drawn in once the word is on screen.
export default function DoodleCircle({ children, color = '#EBC1BF' }) {
  return (
    <Highlighter action="circle" color={color} strokeWidth={2} animationDuration={900} padding={PADDING} isView>
      {children}
    </Highlighter>
  )
}
