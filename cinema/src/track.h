// Gilt octagonal tiles, inlaid road, moving house pieces, planting of keeps.
Col team[3]={0xff483b,0x10cfc6,0xffb822};
void plinth(float y,float dy,float w,float d,float cut,Col c){
 V a[]={{-w+cut,y,d},{w-cut,y,d},{w,y,d-cut},{w,y,-d+cut},{w-cut,y,-d},{-w+cut,y,-d},{-w,y,-d+cut},{-w,y,d-cut}};
 V rise={0,dy,0};
 for(int k=0;k<8;k++){
  V p=a[k],q=a[(k+1)%8];
  quad(p,q,q+rise,p+rise,c);
  face(p+rise,q+rise,{0,y+dy,0},c);
 }
}
void island(int n,float dt){
 auto k=R[n];
 plinth(-1.24,.38,6.55,4.19,1.12,bronze);
 plinth(-.86,.69,6.78,4.34,1.04,ink);
 plinth(-.66,.12,6.84,4.39,1.02,k.trim|lit);
 plinth(-.18,.14,6.85,4.42,1,gold);
 plinth(-.042,.055,6.74,4.29,.97,k.floor);
 for(int j=-5;j<=5;j++)cyl(j,-.48,4.343,.035,.23,ed,6);
 for(int j=0;j<26;j++){
  float x=rr(-6.42,6.42),z=rr(-4.44,-3.62);
  cyl(x,-.05,z,rr(.44,1.05),rr(.3,2.35),k.rock,6,rr(.15,.75));
 }
 if(n==0)marsh();if(n==1)north();if(n==2)desert();if(n==3)magic();
 if(n==4)mars();if(n==5)halo();if(n==6)city();if(n==7)halls();
 for(int j=0;j<36;j++){
  float u=-7+j*tile/36,v=u+tile/36,za=road(ox+u),zb=road(ox+v);
  auto strip=[&](float a,float b,float y,Col c){quad({u,y,za+a},{v,y,zb+a},{v,y,zb+b},{u,y,za+b},c);};
  strip(-.85,.85,.205,ink);
  strip(-.84,-.77,.21,ed);strip(.77,.84,.21,ed);
  quad({u,.205f,za+.85f},{v,.205f,zb+.85f},{v,-.12f,zb+.85f},{u,-.12f,za+.85f},bronze);
  strip(-.697,.697,.215,j%6<3?shade(k.trim,.54):shade(k.trim,.69));
  if(j%6==0)box(u,.218,za,.027,.011,1.4,gold);
  if(j%6==3){cyl(u,.225,za,.23,.015,ed,4);cyl(u,.242,za,.145,.01,ink,4);}
 }
 for(float x:{-5.75f,5.75f})lamp(x,road(ox+x)-.99,1.17);
 // Build a house with a victory pennant as the front runner passes.
 for(int k=0;k<2;k++){
  float x=k?2.19:-3.15,z=road(ox+x)-1.13;
  float v=ramp(0,.61,dt-x/2.8+.25)*ramp(6,4.7,dt);
  int owner=(n+k)%3;
  cyl(x,.036,z,.57,.16,bronze,8);cyl(x,.2,z,.52,.03,v>.05?team[owner]:gold,8);
  if(v>.005f){
   scale=v;oy=.232;
   cyl(x,0,z,.39,.65,team[owner],8,.85);
   cyl(x,.64,z,.415,.14,ed,8);
   for(int j=0;j<6;j++)box(x+.31*cosf(j*PI/3),.78,z+.31*sinf(j*PI/3),.16,.19,.16,team[owner]);
   flag(x,.78,z,1.22,team[owner]);
   scale=1;oy=0;
   if(v<1)glow(x,1,z,1.32,0xffb348,sinf(v*PI));
  }
 }
 if(n==3||n==7){
  float x=7,z=road(ox+x);Col c=n==3?0xb4dfff:light;
  for(float a:{-.17f,.17f})hoop(x+a,1.13,z,1.2,.12,gold,56,1.32);
  hoop(x,1.13,z,1.17,.078,c|lit,56,1.32);
  for(int i=0;i<8;i++){float a=i*tau/8+t*PI/2;glow(x+.27*cosf(a),1.13+1.2*sinf(a),z+1.2*cosf(a),.62,c,.65);}
 }
}
void players(float time){
 for(int i=0;i<3;i++){
  float p=(time-2.5f)*2.8f + (i==0?0.f:i==1?-2.65f:2.48f)+1.67f*sinf((time-2.5f)*PI*.2f+i*2.09f);
  float step=p/(tile/12),k=step-floorf(step),s=ramp(.11,.97,k);
  float x=(floorf(step)+s)*tile/12;
  if(x-center<-10||x-center>12)continue;
  float z=road(x)+(i-1)*.44f;
  float h=.39f*sinf(s*PI),y=.28+h;
  ball(x,.264,z,.39-h*.33,.014,.31-h*.29,0x182032,12,4);
  cyl(x,y,z,.32,.102,gold,18);
  cyl(x,y+.1,z,.30,.124,team[i],18,.76);
  cyl(x,y+.224,z,.235,.41,team[i],18,.42);
  cyl(x,y+.566,z,.201,.087,ed,18);
  ball(x,y+.829,z,.247,.252,.247,team[i],16,10);
  ball(x-.082,y+.963,z+.159,.046,.04,.04,ivory,7,5);
 }
}