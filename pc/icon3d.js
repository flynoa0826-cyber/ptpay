/* 실시간 3D 아이콘·장식. phone.js와 같은 WebGL을 함께 씁니다. 모델은 pc/i/m-*.bin (블렌더로 제작, gzip) */
(function(){
var PH=window.Phone3D,I3=window.Icon3D={ok:false,ver:0,has:function(){return false},draw:function(){},flush:function(){},load:function(){return Promise.resolve()}};if(!PH||!PH.ok||!window.DecompressionStream)return;
var gl=PH.gl,cv=PH.cv,MD={};
/* 재질 순서: 초록 남색 크림 노랑 금속금 살구 빛남 연두 흰색 분홍 유리 빨강 */
var PAL=['1d9a7b','213f74','f6ead7','fbc02a','f5a31c','fbb684','ffd23a','22b35e','ffffff','f79bb8','131a3a','ee5a49','ffdcc8','a2602f','306cff','7dd0b5','cbeadf','cbd6f7','19b8a6','3fbc50','61ce59','ff5d95','ff9bbf','ff4b3f','ff8127','ffa819','ffca19','8159f5','272755','fff9f0','ffe8c8','aab5ce','d9c8ab','193fb8','b55519','8490b5','dfe7ff','adc8f9'];
var lin=function(h){return[0,2,4].map(function(i){return Math.pow(parseInt(h.substr(i,2),16)/255,2.2)})};
var DEF=[].concat.apply([],PAL.map(lin));
/* 카드 장식: 배경색 하나로 맞추고 재질마다 밝기만 아주 조금 다르게 */
var TV=PAL.map(function(h){var c=[0,2,4].map(function(i){return parseInt(h.substr(i,2),16)/255});return .87+.2*(c[0]*.3+c[1]*.59+c[2]*.11)});
I3.tone=function(rgb){var c=rgb.map(function(v){return Math.pow(v/255,2.2)}),o=[];TV.forEach(function(k){c.forEach(function(v){o.push(Math.min(1,v*k))})});return o};
var vs='#version 300 es\nlayout(location=0) in vec3 p;layout(location=1) in vec2 m;layout(location=2) in vec3 n;uniform mat3 R;uniform vec2 C;uniform float K,D;uniform vec2 F;uniform vec3 T;uniform vec3 PL[38];out vec3 P,N,B,L;out float A;flat out int M;void main(){M=int(m.x+.5);A=m.y/255.;B=PL[M];vec3 w=R*p*K+T;L=p;P=w;N=R*n;gl_Position=vec4(w.x*2./C.x+F.x*(1.-w.z/D),w.y*2./C.y+F.y*(1.-w.z/D),-w.z/(D*1.5),1.-w.z/D);}';
var fs='#version 300 es\nprecision highp float;in vec3 P,N,B,L;in float A;flat in int M;uniform float D,TN;out vec4 o;\n'+
'float box(vec3 r,vec3 d,vec2 h,float b){d=normalize(d);vec3 x=normalize(cross(vec3(0,1,0),d)),y=cross(d,x);float t=dot(r,d);if(t<=.02)return 0.;vec2 q=abs(vec2(dot(r,x),dot(r,y))/t);vec2 s=smoothstep(h+b,max(h-b,0.),q);return s.x*s.y;}\n'+
'float env(vec3 r,float b){return .16+.34*smoothstep(-.6,.9,r.y)+1.5*box(r,vec3(-.6,.75,.75),vec2(.38,.5),b)+.8*box(r,vec3(.95,.15,.35),vec2(.22,.9),b);}\n'+
'void main(){vec3 n=normalize(N),v=normalize(vec3(0,0,D)-P);float nv=clamp(dot(n,v),0.,1.),f=pow(1.-nv,5.);vec3 r=reflect(-v,n);\n'+
'float ao=mix(.32,1.,A);float k=dot(n,normalize(vec3(-.42,.72,.62)));float key=smoothstep(-.35,1.,k);float up=.5+.5*n.y;vec3 c;\n'+
/* 음영이 회색으로 죽지 않도록 그늘 쪽은 채도를 올림 */
'vec3 sh=B*B/(max(max(B.r,B.g),B.b)+.02);vec3 dk=mix(B,sh,.55);\n'+
'if(TN>2.5){float a=(TN-3.)*smoothstep(1.,.1,length(L.xy*vec2(1.,1.9)));o=vec4(vec3(.36,.24,.10)*a,a);return;}if(TN>1.5){if(dot(n,v)<0.)n=-n;nv=abs(dot(n,v));float e=pow(1.-nv,2.2);r=reflect(-v,n);float g=.20*box(r,vec3(-.6,.75,.75),vec2(.38,.5),.35)+.14*box(r,vec3(.95,.15,.35),vec2(.22,.9),.3);float a=clamp(.01+.5*e+g*.8,0.,.8);o=vec4(mix(vec3(.80,.95,.93),vec3(1.),clamp(e+g,0.,1.))*a,a);return;}\n'+
'if(TN>.5){float l=mix(.70,1.12,key)*mix(.92,1.04,up);c=mix(dk*.74,B,smoothstep(.45,1.02,l*mix(.62,1.,A)))*mix(.9,1.06,key)*mix(.8,1.,A);c+=(.05+.35*f)*env(r,.3)*mix(B,vec3(1),.5)*.75*ao;}\n'+
/* 통통한 무광 점토 느낌(Puffy 3D Icons와 같은 질감): 그늘을 옅게, 반사는 넓고 약하게 */
'else{c=mix(dk*.66,B*1.03,smoothstep(.02,.95,key))*mix(.42,1.,ao)+B*(.12*up+.04)*ao;float rg=.42,F=.018;if(M==10)rg=.1;c+=env(r,rg)*(F+.34*f)*mix(.4,1.,ao);c+=(B*.6+.12)*.16*pow(1.-nv,2.6)*ao;}\n'+
'c=min(c,vec3(1.));c=mix(c*12.92,1.055*pow(max(c,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,c));o=vec4(c,1.);}';
function sh(t,s){var x=gl.createShader(t);gl.shaderSource(x,s);gl.compileShader(x);if(!gl.getShaderParameter(x,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(x));return x}
var pr;try{pr=gl.createProgram();gl.attachShader(pr,sh(gl.VERTEX_SHADER,vs));gl.attachShader(pr,sh(gl.FRAGMENT_SHADER,fs));gl.linkProgram(pr);if(!gl.getProgramParameter(pr,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(pr))}catch(e){console.error(e.message);return}
var u={};['R','C','K','D','F','T','TN'].forEach(function(n){u[n]=gl.getUniformLocation(pr,n)});u.PL=gl.getUniformLocation(pr,'PL[0]');
I3.ok=true;
/* 저장된 '앞 값과의 차이'를 원래 값으로 */
function dec(b,o,n,w){var l=new Uint8Array(b,o,n*(w?3:2)),r=new Int32Array(n),p=0;for(var i=0;i<n;i++){var z=l[i]|l[n+i]<<8|(w?l[n*2+i]<<16:0);p+=z&1?-((z+1)>>1):z>>1;r[i]=p}return r}
function vb(b,o,n){var a=new ArrayBuffer(n*12),S=new Int16Array(a),B=new Uint8Array(a),N=new Int8Array(a),C=[];for(var k=0;k<8;k++)C.push(dec(b,o+k*n*2,n));for(var i=0;i<n;i++){for(k=0;k<3;k++){S[i*6+k]=C[k][i]*4;N[i*12+8+k]=C[5+k][i]}B[i*12+6]=C[3][i];B[i*12+7]=C[4][i]}return a}
function ib(b,o,n){var r=new Uint16Array(n*3),A=dec(b,o,n,1),B=dec(b,o+n*3,n,1),C=dec(b,o+n*6,n,1);for(var i=0;i<n;i++){r[i*3]=A[i];r[i*3+1]=A[i]+B[i];r[i*3+2]=A[i]+C[i]}return r}
I3.load=function(url,k){k=k||0;return fetch(url).then(function(r){if(!r.ok)throw 0;return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()}).then(function(b){
 var n=new DataView(b).getUint32(0,true),H=JSON.parse(new TextDecoder().decode(new Uint8Array(b,4,n))),q=4+n;
 H.forEach(function(h){var va=gl.createVertexArray();gl.bindVertexArray(va);gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,vb(b,q+h.o,h.v),gl.STATIC_DRAW);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,ib(b,q+h.o+h.v*16,h.i/3),gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.SHORT,true,12,0);gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,2,gl.UNSIGNED_BYTE,false,12,6);gl.enableVertexAttribArray(2);gl.vertexAttribPointer(2,3,gl.BYTE,true,12,8);
  MD[h.n]={va:va,i:h.i,z:h.z*32767/32000,w:h.w,h:h.h,c:h.c,r:h.r}});gl.bindVertexArray(null);I3.ver++}).catch(function(e){if(k<4)return new Promise(function(r){setTimeout(r,300*(k+1))}).then(function(){return I3.load(url,k+1)})})};
I3.has=function(n){return!!MD[n]};
var cur=null;
function render(m,x0,y0,pw,ph,K,rx,ry,rz,pal,tn){var q=Math.PI/180,a=-rx*q,b=ry*q,g=-rz*q,ca=Math.cos(a),sa=Math.sin(a),cb=Math.cos(b),sb=Math.sin(b),cg=Math.cos(g),sg=Math.sin(g);
 gl.useProgram(pr);gl.bindVertexArray(m.va);gl.viewport(x0,y0,pw,ph);
 gl.uniformMatrix3fv(u.R,false,[cb*cg,ca*sg+sa*sb*cg,sa*sg-ca*sb*cg,-cb*sg,ca*cg-sa*sb*sg,sa*cg+ca*sb*sg,sb,-sa*cb,ca*cb]);
 gl.uniform2f(u.C,pw,ph);gl.uniform1f(u.K,K*m.z);gl.uniform1f(u.D,K*7);gl.uniform2f(u.F,0,0);gl.uniform3f(u.T,0,0,0);gl.uniform1f(u.TN,tn?1:0);gl.uniform3fv(u.PL,pal||DEF);gl.drawElements(gl.TRIANGLES,m.i,gl.UNSIGNED_SHORT,0)}
/* 보관함: 받침 → 금화 → 뚜껑 → 앞면 나무판을 한 공간에 조립. st={l:뚜껑 열린 각도, c:[금화마다 떨어진 높이]} */
function rot(rx,ry,rz){var q=Math.PI/180,a=-rx*q,b=ry*q,g=-rz*q,ca=Math.cos(a),sa=Math.sin(a),cb=Math.cos(b),sb=Math.sin(b),cg=Math.cos(g),sg=Math.sin(g);return[cb*cg,ca*sg+sa*sb*cg,sa*sg-ca*sb*cg,-cb*sg,ca*cg-sa*sb*sg,sa*cg+ca*sb*sg,sb,-sa*cb,ca*cb]}
function ap(m,v){return[0,1,2].map(function(i){return m[i]*v[0]+m[3+i]*v[1]+m[6+i]*v[2]})}
function mul(a,b){return ap(a,b.slice(0,3)).concat(ap(a,b.slice(3,6)),ap(a,b.slice(6)))}
/* 동전이 상자 위 공중에서 떨어지도록 캔버스를 VZ배 크게 씀 */
var VZ=I3.VZ=1.7;
/* 금화는 눕힌 채 뚜껑 앞 입구 가운데로 떨어짐. [x,y,z,눕힌 각도,좌우 기울기,무늬 방향] */
var CO=[[-.25,-.5,-.05,90,0,-14],[.02,-.5,-.05,90,0,16],[-.12,-.4,-.05,90,0,4]],VK=['vbase','vglass','vlid','coin'];
/* 앞면 판의 흰 재질을 나무색으로 */
function wht(c){var a=DEF.slice();a[24]=c[0];a[25]=c[1];a[26]=c[2];return a}
var WDP=wht(DEF.slice(39,42)),WDD=wht(DEF.slice(39,42).map(function(v){return v*.3})),GDP=wht(DEF.slice(75,78));
/* 그림자용 평평한 네모 */
var QD=(function(){var a=new ArrayBuffer(48),S=new Int16Array(a),N=new Int8Array(a),v=gl.createVertexArray();[[-1,-1],[1,-1],[1,1],[-1,1]].forEach(function(p,i){S[i*6]=p[0]*32767;S[i*6+1]=p[1]*32767;N[i*12+10]=127});gl.bindVertexArray(v);gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,a,gl.STATIC_DRAW);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array([0,1,2,0,2,3]),gl.STATIC_DRAW);
 gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.SHORT,true,12,0);gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,2,gl.UNSIGNED_BYTE,false,12,6);gl.enableVertexAttribArray(2);gl.vertexAttribPointer(2,3,gl.BYTE,true,12,8);gl.bindVertexArray(null);return{va:v,i:6,z:1}})();
