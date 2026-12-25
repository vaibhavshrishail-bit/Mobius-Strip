// Gilt octagonal tiles, inlaid road, moving house pieces, planting of keeps.
Col team[3]={0xff483b,0x10cfc6,0xffb822};
void island(int n,float dt){
 auto k=R[n];
 for(int j=0;j<26;j++){
  float x=rr(-6.42,6.42),z=rr(-4.44,-3.62);
  cyl(x,-.05,z,rr(.44,1.05),rr(.3,2.35),k.rock,6,rr(.15,.75));
 }
 if(n==0)marsh();if(n==1)north();if(n==2)desert();if(n==3)magic();
 if(n==4)mars();if(n==5)halo();if(n==6)city();if(n==7)halls();
 for(float x:{-5.75f,5.75f})lamp(x,road(ox+x)-.99,1.17);
 // Build a house with a victory pennant as the front runner passes.
 for(int k=0;k<2;k++){
  float x=k?2.19:-3.15,z=road(ox+x)-1.13;
  float v=ramp(0,.61,dt-x/5.33+.2)*ramp(34,31,dt);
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
}

// Two enamel bands, a gold fillet and light set into one continuous rim.
void deck(){
 raw=true;
 constexpr int panels=736;
 for(int k=0;k<panels;k++){
  float s=k*.25f,end=s+.25f;
  auto A=basis(s),B=basis(end);
  lightFor(A.n,A.along,A.b);
  auto pt=[](const Basis& q,float y,float z){return q.origin+q.n*(skin+y)+q.b*z;};
  auto strip=[&](float a,float b,float y,Col mat){
   quad(pt(A,y,a),pt(B,y,a),pt(B,y,b),pt(A,y,b),mat);
  };
  auto edge=[&](float z,float h,float l,Col mat){
   quad(pt(A,h,z),pt(B,h,z),pt(B,l,z),pt(A,l,z),mat);
  };
  int n=clamp(int(floorf((wrap(s,L)-14)/16)),0,3)+(s>=L?4:0);
  float intensity=1-ramp(6,15,fabsf(bend(s)));
  float f=s<130?ramp(78,106,s):1-ramp(170,198,s);
  if(s<14)f=1-ramp(-14,14,s);
  V band=mix({252,188,67},{121,120,249},f);
  Col enamel=pack(mix(rgb(R[n].floor),band*.38f,intensity));
  strip(-4.57,0,0,enamel);strip(0,4.57,0,enamel);
  for(float sign:{-1.f,1.f}){
   strip(sign*4.54,sign*4.74,.012,ed);
   strip(sign*4.27,sign*4.36,.016,gold);
   edge(sign*4.74,.012,-.086,gold);
   edge(sign*4.74,-.086,-.195,ink);
   edge(sign*4.74,-.195,-.287,pack(band)|lit);
   edge(sign*4.74,-.287,-skin,bronze);
   if(intensity>0){
    strip(sign*3.93,sign*3.98,.026,pack(band*(.48f+.52f*intensity))|lit);
    strip(sign*3.68,sign*3.73,.026,ed);
   }
  }
  float za=road(s),zb=road(end);
  auto line=[&](float a,float b,float y,Col m){
    quad(pt(A,y,za+a),pt(B,y,zb+a),pt(B,y,zb+b),pt(A,y,za+b),m);
  };
  line(-.98,.98,.09,ink);
  for(float sign:{1.f,-1.f}){
   quad(pt(A,.09,za+sign*.98f),pt(B,.09,zb+sign*.98f),pt(B,0,zb+sign*.98f),pt(A,0,za+sign*.98f),bronze);
   line(sign*.83f,sign*.953f,.094,pearl);
  }
  line(-.76,.76,.099,pack(band*((k/8)%2?.84f:.64f)));
  if(k%8==0){
   quad(pt(A,.11,za-.79),pt(A,.11,za+.79),pt(A,.11,za+.79)+A.along*.048f,pt(A,.11,za-.79)+A.along*.048f,ed);
  }
  if(k%8==4){
   V o=pt(A,.12,za);
   for(float m:{.225f,.125f}){
    quad(o+A.along*m,o+A.b*m,o-A.along*m,o-A.b*m,m>.2f?ink:pearl);o=o+A.n*.014f;
   }
  }
  if(k%4==0&&intensity>.03){
   for(float q:{-1.f,1.f}){
    V p=pt(A,.06f,q*4.22f);
    glow(p.x,p.y,p.z,.66,pack(band),.54f*intensity);
   }
  }
 }
 raw=false;
}
void players(){
 for(int i=2;i>=0;i--){
  float s=center+(i==0?0.f:i==1?-2.8f:2.65f)+.65f*sinf(t*tau/5+i*2.15f)*(i?1:0);
  float step=s*.5f,k=step-floorf(step),slide=ramp(.05f,.97f,k);
  float x=s+.4f*(slide-k),z=road(x)+(i==0?0.f:i==1?-.39f:.39f);
  float hop=.37f*sq(sinf(slide*PI))*(.18f+.82f*ramp(4,13,fabsf(bend(x))));
  float y=.14f+hop;
  if(i==0){
   raw=true;
   for(int j=0;j<48;j++){
    float u=x-.14f*j,v=u-.14f,d=(1-j/48.f)*.215f;
    quad(ribbon(u,.158,road(u)-d),ribbon(u,.158,road(u)+d),ribbon(v,.158,road(v)+d),ribbon(v,.158,road(v)-d),pearl);
    V p=ribbon(u,.21,road(u));
    glow(p.x,p.y,p.z,.73,0xff9c27,.137*(1-j/48.f));
   }
   raw=false;
  }
  rigid=true;anchor=x;piece=basis(x);lightFor(piece.n,piece.along,piece.b);
  float r=i==0?1.34f:1.f;scale=r;oy=y;
  ball(x,-hop/r,z,.44f*r,.024,.36*r,0x191831,16,4);
  cyl(x,0,z,.355*r,.109,gold,20);
  cyl(x,.102,z,.332*r,.13,team[i],20,.78);
  cyl(x,.232,z,.259*r,.426,team[i],20,.42);
  cyl(x,.62,z,.208*r,.086,ed,20);
  ball(x,.927,z,.287*r,.287,.287*r,team[i],20,12);
  ball(x-.102*r,1.087,z+.192*r,.061*r,.059,.059*r,pearl,8,5);
  if(!i){
   cyl(x,.089,z,.36*r,.034,pearl,20);
   cyl(x,1.148,z,.175*r,.075,ed,12,1.19);
   for(int l=0;l<6;l++){
    float a=l*PI/3;
    cyl(x+.176*r*cosf(a),1.215,z+.176*r*sinf(a),.056*r,.135,ed,6,.44);
   }
   glow(x,.16,z,1.39,0xffb632,.55);
  }
  oy=0;scale=1;rigid=false;
 }
}
