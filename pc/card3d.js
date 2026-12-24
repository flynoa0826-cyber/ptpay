/* 체크카드 10장을 두께가 있는 입체로 그립니다. WebGL 캔버스 하나, 라이브러리 없음. 단위 u, 위치는 CSS와 같은 행렬을 씀(y는 아래로) */
(function(){
var W=232,H=368,R=16,T=7.5,B=1.5,D=1500;window.Card3D=function(cv,imgs,cols,glass){
var gl;try{gl=cv.getContext('webgl2',{alpha:true,antialias:true,premultipliedAlpha:true,powerPreference:'high-performance'})}catch(e){}if(!gl)return null;
/* 모양: 둥근 사각형 윤곽을 앞 모서리 → 옆면 → 뒤 모서리로 훑고 앞뒤를 막음 */
var V=[],I=[],C=[],P=[],n=12,m=5,i,j,k,a,q=[[1,1,0],[-1,1,90],[-1,-1,180],[1,-1,270]];
for(k=0;k<4;k++)for(i=0;i<=n;i++){a=(q[k][2]+i/n*90)*Math.PI/180;C.push([q[k][0]*(W/2-R),q[k][1]*(H/2-R),Math.cos(a),Math.sin(a)])}
for(j=0;j<=m;j++){a=j/m*Math.PI/2;P.push([B-B*Math.sin(a),T/2-B+B*Math.cos(a),Math.sin(a),Math.cos(a)])}
for(j=m;j>=0;j--)P.push([P[j][0],-P[j][1],P[j][2],-P[j][3]]);
C.forEach(function(c){P.forEach(function(p){V.push(c[0]+c[2]*(R-p[0]),c[1]+c[3]*(R-p[0]),p[1],c[2]*p[2],c[3]*p[2],p[3])})});
var L=P.length,N=C.length;function tri(x,y,z){I.push(x,y,z)}
for(i=0;i<N;i++)for(j=0;j<L-1;j++){a=i*L+j;k=(i+1)%N*L+j;tri(a,k,a+1);tri(a+1,k,k+1)}
[1,-1].forEach(function(s){var b=V.length/6;V.push(0,0,s*T/2,0,0,s);C.forEach(function(c){V.push(c[0]+c[2]*(R-B),c[1]+c[3]*(R-B),s*T/2,0,0,s)});for(i=0;i<N;i++)s>0?tri(b,b+1+(i+1)%N,b+1+i):tri(b,b+1+i,b+1+(i+1)%N)});
var nI=I.length;
function prog(v,f){var p=gl.createProgram();[[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]].forEach(function(s){var o=gl.createShader(s[0]);gl.shaderSource(o,'#version 300 es\n'+s[1]);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))console.error(gl.getShaderInfoLog(o));gl.attachShader(p,o)});gl.bindAttribLocation(p,0,'p');gl.bindAttribLocation(p,1,'n');gl.linkProgram(p);var u={};for(var i=0,c=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i<c;i++){var x=gl.getActiveUniform(p,i).name;u[x]=gl.getUniformLocation(p,x)}return{p:p,u:u}}
/* S: 화면 반너비, 반높이, 크기, 세로 위치 / E: 원근 거리 */
var pos='uniform mat4 M;uniform vec4 S;uniform float E;vec4 at(vec3 q){vec4 w=M*vec4(q,1);float k=1.-w.z/E;return vec4(w.x*S.z/S.x,-(w.y*S.z+S.w*k)/S.y,-w.z/E*.75,k);}\n';
var A=prog('in vec3 p,n;out vec3 O,G,Q,X,P;'+pos+'void main(){O=p;Q=n;G=mat3(M)*n;P=mat3(M)*p;X=(M*vec4(p,1)).xyz;gl_Position=at(p);}',
'precision highp float;in vec3 O,G,Q,X,P;uniform sampler2D F,Gh;uniform vec3 K;uniform float J,Z,E,Q2;out vec4 o;void main(){'+
'vec3 n=normalize(G),v=normalize(vec3(0,0,E)-X),l=normalize(vec3(-.42,-.72,.62));float d=max(dot(n,l),0.)/.598,h=max(dot(n,normalize(l+v)),0.);'+
'vec2 uv=vec2(O.x/'+W+'.*sign(O.z)+.5,O.y/'+H+'.+.5);vec4 t=J>.5?texture(F,uv):vec4(K,1);float face=smoothstep(.45,.9,abs(Q.z));'+
'vec3 rim=mix(K,vec3(1),.16*smoothstep(1.7,.6,abs(O.z)))*(.56+.44*min(d,1.35))+pow(h,26.)*.30;'+
/* 재질: 앱(ptpay-카드3D/web/src.js)의 식을 10종 앞뒷면에 그대로 씀. 앱은 y가 위로라 부호만 바꿈. b 빛띠, sp 하이라이트, fr 가장자리 빛, mt 금색 칩 반짝임, cf 앞면 칩 자리 */
'vec3 m=vec3(n.x,-n.y,n.z),e=vec3(v.x,-v.y,v.z),r=reflect(-e,m),L=normalize(vec3(-.5,.62,.75));vec2 u=vec2(O.x/'+W+'.+.5,.5-O.y/'+H+'.),lp=vec2(P.x,-P.y)/43.;float fr=pow(1.-max(dot(m,e),0.),4.);'+
'float x=r.x*1.5+r.y*.7+(u.x+u.y*.55)*.55,b=exp(-pow((x-.62)*5.,2.))+.5*exp(-pow((x-.98)*13.,2.)),sp=pow(max(dot(m,normalize(L+e)),0.),14.),q=(.84+.21*max(dot(m,L),0.))*(1.+.055*clamp(dot(lp,vec2(-.62,.78))/length(lp+1e-4)*min(1.,length(lp)/4.),-1.,1.));'+
'float mt=.86+.4*(.5+.5*sin((x+r.y)*7.));vec2 ch=abs((u-.5)*vec2(5.4,8.56)-vec2(0.,3.))-vec2(.35,.29);float cd=length(max(ch,0.))+min(max(ch.x,ch.y),0.)-.15,cw=max(fwidth(cd),.004),ci=(1.-smoothstep(-cw,cw,cd))*face,cf=ci*step(0.,O.z);'+
'if(Z>.5){'+
'float z=u.y*1.15+u.x*.65+r.x*1.7+r.y*1.1;vec3 i=.5+.5*cos(6.2832*(z+vec3(0.,.34,.67))),pa=mix(vec3(.93,.93,1.),i,.38),ed=mix(vec3(1),i,.38);'+
'vec3 s=mix(pa,t.rgb/max(t.a,.004)*q+(i-.5)*.10,t.a);float al=mix(min(.68+.07*b+.2*fr,.9),1.,t.a);s=mix(ed,s,face)+b*.09+sp*.05;al=mix(.86,al,face);'+
'if(Q2>.5){vec4 g=texture(Gh,vec2(u.x,1.-u.y));s=mix(s,mix(g.rgb/max(g.a,.004)*q,pa,.24)+vec3(1.,.95,.78)*b*.12,ci);al=mix(al,.96,ci);}'+
's=mix(s,t.rgb*mt+vec3(.10,.08,.02)*b,cf*t.a);o=vec4(min(s,1.)*al,al);return;}'+
'vec3 c=mix(t.rgb*q+b*.05+sp*.06+fr*.16,t.rgb*mt+vec3(.10,.08,.02)*b,cf);o=vec4(min(mix(rim,c,face),1.),1);}');
/* 정면 카드 뒤에 비치는 그림자: 카드가 돌아도 늘 카드보다 먼저 그려서 뚫고 나오지 않음 */
var Y=prog('in vec3 p;out vec2 O;uniform float X;'+pos+'void main(){O=p.xy*vec2('+(W/2+110)+','+(H/2+110)+');gl_Position=at(vec3(O.x*X,O.y,-6));}',
'precision highp float;in vec2 O;uniform float A,Z;out vec4 o;float r(vec2 p,float i){vec2 q=abs(p)-vec2('+W/2+'.,'+H/2+'.)+i+16.;return length(max(q,0.))+min(max(q.x,q.y),0.)-16.;}float s(vec2 f,float b){float d=r(O-f,6.)/b;return 1.-smoothstep(-1.,1.,d);}'+
'void main(){float a=(1.-(1.-.30*s(vec2(5,8),15.))*(1.-.27*s(vec2(15,24),48.)))*A;if(Z>.5)a*=smoothstep(-1.,1.,r(O,0.));o=vec4(vec3(.063,.078,.204)*a,a);}');
function vao(v,ix,st){var o=gl.createVertexArray();gl.bindVertexArray(o);gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(v),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,st,0);if(st>12){gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,3,gl.FLOAT,false,st,12)}if(ix){gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(ix),gl.STATIC_DRAW)}return o}
var vc=vao(V,I,24),vs=vao([-1,-1,0,1,-1,0,-1,1,0,1,1,0],null,12),an=gl.getExtension('EXT_texture_filter_anisotropic');
/* 그림은 받은 순서대로 한 번에 한 장씩 올려 화면이 끊기지 않게 함 */
var tex=imgs.map(function(){return[null,null]}),Qu=[];
imgs.forEach(function(p,i){p.forEach(function(g,s){function add(){(g.decode?g.decode():Promise.resolve()).then(function(){Qu.push([i,s,g])},function(){})}g.addEventListener('load',add);if(g.complete&&g.naturalWidth)add()})});
function up(){var q=Qu.shift();if(!q)return;var t=tex[q[0]][q[1]]||(tex[q[0]][q[1]]=gl.createTexture());gl.bindTexture(gl.TEXTURE_2D,t);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,q[2]);gl.generateMipmap(gl.TEXTURE_2D);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);if(an)gl.texParameterf(gl.TEXTURE_2D,an.TEXTURE_MAX_ANISOTROPY_EXT,8)}
cols=cols.map(function(c){return[0,2,4].map(function(i){return parseInt(c.substr(i,2),16)/255})});
var KEEP=0;
return{up:up,keep:function(){KEEP=1},
/* M: 카드마다 DOMMatrix, sh: 정면 카드 그림자 {i, M, x, a} */
draw:function(vw,vh,U,sc,cy,M,sh){var r=Math.min(devicePixelRatio||1,2,Math.sqrt(5e6/(vw*vh))),w=Math.round(vw*r),h=Math.round(vh*r);if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h}up();
 gl.viewport(0,0,w,h);gl.clearColor(0,0,0,0);gl.depthMask(true);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.enable(gl.DEPTH_TEST);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.enable(gl.CULL_FACE);
 function set(p,m){gl.uniformMatrix4fv(p.u.M,false,m.toFloat32Array());gl.uniform4f(p.u.S,vw/2/U,vh/2/U,sc,cy);gl.uniform1f(p.u.E,D)}
 function card(i){var m=M[i];set(A,m);gl.uniform3fv(A.u.K,cols[i]);gl.uniform1f(A.u.Z,i===glass?1:0);
  /* 앞뒤 중 보이는 쪽 그림만 씀 */
  var c=m,z=[c.m31,c.m32,c.m33],e=[c.m41,c.m42,c.m43],back=z[0]*(0-e[0])+z[1]*(0-e[1])+z[2]*(D-e[2])<0?1:0,t=tex[i][back];gl.uniform1f(A.u.J,t?1:0);if(t)gl.bindTexture(gl.TEXTURE_2D,t);
  /* 반투명 카드는 앞뒤 투명도가 같고, 뒷면에 앞면의 IC칩이 비침 */
  var g=i===glass&&back&&tex[i][0];gl.uniform1i(A.u.Gh,1);gl.uniform1f(A.u.Q2,g?1:0);if(g){gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,g);gl.activeTexture(gl.TEXTURE0)}gl.drawElements(gl.TRIANGLES,nI,gl.UNSIGNED_SHORT,0)}
 function use(){gl.useProgram(A.p);gl.bindVertexArray(vc);gl.enable(gl.CULL_FACE);gl.depthMask(true)}
 /* 글로벌 카드를 맨 먼저 그려서 뒤쪽 카드의 숫자가 비치지 않고 배경만 비치게 함(앱과 같은 모습) */
 use();card(glass);M.forEach(function(m,i){if(i!==sh.i&&i!==glass)card(i)});
 if(sh.a>.01){gl.useProgram(Y.p);gl.bindVertexArray(vs);gl.disable(gl.CULL_FACE);gl.depthMask(false);set(Y,sh.M);gl.uniform1f(Y.u.X,sh.x);gl.uniform1f(Y.u.A,sh.a);gl.uniform1f(Y.u.Z,sh.i===glass?1:0);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);use()}
 if(sh.i!==glass)card(sh.i)}}}
})();