function vault(x0,y0,pw,a,st){var K=pw/2/2/VZ,V=rot(a[0],a[1],a[2]),I=[1,0,0,0,1,0,0,0,1],n=function(k){return MD[k]};
 gl.useProgram(pr);gl.viewport(x0,y0,pw,pw);gl.uniform2f(u.C,pw,pw);gl.uniform1f(u.D,K*11);gl.uniform2f(u.F,0,0);gl.uniform3fv(u.PL,DEF);
 var one=function(m,M,t,s,tn){var w=ap(V,t);gl.bindVertexArray(m.va);gl.uniformMatrix3fv(u.R,false,mul(V,M));gl.uniform3f(u.T,w[0]*K,(w[1]-.52)*K,w[2]*K);gl.uniform1f(u.K,K*s*m.z);gl.uniform1f(u.TN,tn);gl.drawElements(gl.TRIANGLES,m.i,gl.UNSIGNED_SHORT,0)};
 one(n('vbase'),I,n('vbase').c,n('vbase').r,0);
 /* 금화가 바닥에 닿을수록 진해지는 그림자 */
 gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);CO.forEach(function(c,i){var h=st.c[i];if(h<1.5)one(QD,rot(90,0,0),[c[0]+.05,-.588,c[2]+.1],.6,3+.6*(1-h/1.5))});gl.depthMask(true);gl.disable(gl.BLEND);
 CO.forEach(function(c,i){var h=st.c[i];if(h<4.1)one(n('coin'),rot(c[3]-Math.min(h,1)*22,c[4],c[5]+h*30),[c[0],c[1]+h,c[2]],.46*Math.min(1,(4.1-h)*4),0)});
 /* 뚜껑은 뒤쪽 위 모서리를 축으로 열림 */
 var L=n('vlid'),hy=.62,hz=-.78,M=rot(st.l,0,0),d=ap(M,[L.c[0],L.c[1]-hy,L.c[2]-hz]);one(L,M,[d[0],d[1]+hy,d[2]+hz],L.r,0);
 /* 앞면: 어두운 뒤판 위에 나무판 3장, 뚜껑과 이어지는 금띠 2개. 안쪽이 보이지 않게 막음 */
 var G=n('vglass'),bx=function(p,x,y,z,a,b,c){gl.uniform3fv(u.PL,p);one(G,[a,0,0,0,b,0,0,0,c],[x,y,z],G.r,0)};bx(WDD,0,0,.66,1,1,1);[-.345,-.012,.321].forEach(function(y){bx(WDP,0,y,.7,1,.298,2)});[-.42,.42].forEach(function(x){bx(GDP,x,-.125,.72,.1,1.17,3.2)});bx(WDP,0,.42,-.7,1,.2,2)}
