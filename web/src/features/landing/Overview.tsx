// The texture source doubles as the still view while the renderer initializes.
export function Overview() {
  return <picture className="os-overview">
    <source media="(max-width: 760px)" srcSet="/landing/body-2048.webp" />
    <img src="/landing/body-4096.webp" width="4096" height="4096" fetchPriority="high" draggable="false"
      alt="Male upper body with the neck, upper back and arms highlighted in orange" />
  </picture>
}
