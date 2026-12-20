import { useEffect, useMemo } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as T from "three";
import { FullScreenQuad } from "three/examples/jsm/postprocessing/Pass.js";
import { useWire } from "./net";

// View-space contact shading. Read the existing depth buffer, with no second scene pass.
export function Film({ reduced }: { reduced: boolean }) {
  const { gl } = useThree();
  const pipeline = useMemo(() => {
    const target = new T.WebGLRenderTarget(1, 1, {
      depthTexture: new T.DepthTexture(1, 1),
      type: T.HalfFloatType,
      samples: 0,
    });
    const uniforms = {
      picture: { value: target.texture },
      depthBuffer: { value: target.depthTexture },
      pixel: { value: new T.Vector2() },
      proj: { value: new T.Matrix4() },
      frost: { value: 0 },
      fringe: { value: 0 },
      time: { value: 0 },
      air: { value: 0 },
      dark: { value: 0 },
    };
    const shader = new T.ShaderMaterial({
      uniforms,
      depthTest: false,
      depthWrite: false,
      vertexShader: `varying vec2 tc;
 void main(){tc=uv;gl_Position=vec4(position.xy,0.,1.);}`,
      fragmentShader: `uniform sampler2D picture,depthBuffer;
 uniform vec2 pixel;
 uniform float time,air,dark,frost,fringe;
 uniform mat4 proj;
 varying vec2 tc;
 vec3 viewPoint(vec2 p){
  float z=texture2D(depthBuffer,p).r;
  vec4 a=proj*vec4(p*2.-1.,z*2.-1.,1.);
  return a.xyz/a.w;
 }
 void main(){
  vec3 p=viewPoint(tc);
  vec3 normal=normalize(cross(dFdx(p),dFdy(p)));
  float hash=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
  float occlusion=0.;
  float radius=clamp(.103/-p.z,.001,.068);
  vec2 dir=vec2(cos(hash*6.28),sin(hash*6.28));
  vec3 c=texture2D(picture,tc).rgb;
  vec2 v=tc*2.-1.;float edge=dot(v,v);
  vec2 shift=v*edge*fringe*.0023;
  c.r=texture2D(picture,tc+shift).r;c.b=texture2D(picture,tc-shift).b;
  vec3 halo=vec3(0.);
  for(int i=0;i<12;i++){
    float t=(float(i)+1.)/12.;
    vec2 delta=dir*vec2(pixel.x/pixel.y,1.);
    vec3 diff=viewPoint(tc+delta*radius*(.05+.95*t*t))-p;
    float len=max(.0001,length(diff));
    float bias=0.0018+.0004*abs(p.z);
    occlusion+=max(0.,(dot(normal,diff)-bias)/len-.065)*(1.-smoothstep(.025,.37,len));
    halo+=max(texture2D(picture,tc+delta*.018*t*t).rgb-.74,vec3(0.));
    dir=mat2(-.737,.676,-.676,-.737)*dir;
  }
  c=c*(1.-min(.64,occlusion*.18))+halo*.052;
  c=mix(vec3(dot(c,vec3(.23,.66,.11))),c,.79);
  c*=mix(vec3(.86,.90,.94),vec3(.78,.88,1.),air);
  c*=1.-.23*dark;
  c=pow(max(c,vec3(0.)),vec3(1.07,1.05,1.03));
  c+=vec3(.0015,.003,.005);
  c*=1.-.39*smoothstep(.29,1.93,edge);
  float vein=abs(sin(49.*v.x+11.*sin(7.*v.y))+sin(38.*v.y+8.*sin(6.*v.x)));
  float ice=smoothstep(1.42-.97*frost,1.79-.84*frost,max(abs(v.x),abs(v.y))+.23*hash+.11*vein);
  c=mix(c,vec3(.48,.77,1.)*(.46+.38*hash+.16*vein),frost*ice*.85);
  gl_FragColor=vec4(c,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor.rgb+=(fract(hash+floor(time*18.)*.618034)-.5)*.024;
 }`,
    });
    return {
      target,
      uniforms,
      shader,
      count: 0,
      elapsed: 0,
      ratio: 1,
      quad: new FullScreenQuad(shader),
      size: new T.Vector2(),
    };
  }, [gl]);
  useEffect(
    () => () => {
      pipeline.target.dispose();
      pipeline.quad.dispose();
      pipeline.shader.dispose();
    },
    [pipeline],
  );
  useFrame(({ camera, scene }, dt) => {
    const { game: g, deck } = useWire.getState();
    const { target, quad, size, uniforms } = pipeline;
    if (!gl.extensions.has("EXT_color_buffer_float")) {
      gl.render(scene, camera);
      return;
    }
    gl.getDrawingBufferSize(size);
    // Reduce shading cost automatically on integrated GPUs and software WebGL.
    pipeline.count++;
    pipeline.elapsed += Math.min(0.3, dt);
    if (pipeline.count >= 16) {
      const ms = (pipeline.elapsed * 1000) / pipeline.count;
      if (ms > 54) pipeline.ratio = Math.max(0.61, pipeline.ratio - 0.13);
      else if (ms < 20) pipeline.ratio = Math.min(1, pipeline.ratio + 0.065);
      pipeline.elapsed = pipeline.count = 0;
    }
    size.multiplyScalar(pipeline.ratio).floor();
    target.setSize(size.x, size.y);
    uniforms.pixel.value.set(1 / size.x, 1 / size.y);
    uniforms.proj.value.copy(camera.projectionMatrixInverse);
    if (!reduced) uniforms.time.value += dt;
    uniforms.frost.value = g
      ? Math.min(
          reduced ? 0.12 : 0.48,
          Math.max(0, 1 - g.suit[deck].heat / 65) * 0.68,
        )
      : 0;
    uniforms.fringe.value =
      g && !reduced
        ? Math.max(
            g.leg ? 0.35 : 0,
            g.radio ? 0.96 : 0,
            g.suit[deck].charge > Date.now() ? 1.38 : g.suit[deck].attention,
          )
        : 0;
    uniforms.air.value = g?.outside[deck] ? 1 : 0;
    uniforms.dark.value =
      g?.wake && (!g?.outside[deck] || deck === "B") ? 1 : 0;
    gl.setRenderTarget(target);
    gl.render(scene, camera);
    gl.setRenderTarget(null);
    quad.render(gl);
  }, 1);
  return null;
}