I3.vault=function(c,px,rx,ry,rz,st){if(!VK.every(I3.has))return;var d=Math.max(1.5,Math.min(2,window.devicePixelRatio||1)),w=Math.min(1400,Math.ceil(px*d/8)*8);if(w<8)return;
 var k='v'+w+[rx,ry,rz,st.l].map(function(v){return Math.round(v*5)}).join('_')+st.c.map(function(v){return Math.round(v*200)}).join('_');if(c._k===k)return;c._k=k;Q.push({c:c,w:w,a:[rx,ry,rz],v:st})};
/* 정사각 캔버스 c에 그릴 것을 예약. px: 캔버스가 화면에 보이는 크기, 모델은 그 안에 1/1.42 크기로 들어감. 각도는 CSS와 같은 방향 */
var Q=[];
I3.draw=function(c,n,px,rx,ry,rz,pal,tn){if(!MD[n])return;var d=Math.max(1.5,Math.min(2,window.devicePixelRatio||1)),w=Math.min(1400,Math.ceil(px*d/8)*8);if(w<8)return;
 var k=n+w+'_'+Math.round(rx*5)+'_'+Math.round(ry*5)+'_'+Math.round(rz*5)+(tn?pal.slice(0,3).map(function(v){return Math.round(v*400)}).join():'');if(c._k===k)return;c._k=k;Q.push({c:c,n:n,w:w,a:[rx,ry,rz],p:pal,t:tn})};
