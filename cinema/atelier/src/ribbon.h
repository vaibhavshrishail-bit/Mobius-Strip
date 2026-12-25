// A lap advances by 2 pi along the centreline but rotates the cross-section by pi.
// The second lap is the opposite face of the SAME ribbon. Width and normal both
// reverse at s + L. At s + 2L the entire moving frame agrees with the start.
static constexpr float L=92.f, radius=L/tau, skin=.37f;
struct Basis {V origin,along,n,b;};
float cx,cy,farShift,wide,turn,night;
V normal,fog;
bool raw=false,rigid=false;
Basis piece;
float anchor;
static float wrap(float x,float size){return x-size*floorf(x/size);}
static float bend(float s){return wrap(s+L*.5f,L)-L*.5f;}
static float road(float s){
 s=wrap(s,2*L);  // The lane and its trail repeat after both faces.
 float f=ramp(1,15,fabsf(bend(s)));
 return .08f+f*(3.3f+.18f*sinf((s-14)*PI/8));
}
static Basis basis(float s){
 float theta=s/radius;
 V radial={sinf(theta),0,cosf(theta)},along={radial.z,0,-radial.x},Y={0,1,0};
 float lap=floorf(s/L+.5f),d=s-lap*L;
 float twist=PI*(lap-1+ramp(-13,13,d));
 V N=Y*cosf(twist)+radial*sinf(twist), B=radial*cosf(twist)-Y*sinf(twist);
 return {radial*radius,along,N,B};
}
static V ribbon(float s,float y,float z){
 Basis a=basis(s);return a.origin+a.n*(y+skin)+a.b*z;
}
// The hero pawn is rigid even as its base runs over the curved surface.
V map(float x,float y,float z){
 if(raw)return {x,y,z};
 if(rigid)return piece.origin+piece.along*(x-anchor)+piece.n*(skin+y)+piece.b*z;
 // Property sets outside the twist are on level arcs.
 float theta=x/radius, r=radius+normal.y*z;
 return {r*sinf(theta),(skin+max(y,-.18f))*normal.y,r*cosf(theta)};
}
void lightFor(V n,V along,V b){
 normal=n;
 lightdir=(n*.88f-along*.72f+b*.29f).unit();
}
static float progress(float t){
 // Cubic Hermite timing with continuous speed at each chapter boundary.
 const float T[]={-3,0,4,16,19,22,34,37,40};
 const float S[]={0,9,14,78,92,106,170,184,193};
 const float M[]={4.6,1.1,3.85,4.7,4.6,4.7,4.7,4.6,1.1};
 int i=0;while(i<7&&t>T[i+1])i++;
 float d=T[i+1]-T[i],u=(t-T[i])/d;
 return S[i]+sm(u)*(S[i+1]-S[i])+d*u*(1-u)*((1-u)*M[i]-u*M[i+1]);
}
