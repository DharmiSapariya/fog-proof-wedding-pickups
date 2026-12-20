import assets from '../elements.manifest'
export default function Art({ name, eager = false, ...props }) {
  const { src, w, h } = assets[name]
  return (
    <img
      src={src}
      width={w}
      height={h}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      aria-hidden="true"
      alt=""
      {...props}
    />
  )
}
