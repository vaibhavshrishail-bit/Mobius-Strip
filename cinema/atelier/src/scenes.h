// Small architectural components shared by the miniature sets.
void lamp(float x,float z,float h=1){
 cyl(x,0,z,.044,h,bronze,6);
 cyl(x,h,z,.116,.24,light,6);
 cyl(x,h+.24,z,.174,.135,gold,6,.12);
 glow(x,h+.12,z,.72,0xff9815,.84);
}
void pine(float x,float z,float h,bool snow=false){
 cyl(x,0,z,.058*h,.65*h,0x493629,5);
 for(int l=0;l<3;l++){
  float r=h*(.24f-.043f*l),y=(.14f+.21f*l)*h;
  cyl(x,y,z,r,.47*h,snow?0x31516a:0x193f3a,7,0);
  if(snow)cyl(x,y+.06*h,z,r*.88,.43*h,0xe7f3ff,7,0);
 }
}
void home(float x,float z,float w,float h,Col wall,Col roof,bool snow=false){
 float p=z+w*.4f;
 box(x,0,z,w,h,w*.8,wall);
 float dh=w*.65f;
 for(float l:{-1.f,1.f}){
  face({x-w*.5f,h,z+l*w*.4f},{x+w*.5f,h,z+l*w*.4f},{x,h+dh,z+l*w*.4f},wall);
  quad({x+l*w*.61f,h-.04f,z-w*.5f},{x+l*w*.61f,h-.04f,z+w*.5f},{x,h+dh+.04f,z+w*.5f},{x,h+dh+.04f,z-w*.5f},snow?0xeef2ff:roof);
 }
 box(x+w*.32,h,z-.08,w*.13,dh*.88,w*.15,wall);
 box(x+w*.32,h+dh*.88,z-.08,w*.2,.095,w*.2,snow?ivory:gold);
 for(int j=0;j<2;j++){
  float X=x+(j?1:-1)*w*.205f;
  for(float m=.35f;m<h-.1f;m+=.72f){
   box(X,m-.1,p,.24*w,.37,.055,ink);
   box(X,m-.04,p+.035,.175*w,.263,.025,light);
   box(X,m-.04,p+.06,.022,.27,.018,ink);
   box(X,m+.08,p+.06,.18*w,.024,.024,bronze);
   box(X,m-.105,p+.06,.27*w,.052,.11,gold);
  }
 }
 box(x,h*.86,p+.025,w*1.05,.06,.09,roof);
 ball(x,h+.20*w,p+.018,.082*w,.082*w,.036,light,8,4);
 glow(x,.6,p,.7,0xffc44c,.27);
}
void tower(float x,float z,float h,float r,Col wall,Col roof,bool hat=true){
 cyl(x,0,z,r*1.13,h*.17,wall,10,.93);
 cyl(x,h*.17,z,r,h*.83,wall,10);
 for(int j=0;j<3;j++)cyl(x,h-.38-j*.063,z,r*(1.10-.042*j),.045,j==0?gold:shade(wall,1.28),10);
 cyl(x,h-.34,z,r*1.16,.15,shade(wall,1.32),10);
 cyl(x,h-.19,z,r*1.12,.20,wall,10);
 for(float y=h-.98f;y>.28f;y-=.91f){
  for(int j=0;j<4;j++){
    float v=(.2f*j+.2f)*PI;
    box(x+r*cosf(v),y,z+r*sinf(v),r*.36,.51f,.063,ink,v-PI/2);
    box(x+(r+.032)*cosf(v),y+.045,z+(r+.032)*sinf(v),r*.218,.39f,.064,light,v-PI/2);
    glow(x+(r+.1)*cosf(v),y+.27,z+(r+.1)*sinf(v),.44,0xff9221,.28);
  }
 }
 if(hat){
  cyl(x,h,z,r*1.28,r*2.6,roof,18,0);
  for(int k=0;k<9;k++){
    float a=k*tau/9;
    tube({x+r*1.29f*cosf(a),h,z+r*1.29f*sinf(a)},{x,h+r*2.6f,z},.013,.007,bronze,4);
  }
  for(float u=h-.76;u>.26;u-=.91)cyl(x,u-.34,z,r*1.05,.044,bronze,12);
  cyl(x,h,z,r*1.3,.068,gold,10);
  for(int j=1;j<=5;j++)cyl(x,h+r*.38*j,z,r*1.32*(1-.38*j/2.6),r*.057,shade(roof,1.68),10,.95);
  cyl(x,h+r*2.52,z,.034,.32,gold,6,0);
  ball(x,h+r*2.6,z,.075,.075,.075,light,6,4);
 }else for(int j=0;j<10;j++){
  float v=tau*j/10;
  box(x+r*cosf(v),h,z+r*sinf(v),r*.38,.26,r*.25,wall,v-PI/2);
 }
}
void flag(float x,float y,float z,float h,Col co){
 cyl(x,y,z,.025,h,gold,7);
 ball(x,y+h,z,.065,.065,.065,light,6,4);
 for(int j=0;j<9;j++){
  auto a=[&](int q,float dy){float l=q/9.f;return V{x+.86f*l,y+h-.094f+dy*(1-l*.38f)+.07f*l*sinf(t*PI*2-q*.5f),z+.14f*l*cosf(t*PI*2-q*.5f)};};
  quad(a(j,0),a(j+1,0),a(j+1,-.52),a(j,-.52),co);
  quad(a(j,-.52),a(j+1,-.52),a(j+1,-.565),a(j,-.565),ed);
 }
}
void bridge(float a,float b,float z,float y,int N,Col c){
 float d=(b-a)/N;
 box((a+b)*.5,y,z,b-a,.23,.88,c);
 for(int i=0;i<=N;i++){
  box(a+d*i,-1,z,.26,y+1,.76,c);
  box(a+d*i,y+.23,z+.34,.11,.26,.12,ed);
 }
 box((a+b)*.5,y+.42,z+.34,b-a,.048,.056,gold);
}
void tree(float x,float z,float h,Col leaf,bool pale=false){
 Col bark=pale?0xebe3cf:0x553c25;
 tube({x,0,z},{x+.12f,h*.77f,z},h*.086,.08,bark,7);
 for(int j=0;j<10;j++){
  float ang=tau*j/10,xx=x+cosf(ang)*rr(.24,.5)*h,zz=z+sinf(ang)*.31f*h,y=rr(.62,1.06)*h;
  tube({x,h*.27f,z},{xx,y,zz},.051*h,.02,bark,6);
  ball(xx,y,zz,.26*h,.19*h,.24*h,shade(leaf,rr(.65,1.18)),7,4);
 }
}
void hill(float x,float z,float rx,float rz,float h,Col c){
 ball(x,-.18,z,rx,h,rz,c,14,6);
}
void marsh(){
 for(int i=0;i<9;i++)tree(rr(-5.9,6),rr(-4.4,-3.1),rr(1.9,3.4),0x75913e);
 hill(3,-1.75,3.3,2.86,1.45,0x818748);
 box(-3.4,.02,.14,5.6,.05,4.65,0x1c5254);
 for(int j=0;j<45;j++)box(rr(-5.78,-1),.075,rr(-1.98,2.36),rr(.1,.62),.009,.035,j%2?0x71a794:0x387565);
 home(-4.45,-.84,1.78,1.18,0x854b2a,0x433327);
 home(-2.63,-1.21,1.34,.91,0x754935,0x38282a);
 for(int i=0;i<26;i++){
  float x=-5.9+i*.246,z=1.32+.52f*sinf(x*1.4);
  box(x,.2,z,.226,.085,.79,0xb07540);
  if(i%4==0){cyl(x,.05,z+.36,.064,.52,0x704221,6);if(i%8==0)lamp(x,z-.38,.98);}
 }
 for(int j=0;j<36;j++){
  float x=rr(-6,-1.4),z=rr(1.94,2.39);
  cyl(x,.07,z,.053,rr(.18,.82),j%3?0xa7ae58:0x587638,5,0);
 }
 tower(2.37,-1.8,3.49,.89,0xad753d,0x523328);
 tower(4.5,-1.38,2.71,.68,0xb68245,0x523328);
 box(3.3,1,-1.41,2.53,1.3,1.04,0x996236);
 flag(2.37,5.68,-1.8,.91,0xe6423a);
 bridge(-.5,2.1,.16,.96,3,0x90643b);
 for(int i=0;i<20;i++){
  float x=rr(-6,6),z=rr(.43,2.48),y=.84f+rr(0,1.58)+.25f*sinf(PI*t+i);
  ball(x,y,z,.032,.032,.032,light,5,3);glow(x,y,z,.22,0xffcf3c,.6);
 }
}
void north(){
 for(int j=0;j<20;j++){
  float h=rr(3.5,5.38);
  cyl(-6.36+j*.64,-.2,-3.8,.92,h,shade(0x96c3ea,rr(.83,1.11)),6,.67);
  cyl(-6.36+j*.64,h-.2,-3.8,.64,.16,0xe5fbff,6,.92);
 }
 for(int i=0;i<16;i++)pine(rr(-6,6),rr(-3.2,-1.4),rr(1.4,3.8),true);
 tower(-5.44,-.66,2.7,.59,0x26344e,ink,false);
 tower(-3.4,-.66,2.7,.59,0x26344e,ink,false);
 box(-4.42,1.53,-.63,1.36,.78,.93,0x283450);
 box(-4.42,2.31,-.63,1.46,.14,1,ivory);
 box(-4.42,0,-.64,1.28,1.54,.7,0x0b152a);
 ball(-1,.04,1.05,1.98,.084,1.17,0x336087,30,4);
 tree(-1,.1,2.67,0xbf162e,true);
 home(3.47,-1.2,2.64,2.48,0x697894,0x233b5e,true);
 tower(1.98,-1.38,3.12,.71,0x697687,ink,false);
 tower(4.3,-1.9,3.9,.74,0x8a92ab,slate,false);
 tower(2.35,.65,2.02,.57,0x8899a8,ink,false);
 tower(5.3,.42,2.32,.52,0x8796b3,ink,false);
 box(3.89,.06,.54,2.54,1.42,.57,0x697789);
 for(int i=0;i<7;i++)box(2.6+i*.41,1.46,.54,.27,.24,.59,0xd9e9f8);
 flag(4.3,3.9,-1.9,1.11,0x1a2946);
 snow();
}
void snow(){
 for(int k=0;k<175;k++){
  float x=rr(-6.34,6.34),z=rr(-3,3),y=fmodf(rr(0,5)+50-t,5.f);
  float d=rr(.011,.032)*ramp(0,.6,y)*ramp(5,4.4,y);
  if(d>.003)ball(x+.24f*cosf(t*PI+k),y,z,d,d,d,0xf6fdff|lit,4,2);
 }
}
#include "filigree.h"
void desert(){
 ridge();
 // The harvester.
 float x=-3.49+1.23f*sinf(t*PI/5);
 for(float z:{.54f,1.88f}){
  box(x,.12,z,3.25,.63,.49,0x442a28);
  for(int i=0;i<6;i++){
   float u=x-1.27+i*.51;
   tube({u,.43f,z+.228f},{u,.43f,z+.32f},.23,.23,bronze,9,t*PI*.4f);
  }
 }
 box(x,.71,1.21,3.09,.57,1.65,0xc1692a);
 box(x+.4,1.28,1.24,1.54,.62,1.2,0xe69549);
 box(x+.4,1.54,1.24,1.61,.21,1.25,0x231c27);
 for(int j=0;j<5;j++)box(x-1.44+j*.21,1.23,1.2,.084,.28,1,0x6d3e27);
 for(int j=0;j<3;j++){
  float a=1.59+j*1.62,y=j==1?2.94:1.84,z=j==1?-1.3:-.27;
  cyl(a,0,z,1.22,y,0xe9a461,12,.76);
  cyl(a,y,z,1,.16,bronze,16);
  ball(a,y+.18,z,.9,.84,.9,gold,18,10);
  cyl(a,y+1,z,.056,.55,gold,8,0);
  for(int k=0;k<6;k++)box(a+.92f*cosf(PI*k/5),y-.55,z+.92f*sinf(PI*k/5),.17,.47,.18,0x543325);
 }
 for(int j=0;j<4;j++){
  float u=rr(1,5.91),z=rr(.97,1.95);
  cyl(u,0,z,.095,1.65,0x9b5832,6,.6);
  for(int k=0;k<8;k++){
   float a=tau*k/8;V p={u,1.7f,z},e={cosf(a),0,sinf(a)},b={-.17f*sinf(a),0,.17f*cosf(a)};
   quad(p,p+e*.49f+b+V{0,.19,0},p+e*.9f-V{0,.13,0},p+e*.49f-b+V{0,.19,0},0x456c43);
  }
 }
}
void magic(){
 for(int j=0;j<18;j++)pine(rr(-6,6),rr(-4.4,-2.71),rr(1.32,3.7),true);
 for(int i=0;i<4;i++){
  float x=-5.92+1.2*i,z=-.15f-.48f*cosf(i*2),h=rr(1.61,3.48);
  home(x,z,1.18,h,i%2?0x633953:0x25506b,0x221a40);
  box(x,1.13,z+.62,1.16,.21,.47,i%2?0xc05553:0x299999);
  box(x,1.51,z+.55,.82,.26,.13,gold);
  lamp(x+.46,z+1,1.37);
 }
 for(int j=0;j<13;j++){
  float x=-6+j*.39f,y=2.33f+.017f*sq(j-6);
  ball(x,y,1.27,.045,.07,.045,light,6,3);glow(x,y,1.27,.32,0xffad50,.61);
  if(j)tube({x-.39f,2.33f+.017f*sq(j-7),1.27f},{x,y,1.27f},.012,.012,jet,4);
 }
 hill(-.61,-.12,2.56,2.42,.59,0xe9faff);
 home(-1,-.2,1.37,1.6,0x8c4e41,ink,true);home(.34,.78,1.52,1.28,0x64475c,ink,true);
 hill(3.73,-1.75,3.14,2.41,1.52,0x34344f);
 ball(3.9,.04,1.06,2.6,.09,1.26,0x142c57,28,4);
 for(int i=0;i<17;i++)box(rr(2.45,5.21),.139,rr(.62,1.76),rr(.1,.42),.01,.019,0xffbe6a|lit);
 Col stone=0x75607c,roof=0x23325a;
 tower(2,-1.84,3.85,.57,stone,roof);tower(3.16,-2.11,4.1,.73,stone,roof);
 tower(5.43,-1.62,3.64,.52,stone,roof);
 tower(4.58,-2.53,4.52,.46,stone,roof);
 home(3.8,-.86,1.79,2.42,stone,roof);
 tower(2.45,-.34,2.36,.36,stone,roof);
 tower(4.99,-.52,2.79,.39,stone,roof);
 glow(3.67,2.03,.33,2.03,0xf5a03b,.22);
 guild();
 snow();
}

#include "below.h"
#include "track.h"
