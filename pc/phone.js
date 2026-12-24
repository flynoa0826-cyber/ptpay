/* 실시간 3D 휴대폰. WebGL 하나로 그려서 각 캔버스에 옮깁니다. 라이브러리 없음. 단위 mm, 화면 배치는 u 단위 */
(function(){
/* 모바일 배치(pc.js의 isM과 같은 조건): 후면 카메라가 없고 폴리곤이 PC의 약 55% */
var MB=innerWidth<820&&innerWidth<innerHeight*.85;
var W=71.9,HH=150,D=8.75,K=300/W,PZ=1700,gl,cv=document.createElement('canvas'),ok=false;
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
function ell(i0,z0,ax,az,d,n){var o=[];for(var k=0;k<=n;k++){var a=k/n*Math.PI/2,c=Math.cos(a),q=Math.sin(a),x=c/ax,y=q/az,l=Math.hypot(x,y);o.push([i0+ax*(1-c),z0+d*az*q,x/l,d*y/l])}return o}
function circ(x,y,r,n){var c=[];for(var i=0;i<n;i++){var a=i/n*Math.PI*2;c.push([x+Math.cos(a)*r,y+Math.sin(a)*r,Math.cos(a),Math.sin(a)])}return c}
var z=D/2,zb=-z,body=contour(W,HH,14,0,0,24);
/* 통짜 알루미늄 몸체: 앞은 살짝, 뒤는 크게 둥글린 단면 */
sweep(body,[[1.05,z-.14,-.6,.8]].concat(ell(0,z-1.9,.95,1.8,1,12).reverse(),ell(0,zb+3.3,3.5,3.3,-1,16)),0);cap(body,3.5,zb,-1,0);
/* 앞 유리 */
sweep(body,[[.95,z-.16,.8,.6],[1.12,z-.01,.55,.84],[1.5,z+.1,.24,.97],[2.05,z+.14,0,1]],1);cap(body,2.05,z+.14,1,1);
/* 뒷 유리: 몸체에 끼운 판 */
var GY=MB?0:-20.6,gp=contour(61.6,MB?139.6:99,11.5,0,GY,18);
sweep(gp,[[-.05,zb-.005,0,-1],[-.01,zb+.05,-1,0],[.02,zb-.04,.8,-.6],[.22,zb-.13,.3,-.95],[.5,zb-.15,0,-1]],8);cap(gp,.5,zb-.15,-1,2);
/* 버튼: 왼쪽 동작·음량 2개, 오른쪽 전원·카메라 */
function btn(sd,cy,len,h){var c=contour(len,3,1.48,0,0,8),f=function(v,p){return[sd*(v[2]+(p?W/2:0)),v[0]+(p?cy:0),v[1]+(p?.5:0)]};sweep(c,[[-.12,.05,0,1],[.05,.05,0,1]],8,f);sweep(c,[[0,-.5,1,0],[0,h-.2,1,0],[.1,h-.05,.7,.7],[.32,h,0,1]],7,f);cap(c,.32,h,1,7,f)}
btn(1,19.4,17.6,.42);btn(1,-19,14.6,.06);btn(-1,41,6.6,.42);btn(-1,26.6,11,.42);btn(-1,12.4,11,.42);
/* 뒷면을 가로지르는 카메라 단 */
var CY=HH/2-23.6,pl=contour(61.4,36.6,13.2,0,CY,20),zp=zb-2.3;
if(!MB)(function(){var p=[];for(var k=0;k<=8;k++){var a=k/8*Math.PI/2;p.push([-1.5+1.5*Math.sin(a),zb-1.1*(1-Math.cos(a)),Math.sin(a),-Math.cos(a)])}sweep(pl,p.concat(ell(0,zb-1.1,1.3,1.2,-1,10)),5);cap(pl,1.3,zp,-1,5)})();
var LN=MB?[]:[[20.7,CY+8.5,7.5],[20.7,CY-8.5,7.5],[4.9,CY,7.5]];
LN.forEach(function(l){var c=circ(l[0],l[1],l[2],72);sweep(c,[[0,zp+.1,1,0]].concat(ell(0,zp-1.35,.55,.55,-1,6),[[1.0,zp-1.9,0,-1],[1.12,zp-1.84,-.5,-.86]]),4);cap(c,1.12,zp-1.84,-1,3)});
if(!MB){cap(circ(-21.6,CY+9,2.9,40),0,zp-.07,-1,6);cap(circ(-21.6,CY+.6,.5,16),0,zp-.07,-1,8);cap(circ(-21.6,CY-8.6,2.9,40),0,zp-.07,-1,9)}
/* ── 재질과 조명 ── */
var vs='#version 300 es\nin vec3 p,n;in float m;uniform mat3 R;uniform vec2 C;out vec3 P,N,L;flat out float M;out vec3 O;void main(){L=p;M=m;O=n;vec3 w=R*p*'+K.toFixed(5)+';P=w;N=R*n;gl_Position=vec4(w.x*2./C.x,w.y*2./C.y,-w.z/2000.,1.-w.z/'+PZ+'.);}';
var fs='#version 300 es\nprecision highp float;in vec3 P,N,L,O;flat in float M;uniform sampler2D S,G;uniform vec3 T;uniform float A,Q;out vec4 o;\n'+
'float box(vec3 r,vec3 d,vec2 h,float b){d=normalize(d);vec3 x=normalize(cross(vec3(0,1,0),d)),y=cross(d,x);float t=dot(r,d);if(t<=.02)return 0.;vec2 q=abs(vec2(dot(r,x),dot(r,y))/t);vec2 s=smoothstep(h+b,max(h-b,0.),q);return s.x*s.y;}\n'+
'vec3 env(vec3 r,float g){float b=.05+g*1.1;vec3 c=mix(T*.10,mix(T,vec3(1),.35)*.62,smoothstep(-.75,.95,r.y));c*=mix(.55,1.,smoothstep(-.9,.6,r.z));'+
'c+=vec3(1.,.985,.96)*3.6*box(r,vec3(-1.,.12,.5),vec2(.24,1.3),b);c+=vec3(.95,.98,1.)*2.7*box(r,vec3(1.,.1,.32),vec2(.34,1.3),b);c+=vec3(1)*2.6*box(r,vec3(.05,1.,.35),vec2(1.3,.4),b);'+
'c+=vec3(.96,.98,1.)*1.6*box(r,vec3(-.5,.25,-1.),vec2(.3,1.4),b)+vec3(1.,.97,.93)*1.5*box(r,vec3(.75,.35,-1.),vec2(.22,1.4),b);return c;}\n'+
'float rr(vec2 p,vec2 h,float r){vec2 q=abs(p)-h+r;q=max(q,0.);return pow(pow(q.x,2.5)+pow(q.y,2.5),.4)+min(max(abs(p.x)-h.x+r,abs(p.y)-h.y+r),0.)-r;}\n'+
'float aa(float d){float w=fwidth(d)*.75+1e-4;return smoothstep(w,-w,d);}\n'+
'void main(){vec3 n=normalize(N),v=normalize(vec3(0,0,'+PZ+'.)-P);if(dot(n,v)<0.)n=normalize(n-v*dot(n,v)*1.02);float nv=clamp(dot(n,v),0.,1.),f=pow(1.-nv,5.);vec3 r=reflect(-v,n),c;int m=int(M+.5);\n'+
'if(m==0||m==7||m==5||m==4){vec3 b=vec3(.052,.070,.142);if(m==4)b=vec3(.15,.18,.29);float g=m==4?.16:.62;c=env(r,g)*mix(b,vec3(1),f*.35+.035)*.86+b*(.16+.42*max(dot(n,normalize(vec3(-.35,.75,.55))),0.)+.30*max(dot(n,normalize(vec3(.3,.5,-1.))),0.));'+
' if(m==0){float e=step(-.6,O.z)*step(.35,abs(O.x));c=mix(c,c*.62+b*.10,aa(abs(abs(L.y)-59.)-.42)*e);'+
'  if(O.y>.3)c=mix(c,vec3(.004),aa(max(abs(L.x)-9.,abs(L.z-'+(z-.12).toFixed(3)+')-.16)));'+
'  if(O.y<-.8){vec2 k=vec2(L.x,L.z-.5);float d=rr(k,vec2(4.5,1.35),1.3);c=mix(c,vec3(.004),aa(d));for(int i=0;i<5;i++){float x=12.+float(i)*3.;c=mix(c,vec3(.004),aa(length(vec2(abs(k.x)-x,k.y))-.75));}}}'+
' if(m==5){float q=1e3;'+LN.map(function(l){return'q=min(q,length(L.xy-vec2('+l[0].toFixed(2)+','+l[1].toFixed(2)+'))-7.5);'}).join('')+'c*=mix(.42,1.,smoothstep(-.2,2.6,q));}}\n'+
'else if(m==1){vec2 h=vec2('+(W/2-2.12).toFixed(3)+','+(HH/2-2.12).toFixed(3)+');float d=rr(L.xy,h,11.9);vec2 uv=vec2((L.x+h.x)/(2.*h.x),(h.y-L.y)/(2.*h.y));vec3 s=textureGrad(S,uv,dFdx(uv)*.62,dFdy(uv)*.62).rgb*A;if(Q>0.){float e=step(.12,uv.x)*step(uv.x,.88),w=(uv.y-Q);s=s*(1.+1.5*e*exp(-w*w/.0016))+vec3(.05,.42,.27)*e*exp(-w*w/.0000045);}vec2 q=L.xy-vec2(0.,h.y-4.75);'+
' s=mix(s,vec3(.0012),aa(rr(q,vec2(7.6,2.35),2.34)));float cl=length(q-vec2(5.1,0.));s=mix(s,vec3(.004,.006,.016),aa(cl-1.35));s+=vec3(.012,.020,.075)*smoothstep(.95,.1,length(q-vec2(5.3,.25)));'+
' c=mix(vec3(.0018),s,aa(d));float F=.035+.8*f;c=c*(1.-.6*F)+min(env(r,.0)*F*.22,vec3(.002))+min(env(r,.0),vec3(1.2))*.55*f;c+=vec3(1)*.018*box(r,vec3(-.55,.5,1.),vec2(.42,.7),.03);}\n'+
'else if(m==2){vec3 b=vec3(.046,.063,.138);vec2 q=vec2(-L.x,L.y-('+GY.toFixed(1)+'))/15.;vec2 uv=vec2(q.x*.5+.5,.5-q.y*.5);vec4 lg=(uv.x>0.&&uv.x<1.&&uv.y>0.&&uv.y<1.)?texture(G,uv):vec4(0);float df=.42+.62*max(dot(n,normalize(vec3(.3,.5,-1.))),0.);'+
' c=b*df*1.25+env(r,.7)*b*.34;c=mix(c,vec3(.36,.41,.58)*(.30+df*.55)+env(r,.32)*vec3(.10,.11,.14),lg.a*.92);c+=env(r,.38)*(.010+.5*f);}\n'+
'else if(m==3){vec2 e=vec2(1e3);'+LN.map(function(l){return'{vec2 q=L.xy-vec2('+l[0].toFixed(2)+','+l[1].toFixed(2)+');if(dot(q,q)<dot(e,e))e=q;}'}).join('')+'float d=length(e);c=vec3(.0025,.003,.005);c+=vec3(.022,.024,.032)*(aa(abs(d-4.9)-.09)+aa(abs(d-3.9)-.16)*.8);'+
' vec3 r2=reflect(-v,normalize(n+vec3(e*.10,0.)*step(d,3.3)));float in1=aa(d-3.3),in2=aa(d-1.75);c=mix(c,vec3(.010,.012,.028)+vec3(.07,.06,.20)*pow(max(0.,1.-d/3.3),1.2)*.4,in1);c=mix(c,vec3(.003,.004,.010),in2);'+
' c+=vec3(.10,.20,.62)*.45*aa(length(e-vec2(-.9,1.1))-.6)+vec3(.55,.35,.85)*.22*aa(length(e-vec2(1.,-1.1))-.38);c+=min(env(r2,.02),vec3(1.3))*mix(.006,.075,in1)+min(env(r,.0),vec3(1.))*(.010+.7*f);}\n'+
'else if(m==8){c=vec3(.014,.020,.050);}\n'+
'else if(m==9){float d=length(L.xy-vec2(-21.6,'+(CY-8.6).toFixed(2)+'));c=vec3(.004,.005,.008)+min(env(r,.02),vec3(1.))*(.012+.6*f)+vec3(.02)*aa(abs(d-2.6)-.1);}\n'+
'else{float d=length(L.xy-vec2(-21.6,'+(CY+9).toFixed(2)+'));c=mix(vec3(.62,.58,.50),vec3(.95,.90,.74),smoothstep(2.4,.2,d))*.82;c=mix(c,vec3(.30,.33,.42),aa(abs(d-2.7)-.2));c+=env(r,.15)*.06;}\n'+
'c=min(c,vec3(1.));c=mix(c*12.92,1.055*pow(max(c,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,c));o=vec4(c,1.);}';
function sh(t,s){var x=gl.createShader(t);gl.shaderSource(x,s);gl.compileShader(x);if(!gl.getShaderParameter(x,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(x));return x}
var pr;try{pr=gl.createProgram();gl.attachShader(pr,sh(gl.VERTEX_SHADER,vs));gl.attachShader(pr,sh(gl.FRAGMENT_SHADER,fs));gl.linkProgram(pr);if(!gl.getProgramParameter(pr,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(pr))}catch(e){console.error(e.message);return}
gl.useProgram(pr);gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(V),gl.STATIC_DRAW);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint32Array(I),gl.STATIC_DRAW);
[['p',3,0],['n',3,12],['m',1,24]].forEach(function(a){var l=gl.getAttribLocation(pr,a[0]);gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,a[1],gl.FLOAT,false,28,a[2])});
var u=function(n){return gl.getUniformLocation(pr,n)},uR=u('R'),uC=u('C'),uT=u('T'),uA=u('A'),uQ=u('Q');gl.uniform1i(u('S'),0);gl.uniform1i(u('G'),1);gl.enable(gl.DEPTH_TEST);gl.clearColor(0,0,0,0);
var an=gl.getExtension('EXT_texture_filter_anisotropic'),TX={};
function tex(src,unit,pm){var t=gl.createTexture();gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,t);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!!pm);gl.texImage2D(gl.TEXTURE_2D,0,gl.SRGB8_ALPHA8,gl.RGBA,gl.UNSIGNED_BYTE,src);gl.generateMipmap(gl.TEXTURE_2D);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);if(an)gl.texParameterf(gl.TEXTURE_2D,an.TEXTURE_MAX_ANISOTROPY_EXT,16);return t}
var dark=document.createElement('canvas');dark.width=dark.height=2;dark.getContext('2d').fillRect(0,0,2,2);TX._=tex(dark,0);tex(dark,1);
var lc=document.createElement('canvas');lc.width=lc.height=512;var lt=lc.getContext('2d');lt.clearRect(0,0,512,512);tex(lc,1,1);
var li=new Image();li.onload=function(){var w=470,h=w*151.7/208.89;lt.drawImage(li,(512-w)/2,(512-h)/2,w,h);tex(lc,1,1);PH.ver++};li.src='/pc/i/logo-mono.svg';
var PH=window.Phone3D={ok:true,gl:gl,cv:cv,ver:0,load:function(n,url,k){k=k||0;var i=new Image();i.onload=function(){(i.decode?i.decode():Promise.resolve()).then(function(){TX[n]=tex(i,0);PH.ver++})};i.onerror=function(){if(k<4)setTimeout(function(){PH.load(n,url.split('?')[0]+'?r='+(k+1),k+1)},300*(k+1))};i.src=url},
/* c: 옮겨 그릴 캔버스, w·h: u 단위 크기, 각도는 CSS와 같은 방향(도) */
draw:function(c,name,w,h,U,rx,ry,rz,tint,scan){var dp=Math.min(2,window.devicePixelRatio||1);if(dp<1.5)dp=1.5;var pw=Math.round(w*U*dp),ph=Math.round(h*U*dp),key=[name in TX,name,pw,ph,rx.toFixed(2),ry.toFixed(2),rz.toFixed(2),tint,(scan||0).toFixed(3),PH.ver].join();if(c._k===key)return;c._k=key;
 if(c.width!==pw||c.height!==ph){c.width=pw;c.height=ph}if(cv.width<pw||cv.height<ph){cv.width=Math.max(cv.width,pw);cv.height=Math.max(cv.height,ph)}
 var q=Math.PI/180,a=-rx*q,b=ry*q,g=-rz*q,ca=Math.cos(a),sa=Math.sin(a),cb=Math.cos(b),sb=Math.sin(b),cg=Math.cos(g),sg=Math.sin(g);
 gl.useProgram(pr);gl.bindVertexArray(null);gl.viewport(0,cv.height-ph,pw,ph);gl.enable(gl.SCISSOR_TEST);gl.scissor(0,cv.height-ph,pw,ph);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.disable(gl.SCISSOR_TEST);
 gl.uniformMatrix3fv(uR,false,[cb*cg,ca*sg+sa*sb*cg,sa*sg-ca*sb*cg,-cb*sg,ca*cg-sa*sb*sg,sa*cg+ca*sb*sg,sb,-sa*cb,ca*cb]);
 gl.uniform2f(uC,w,h);gl.uniform1f(uA,1);gl.uniform1f(uQ,scan||0);var t=(tint||'200,205,235').match(/\d+/g).map(function(x){return Math.pow(x/255,2.2)});gl.uniform3f(uT,t[0],t[1],t[2]);
 gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,TX[name]||TX._);gl.drawElements(gl.TRIANGLES,I.length,gl.UNSIGNED_INT,0);
 var x=c.getContext('2d');x.clearRect(0,0,pw,ph);x.drawImage(cv,0,0,pw,ph,0,0,pw,ph)}};
})();