/* 예약한 것을 모아서 한꺼번에: 큰 것부터 줄 맞춰 채우고, 한 번에 옮김 */
I3.flush=function(){if(!Q.length)return;var L=Q.sort(function(a,b){return b.w-a.w}),MX=2304;Q=[];
 while(L.length){var x=0,y=0,h=0,X=0,now=[],rest=[];L.forEach(function(q){if(x+q.w>MX&&x){x=0;y+=h;h=0}if(y+q.w>MX&&now.length){rest.push(q);return}q.x=x;q.y=y;x+=q.w;h=Math.max(h,q.w);X=Math.max(X,x);now.push(q)});
  var H=y+h;if(cv.width<X||cv.height<H){cv.width=Math.max(cv.width,X);cv.height=Math.max(cv.height,H)}
  gl.enable(gl.SCISSOR_TEST);gl.scissor(0,cv.height-H,X,H);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.disable(gl.SCISSOR_TEST);
  now.forEach(function(q){if(q.v)return vault(q.x,cv.height-q.y-q.w,q.w,q.a,q.v);render(MD[q.n],q.x,cv.height-q.y-q.w,q.w,q.w,q.w/2/1.42,q.a[0],q.a[1],q.a[2],q.p,q.t)});gl.bindVertexArray(null);
  now.forEach(function(q){if(q.c.width!==q.w)q.c.width=q.c.height=q.w;var g=q.c.getContext('2d');g.clearRect(0,0,q.w,q.w);g.drawImage(cv,q.x,q.y,q.w,q.w,0,0,q.w,q.w)});L=rest}};
})();
