import { useEffect, useRef } from 'react'
import { useTheme } from '../context/ThemeContext'

const fragmentShader = `
varying vec2 uvScreen;
uniform float time, night;
uniform vec2 pointer, resolution;

vec3 fold(vec3 base, float d, float span, vec3 dye, float phase) {
  float t = clamp(d / span, 0., 1.);
  float w = max(fwidth(d), 1. / resolution.y);
  // Feather both edges and filter the woven highlights at screen resolution.
  float edge = max(2.*w, span*.055);
  float mask = smoothstep(-edge,edge,d) * (1.-smoothstep(.68*span,span,d));
  float wave = t*6.283 + phase;
  float crest = .5+.5*cos(wave);
  float pleat = .5+.5*cos(2.8*wave + sin(phase+t*8.));
  float strand = t*340. + phase*3.;
  float yarn = cos(strand) * (1.-smoothstep(1.,3.,fwidth(strand)));
  float sheen = .11 + .59*crest*crest*crest + .19*pleat*pleat + .022*yarn;
  vec3 silk = mix(dye,vec3(1.,.985,1.),sheen);
  float rim = 1.-smoothstep(0.,max(3.*w,.038*span),abs(d));
  return mix(mix(base,silk,mask*.81),vec3(1.),rim*.46);
}
void main(){
  vec2 p = uvScreen;
  float x = p.x, y = 1.-p.y, t = time*.17;
  float sway = .032*sin(5.*x+t) + .017*cos(8.*x-t*1.4);
  y += sway + dot(pointer,vec2(.034,.022)) * sin(5.*x+2.*y);
  vec3 col = mix(vec3(.45,.70,1.),vec3(.88,.91,1.),smoothstep(-.08,.56,y));
  col = mix(col,vec3(.34,.56,.99),smoothstep(.5,1.08,y));
  float left = .07+.82*x-.075*cos(7.*x+t*.5);
  float right = .92-.89*x+.05*sin(8.*x-t*.7);
  col = fold(col,y-left+.14,.34+.1*cos(8.*x+t),vec3(.45,.32,.99),x*5.+t);
  col = fold(col,y-left,.23+.12*sin(7.*x+t),vec3(.24,.25,1.),2.-x*5.+t);
  col = fold(col,y-right,.16+.09*cos(7.*x+t),vec3(1.,.49,.88),3.*x+t);
  col = fold(col,y-right-.19,.25+.1*sin(6.*x+t),vec3(.04,.29,1.),-x*6.+t);
  col = fold(col,y-.66+.15*cos(5.*x+t),.33,vec3(.58,.36,1.),5.*x-t);
  col = fold(col,y-.95+.15*sin(7.*x-t),.21,vec3(.98,.58,.98),6.*x+t);
  float center = 1.-smoothstep(.06,.34,length((p-vec2(.5,.75))*vec2(1.2,1.)));
  col = mix(col,vec3(.84,.91,1.),.42*center);
  vec3 deep = pow(col,vec3(3.3))*vec3(.52,.49,.72) + vec3(.015,.018,.085);
  // Stable sub-pixel dither breaks up gradient bands without temporal sparkle.
  float grain = fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))))-.5;
  gl_FragColor = vec4(mix(col,deep*(1.-.38*center),night)+grain*.006,1.);
}`

export default function SilkScene() {
  const canvas = useRef(null)
  const { isDark } = useTheme()
  const night = useRef({ value: Number(isDark) })
  useEffect(() => { night.current.value = Number(isDark) }, [isDark])

  useEffect(() => {
    const el = canvas.current
    const motion = matchMedia('(prefers-reduced-motion: reduce)')
    let stopped = false, dispose
    async function mount() {
      const THREE = await import('three')
      if (stopped) return
      const context = el.getContext('webgl2', { powerPreference: 'high-performance', alpha: false, depth: false, stencil: false, antialias: false })
      if (!context) return
      const renderer = new THREE.WebGLRenderer({ canvas: el, context })
      const scene = new THREE.Scene()
      const camera = new THREE.OrthographicCamera(-1,1,1,-1,0,2)
      camera.position.z = 1
      const target = new THREE.Vector2()
      const uniforms = {
        time: { value: 0 }, night: night.current,
        pointer: { value: new THREE.Vector2() }, resolution: { value: new THREE.Vector2() },
      }
      const geometry = new THREE.PlaneGeometry(2,2)
      const material = new THREE.ShaderMaterial({
        uniforms, fragmentShader, depthTest: false, depthWrite: false,
        vertexShader: 'varying vec2 uvScreen; void main(){uvScreen=uv;gl_Position=vec4(position.xy,0.,1.);}',
      })
      scene.add(new THREE.Mesh(geometry,material))
      let frame, last, quality = 1, samples = 0, elapsed = 0
      function resize() {
        const scale = quality * Math.min(devicePixelRatio, 2, Math.sqrt(3200000 / (innerWidth * innerHeight)))
        renderer.setSize(innerWidth * scale, innerHeight * scale, false)
        renderer.getDrawingBufferSize(uniforms.resolution.value)
      }
      function render(now) {
        const dt = last == null ? 0 : Math.min(50, now - last)
        last = now
        uniforms.time.value += dt / 1000
        uniforms.pointer.value.lerp(target, 1 - Math.exp(-dt / 280))
        // Only resize after sustained frame pressure. DOM and SVG stay native.
        elapsed += dt
        if (++samples === 90) {
          const average = elapsed / samples
          const next = average > 23 ? Math.max(.625, quality - .125)
            : average < 17.5 ? Math.min(1, quality + .125) : quality
          if (next !== quality) {
            quality = next
            resize()
          }
          elapsed = samples = 0
        }
        renderer.render(scene,camera)
        frame = requestAnimationFrame(render)
      }
      function refresh() {
        cancelAnimationFrame(frame)
        el.hidden = motion.matches || context.isContextLost()
        if (el.hidden || document.hidden) return
        last = undefined
        elapsed = samples = 0
        resize()
        frame = requestAnimationFrame(render)
      }
      const point = e => target.set(e.clientX/innerWidth-.5,e.clientY/innerHeight-.5)
      const events = [[window,'resize',refresh],[window,'pointermove',point],
        [document,'visibilitychange',refresh],[motion,'change',refresh],
        [el,'webglcontextlost',refresh],[el,'webglcontextrestored',refresh]]
      events.forEach(([node,type,fn]) => node.addEventListener(type,fn))
      dispose = () => {
        events.forEach(([node,type,fn]) => node.removeEventListener(type,fn))
        cancelAnimationFrame(frame)
        geometry.dispose()
        material.dispose()
        renderer.dispose()
      }
      refresh()
    }
    mount().catch(() => { el.hidden = true })
    return () => { stopped = true; dispose?.() }
  }, [])
  return <canvas hidden ref={canvas} className="silk-scene" aria-hidden="true" />
}
