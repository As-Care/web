// A downsampled light pyramid keeps the sharp filament and its wider optical halo separate.
function createWinterBloom(renderer) {
  const T = THREE;
  const hdr = renderer.capabilities.isWebGL2 && renderer.extensions.has('EXT_color_buffer_float');
  const color = new T.WebGLRenderTarget(1, 1, { type: hdr ? T.HalfFloatType : T.UnsignedByteType, depthBuffer: true });
  const levels = Array.from({length: 4}, () => new T.WebGLRenderTarget(1, 1, {
    type: color.texture.type, depthBuffer: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter
  }));
  const scene = new T.Scene();
  const camera = new T.Camera();
  const vertex = 'varying vec2 coord; void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}';
  const filter = new T.ShaderMaterial({
    depthTest: false, depthWrite: false, vertexShader: vertex,
    uniforms: { source: {value:null}, stepSize: {value:new T.Vector2()}, threshold: {value:0} },
    fragmentShader: `
      varying vec2 coord; uniform sampler2D source; uniform vec2 stepSize; uniform float threshold;
      vec3 tap(vec2 offset){
        vec3 c=texture2D(source,coord+offset*stepSize).rgb;
        float l=max(c.r,max(c.g,c.b));
        return c*mix(1.,smoothstep(.26,.86,l),threshold);
      }
      void main(){
        vec3 c=tap(vec2(0.))*.20;
        c+=(tap(vec2(-1.,-1.))+tap(vec2(1.,-1.))+tap(vec2(-1.,1.))+tap(vec2(1.,1.)))*.12;
        c+=(tap(vec2(-2.,0.))+tap(vec2(2.,0.))+tap(vec2(0.,-2.))+tap(vec2(0.,2.)))*.08;
        gl_FragColor=vec4(c,1.);
      }`
  });
  const combine = new T.ShaderMaterial({
    depthTest: false, depthWrite: false, vertexShader: vertex,
    uniforms: { image: {value:color.texture}, nearGlow:{value:levels[0].texture}, middle:{value:levels[1].texture},
      wide:{value:levels[2].texture}, haze:{value:levels[3].texture} },
    fragmentShader: `
      varying vec2 coord; uniform sampler2D image,nearGlow,middle,wide,haze;
      void main(){
        vec3 glow=.24*texture2D(nearGlow,coord).rgb+.37*texture2D(middle,coord).rgb+
                  .49*texture2D(wide,coord).rgb+.53*texture2D(haze,coord).rgb;
        vec3 c=texture2D(image,coord).rgb+glow;
        // Roll only the highlights into white; keep the lake and sky at their own exposure.
        float peak=max(c.r,max(c.g,c.b));
        float shoulder=max(peak-.55,0.);
        float mapped=min(peak,.55)+.45*shoulder/(.45+shoulder);
        c*=mapped/max(peak,.000001);
        vec3 display=1.055*pow(max(c,0.),vec3(1./2.4))-.055;
        gl_FragColor=vec4(mix(12.92*c,display,step(vec3(.0031308),c)),1.);
      }`
  });
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),filter);
  quad.frustumCulled=false;scene.add(quad);
  return {
    resize(w,h) {
      color.setSize(w,h);
      levels.forEach((target,i)=>target.setSize(Math.max(1,Math.round(w/2**(i+1))),Math.max(1,Math.round(h/2**(i+1)))));
    },
    render(world,view) {
      renderer.setRenderTarget(color);renderer.render(world,view);
      let source=color;
      quad.material=filter;
      for (const target of levels) {
        filter.uniforms.source.value=source.texture;
        filter.uniforms.stepSize.value.set(1/source.width,1/source.height);
        filter.uniforms.threshold.value=source===color?1:0;
        renderer.setRenderTarget(target);renderer.render(scene,camera);
        source=target;
      }
      quad.material=combine;renderer.setRenderTarget(null);renderer.render(scene,camera);
    }
  };
}
