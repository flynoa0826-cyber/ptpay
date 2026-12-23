/* 실시간 3D 휴대폰. WebGL 하나로 그려서 각 캔버스에 옮깁니다. 라이브러리 없음. 단위 mm, 화면 배치는 u 단위 */
(function(){
var W=71.5,HH=149.7,D=8.2,K=300/W,PZ=1700,gl,cv=document.createElement('canvas'),ok=false;
try{gl=cv.getContext('webgl2',{alpha:true,antialias:true,premultipliedAlpha:true,powerPreference:'high-performance'})}catch(e){}
window.Phone3D={ok:false,load:function(){},draw:function(){}};if(!gl)return;
/* ── 모양 ── */
var V=[],I=[];
function contour(w,h,r,cx,cy,n){var e=2.5,o=[],q=[[1,1],[-1,1],[-1,-1],[1,-1]];for(var k=0;k<4;k++)for(var i=0;i<=n;i++){var a=i/n*Math.PI/2,c=Math.cos(a),s=Math.sin(a);if(k%2){var t=c;c=s;s=t}c=Math.max(c,0);s=Math.max(s,0);
 var x=Math.pow(c,2/e),y=Math.pow(s,2/e),nx=Math.pow(x,e-1),ny=Math.pow(y,e-1),l=Math.hypot(nx,ny);o.push([cx+q[k][0]*(w/2-r+r*x),cy+q[k][1]*(h/2-r+r*y),q[k][0]*nx/l,q[k][1]*ny/l])}return o}
function sweep(c,P,m,f){var b=V.length/7,n=c.length,p=P.length;c.forEach(function(q){P.forEach(function(s){var v=[q[0]-q[2]*s[0],q[1]-q[3]*s[0],s[1]],w=[q[2]*s[2],q[3]*s[2],s[3]];if(f){v=f(v,1);w=f(w,0)}V.push(v[0],v[1],v[2],w[0],w[1],w[2],m)})});
 for(var i=0;i<n;i++)for(var j=0;j<p-1;j++){var a=b+i*p+j,d=b+(i+1)%n*p+j;I.push(a,d,a+1,a+1,d,d+1)}}
function cap(c,ins,z,nz,m,f){var b=V.length/7,cx=0,cy=0;c.forEach(function(q){cx+=q[0]/c.length;cy+=q[1]/c.length});function put(v,w){if(f){v=f(v,1);w=f(w,0)}V.push(v[0],v[1],v[2],w[0],w[1],w[2],m)}
 put([cx,cy,z],[0,0,nz]);c.forEach(function(q){put([q[0]-q[2]*ins,q[1]-q[3]*ins,z],[0,0,nz])});for(var i=0;i<c.length;i++)I.push(b,b+1+i,b+1+(i+1)%c.length)}
function arc(i0,z0,r,a0,a1,n){var o=[];for(var k=0;k<=n;k++){var a=(a0+(a1-a0)*k/n)*Math.PI/180,x=Math.cos(a),y=Math.sin(a);o.push([i0-x*r,z0+y*r,x,y])}return o}
var z=D/2,body=contour(W,HH,12.6,0,0,20);
/* 옆면 금속: 앞뒤 모서리를 둥글린 단면 */
sweep(body,[[1.15,z-.12,-.6,.8],[1.0,z,0,1]].concat(arc(1.0,z-1.0,1.0,90,0,8),arc(1.0,-z+1.0,1.0,0,-90,8),[[1.15,-z+.12,-.6,-.8]]),0);
/* 앞 유리, 뒷 유리: 가장자리가 살짝 휜 2.5D */
sweep(body,[[1.15,z-.16,.75,.66],[1.45,z+.02,.5,.87],[1.9,z+.16,.22,.975],[2.5,z+.22,0,1]],1);cap(body,2.5,z+.22,1,1);
sweep(body,[[1.15,-z+.16,.75,-.66],[1.45,-z-.02,.5,-.87],[1.9,-z-.16,.22,-.975],[2.5,-z-.22,0,-1]],2);cap(body,2.5,-z-.22,-1,2);
/* 버튼: 오른쪽 전원, 왼쪽 음량 2개 */
function btn(sd,cy,len){var c=contour(len,3.1,1.5,0,0,8),f=function(v,p){return[sd*(v[2]+(p?W/2:0)),v[0]*1+(p?cy:0),v[1]]};sweep(c,[[0,-.6,1,0],[0,.25,1,0],[.12,.42,.7,.7],[.35,.5,0,1]],7,f);cap(c,.35,.5,1,7,f)}
btn(1,22,19);btn(-1,31,11.5);btn(-1,16.5,11.5);
/* 뒤에서 보면 왼쪽 위: 카메라 */
var CX=W/2-20.4,CY=HH/2-20.6,zb=-z-.22,pl=contour(32.5,32.5,9.5,CX,CY,14);
sweep(pl,[[-.7,zb+.02,.5,-.86],[-.25,zb-.25,.8,-.6],[0,zb-.8,1,0],[.25,zb-1.25,.7,-.7],[.75,zb-1.42,0,-1]],5);cap(pl,.75,zb-1.42,-1,5);
var LN=[[CX+7.1,CY+7.1,6.5],[CX+7.1,CY-7.1,6.5],[CX-7.3,CY,6.5]],zl=zb-1.42;
LN.forEach(function(l){var c=contour(l[2]*2,l[2]*2,l[2]-.001,l[0],l[1],14);c=[];for(var i=0;i<56;i++){var a=i/56*Math.PI*2;c.push([l[0]+Math.cos(a)*l[2],l[1]+Math.sin(a)*l[2],Math.cos(a),Math.sin(a)])}
 sweep(c,[[0,zl+.05,1,0],[0,zl-1.15,1,0],[.22,zl-1.45,.7,-.7],[.55,zl-1.55,0,-1],[1.0,zl-1.55,0,-1],[1.15,zl-1.4,-.8,-.6]],4);cap(c,1.15,zl-1.38,-1,3)});
(function(){var c=[];for(var i=0;i<32;i++){var a=i/32*Math.PI*2;c.push([CX-7.3+Math.cos(a)*2.1,CY+11.2+Math.sin(a)*2.1,Math.cos(a),Math.sin(a)])}cap(c,0,zl-.06,-1,6)})();
/* ── 재질과 조명 ── */
var vs='#version 300 es\nin vec3 p,n;in float m;uniform mat3 R;uniform vec2 C;out vec3 P,N,L;flat out float M;out vec3 O;void main(){L=p;M=m;O=n;vec3 w=R*p*'+K.toFixed(5)+';P=w;N=R*n;gl_Position=vec4(w.x*2./C.x,w.y*2./C.y,-w.z/2000.,1.-w.z/'+PZ+'.);}';
var fs='#version 300 es\nprecision highp float;in vec3 P,N,L,O;flat in float M;uniform sampler2D S,G;uniform vec3 T;uniform float A;out vec4 o;\n'+
'float box(vec3 r,vec3 d,vec2 h,float b){d=normalize(d);vec3 x=normalize(cross(vec3(0,1,0),d)),y=cross(d,x);float t=dot(r,d);if(t<=.02)return 0.;vec2 q=abs(vec2(dot(r,x),dot(r,y))/t);vec2 s=smoothstep(h+b,max(h-b,0.),q);return s.x*s.y;}\n'+
'vec3 env(vec3 r,float g){float b=.05+g*1.1;vec3 c=mix(T*.10,mix(T,vec3(1),.35)*.62,smoothstep(-.75,.95,r.y));c*=mix(.55,1.,smoothstep(-.9,.6,r.z));'+
'c+=vec3(1.,.985,.96)*3.6*box(r,vec3(-1.,.12,.5),vec2(.24,1.3),b);c+=vec3(.95,.98,1.)*2.7*box(r,vec3(1.,.1,.32),vec2(.34,1.3),b);c+=vec3(1)*2.6*box(r,vec3(.05,1.,.35),vec2(1.3,.4),b);'+
'c+=vec3(.96,.98,1.)*1.6*box(r,vec3(-.5,.25,-1.),vec2(.3,1.4),b)+vec3(1.,.97,.93)*1.5*box(r,vec3(.75,.35,-1.),vec2(.22,1.4),b);return c;}\n'+
'float rr(vec2 p,vec2 h,float r){vec2 q=abs(p)-h+r;q=max(q,0.);return pow(pow(q.x,2.5)+pow(q.y,2.5),.4)+min(max(abs(p.x)-h.x+r,abs(p.y)-h.y+r),0.)-r;}\n'+
'float aa(float d){float w=fwidth(d)*.75+1e-4;return smoothstep(w,-w,d);}\n'+
'void main(){vec3 n=normalize(N),v=normalize(vec3(0,0,'+PZ+'.)-P);if(dot(n,v)<0.)n=normalize(n-v*dot(n,v)*1.02);float nv=clamp(dot(n,v),0.,1.),f=pow(1.-nv,5.);vec3 r=reflect(-v,n),c;int m=int(M+.5);\n'+
'if(m==0||m==7||m==4){vec3 b=m==4?vec3(.50,.55,.68):vec3(.34,.41,.60);float g=m==4?.10:.20;c=env(r,g)*mix(b,vec3(1),f*.7)+b*.05;'+
' if(m==0){float ln=min(min(abs(abs(L.y)-56.),1e3),abs(abs(L.x)-24.)+step(abs(L.y),70.)*1e3);c=mix(c,vec3(.05,.06,.09)+c*.25,aa(ln-.45)*step(.5,length(O.xy)));'+
'  if(O.y<-.8){float d=rr(L.xz,vec2(4.5,1.35),1.3);c=mix(c,vec3(.004),aa(d));for(int i=0;i<5;i++){float x=12.+float(i)*3.;c=mix(c,vec3(.004),aa(length(vec2(abs(L.x)-x,L.z))-.75));}}}'+
' if(m==7)c*=.92;}\n'+
'else if(m==1){vec2 h=vec2('+(W/2-2.7).toFixed(3)+','+(HH/2-2.7).toFixed(3)+');float d=rr(L.xy,h,10.2);vec2 uv=vec2((L.x+h.x)/(2.*h.x),(h.y-L.y)/(2.*h.y));vec3 s=textureGrad(S,uv,dFdx(uv)*.62,dFdy(uv)*.62).rgb*A;float hole=length(L.xy-vec2(0.,h.y-4.55));'+
' s=mix(s,vec3(.0015),aa(hole-1.75));s+=vec3(.015,.022,.05)*smoothstep(1.05,.2,length(L.xy-vec2(.25,h.y-4.3)));c=mix(vec3(.0025),s,aa(d));float F=.035+.8*f;c=c*(1.-.6*F)+min(env(r,.0)*F*.22,vec3(.004))+min(env(r,.0),vec3(1.2))*.55*f;c+=vec3(1)*.035*box(r,vec3(-.55,.5,1.),vec2(.42,.7),.03);}\n'+
'else if(m==2){vec3 b=mix(vec3(.018,.026,.075),vec3(.036,.052,.135),smoothstep(-80.,80.,L.y+L.x*.5));vec2 q=vec2(-L.x,L.y)/18.;vec2 uv=vec2(q.x*.5+.5,.5-q.y*.5);vec4 lg=(uv.x>0.&&uv.x<1.&&uv.y>0.&&uv.y<1.)?texture(G,uv):vec4(0);float df=.55+.65*max(dot(n,normalize(vec3(-.4,.8,.7))),0.);'+
' c=b*df*1.6;c=mix(c,lg.rgb/max(lg.a,.001)*df*.85,lg.a);c+=env(r,.42)*(.05+.7*f);float sh=length(max(abs(L.xy-vec2('+CX.toFixed(2)+','+(CY-1.2).toFixed(2)+'))-12.,0.))-5.5;c*=mix(.55,1.,smoothstep(-1.5,4.5,sh));}\n'+
'else if(m==5){c=vec3(.028,.042,.115)*(.7+.5*max(n.y,0.))+env(r,.12)*(.06+.8*f);}\n'+
'else if(m==3){vec2 e=vec2(1e3);'+LN.map(function(l){return'{vec2 q=L.xy-vec2('+l[0].toFixed(2)+','+l[1].toFixed(2)+');if(dot(q,q)<dot(e,e))e=q;}'}).join('')+'float d=length(e);c=vec3(.003,.004,.007);c+=vec3(.02,.024,.034)*(aa(abs(d-4.2)-.12)+aa(abs(d-3.2)-.1));vec3 r2=reflect(-v,normalize(n+(transpose(mat3(1))*vec3(e*.11,0.))*(step(d,2.9))));'+
' float in1=aa(d-2.9);c=mix(c,vec3(.006,.010,.030)+vec3(.10,.07,.26)*pow(max(0.,1.-d/2.9),1.5)*.35,in1);c+=vec3(.10,.22,.55)*.5*aa(length(e-vec2(-.9,1.))-.55)+vec3(.5,.35,.75)*.25*aa(length(e-vec2(.9,-1.))-.35);c+=env(r2,.02)*mix(.05,.13,in1)+env(r,.0)*(.045+.8*f);}\n'+
'else{c=vec3(.85,.80,.66)*.8+env(r,.2)*.08;}\n'+
'c=min(c,vec3(1.));c=mix(c*12.92,1.055*pow(max(c,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,c));o=vec4(c,1.);}';
function sh(t,s){var x=gl.createShader(t);gl.shaderSource(x,s);gl.compileShader(x);if(!gl.getShaderParameter(x,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(x));return x}
var pr;try{pr=gl.createProgram();gl.attachShader(pr,sh(gl.VERTEX_SHADER,vs));gl.attachShader(pr,sh(gl.FRAGMENT_SHADER,fs));gl.linkProgram(pr);if(!gl.getProgramParameter(pr,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(pr))}catch(e){console.error(e.message);return}
gl.useProgram(pr);gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(V),gl.STATIC_DRAW);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint32Array(I),gl.STATIC_DRAW);
[['p',3,0],['n',3,12],['m',1,24]].forEach(function(a){var l=gl.getAttribLocation(pr,a[0]);gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,a[1],gl.FLOAT,false,28,a[2])});
var u=function(n){return gl.getUniformLocation(pr,n)},uR=u('R'),uC=u('C'),uT=u('T'),uA=u('A');gl.uniform1i(u('S'),0);gl.uniform1i(u('G'),1);gl.enable(gl.DEPTH_TEST);gl.clearColor(0,0,0,0);
var an=gl.getExtension('EXT_texture_filter_anisotropic'),TX={};
function tex(src,unit,pm){var t=gl.createTexture();gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,t);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!!pm);gl.texImage2D(gl.TEXTURE_2D,0,gl.SRGB8_ALPHA8,gl.RGBA,gl.UNSIGNED_BYTE,src);gl.generateMipmap(gl.TEXTURE_2D);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);if(an)gl.texParameterf(gl.TEXTURE_2D,an.TEXTURE_MAX_ANISOTROPY_EXT,16);return t}
var dark=document.createElement('canvas');dark.width=dark.height=2;dark.getContext('2d').fillRect(0,0,2,2);TX._=tex(dark,0);tex(dark,1);
var lc=document.createElement('canvas');lc.width=lc.height=512;var lt=lc.getContext('2d');lt.clearRect(0,0,512,512);tex(lc,1,1);
var li=new Image();li.onload=function(){var w=470,h=w*151.7/208.89;lt.drawImage(li,(512-w)/2,(512-h)/2,w,h);tex(lc,1,1);PH.ver++};li.src='/i/logo.svg';
var PH=window.Phone3D={ok:true,gl:gl,cv:cv,ver:0,load:function(n,url,k){k=k||0;var i=new Image();i.onload=function(){(i.decode?i.decode():Promise.resolve()).then(function(){TX[n]=tex(i,0);PH.ver++})};i.onerror=function(){if(k<4)setTimeout(function(){PH.load(n,url.split('?')[0]+'?r='+(k+1),k+1)},300*(k+1))};i.src=url},
/* c: 옮겨 그릴 캔버스, w·h: u 단위 크기, 각도는 CSS와 같은 방향(도) */
draw:function(c,name,w,h,U,rx,ry,rz,tint){var dp=Math.min(2,window.devicePixelRatio||1);if(dp<1.5)dp=1.5;var pw=Math.round(w*U*dp),ph=Math.round(h*U*dp),key=[name in TX,name,pw,ph,rx.toFixed(2),ry.toFixed(2),rz.toFixed(2),tint,PH.ver].join();if(c._k===key)return;c._k=key;
 if(c.width!==pw||c.height!==ph){c.width=pw;c.height=ph}if(cv.width<pw||cv.height<ph){cv.width=Math.max(cv.width,pw);cv.height=Math.max(cv.height,ph)}
 var q=Math.PI/180,a=-rx*q,b=ry*q,g=-rz*q,ca=Math.cos(a),sa=Math.sin(a),cb=Math.cos(b),sb=Math.sin(b),cg=Math.cos(g),sg=Math.sin(g);
 gl.useProgram(pr);gl.bindVertexArray(null);gl.viewport(0,cv.height-ph,pw,ph);gl.enable(gl.SCISSOR_TEST);gl.scissor(0,cv.height-ph,pw,ph);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.disable(gl.SCISSOR_TEST);
 gl.uniformMatrix3fv(uR,false,[cb*cg,ca*sg+sa*sb*cg,sa*sg-ca*sb*cg,-cb*sg,ca*cg-sa*sb*sg,sa*cg+ca*sb*sg,sb,-sa*cb,ca*cb]);
 gl.uniform2f(uC,w,h);gl.uniform1f(uA,1);var t=(tint||'200,205,235').match(/\d+/g).map(function(x){return Math.pow(x/255,2.2)});gl.uniform3f(uT,t[0],t[1],t[2]);
 gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,TX[name]||TX._);gl.drawElements(gl.TRIANGLES,I.length,gl.UNSIGNED_INT,0);
 var x=c.getContext('2d');x.clearRect(0,0,pw,ph);x.drawImage(cv,0,0,pw,ph,0,0,pw,ph)}};
})();
